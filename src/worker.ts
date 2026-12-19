export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  GRIMOIRE_VOTES: {
    get(key: string): Promise<string | null>;
    put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
    delete(key: string): Promise<void>;
  };
}

export type CastVerdict = "hit" | "partial" | "miss";

export interface CastReceipt {
  id: string;
  verdict: CastVerdict;
  model: string;
  actualMp?: number;
  note: string;
  proofUrl?: string;
  date: string;
}

export interface ReceiptStats {
  hits: number;
  partials: number;
  misses: number;
  total: number;
  mpSum: number;
  mpCount: number;
  lastModel?: string;
  lastDate?: string;
}

const COUNTS_KEY = "spell_votes_v1";
const RECEIPT_STATS_KEY = "spell_receipt_stats_v1";
const SLUG_RE = /^[a-z0-9-]{2,80}$/;

const SEED_VOTES: Record<string, number> = {
  "ambitious-prompt-history-audit": 1,
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

async function loadCounts(env: Env): Promise<Record<string, number>> {
  const raw = await env.GRIMOIRE_VOTES.get(COUNTS_KEY);
  if (!raw) return { ...SEED_VOTES };
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return { ...SEED_VOTES, ...parsed };
    }
  } catch {
    // ignore corrupt value
  }
  return { ...SEED_VOTES };
}

async function loadReceiptStats(env: Env): Promise<Record<string, ReceiptStats>> {
  const raw = await env.GRIMOIRE_VOTES.get(RECEIPT_STATS_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed as Record<string, ReceiptStats>;
  } catch {
    // ignore corrupt value
  }
  return {};
}

async function loadReceiptsForSpell(env: Env, spellId: string): Promise<CastReceipt[]> {
  const raw = await env.GRIMOIRE_VOTES.get(`rcpt:${spellId}`);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CastReceipt[]) : [];
  } catch {
    return [];
  }
}

async function clientHash(request: Request, scope: string): Promise<string> {
  const ip =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const ua = (request.headers.get("user-agent") || "").slice(0, 64);
  const data = new TextEncoder().encode(`grimoire:${scope}:${ip}:${ua}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest).slice(0, 12))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function cleanText(raw: unknown, maxLen: number): string {
  return String(raw ?? "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function cleanUrl(raw: unknown): string | undefined {
  const s = String(raw ?? "").trim();
  if (!s) return undefined;
  try {
    const u = new URL(s);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString().slice(0, 260);
  } catch {
    return undefined;
  }
  return undefined;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Combined boot endpoint: returns both community vote counts and peer-review receipt stats in 1 round-trip.
    if (url.pathname === "/api/votes" && request.method === "GET") {
      const [votes, receiptStats] = await Promise.all([loadCounts(env), loadReceiptStats(env)]);
      return json({ votes, receiptStats });
    }

    // List peer-reviewed cast receipts for a single spell
    const getRcptMatch = url.pathname.match(/^\/api\/receipts\/([a-z0-9-]+)$/);
    if (getRcptMatch && request.method === "GET") {
      const id = getRcptMatch[1];
      if (!SLUG_RE.test(id)) return json({ error: "Invalid spell id" }, 400);
      const [receipts, allStats] = await Promise.all([loadReceiptsForSpell(env, id), loadReceiptStats(env)]);
      return json({ id, receipts, stats: allStats[id] || null });
    }

    // Submit a peer-reviewed cast receipt for a spell (rate-limited per client per spell per 24h)
    if (getRcptMatch && request.method === "POST") {
      const id = getRcptMatch[1];
      if (!SLUG_RE.test(id)) return json({ error: "Invalid spell id" }, 400);

      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return json({ error: "Invalid JSON body" }, 400);
      }

      const verdict = body.verdict;
      if (verdict !== "hit" && verdict !== "partial" && verdict !== "miss") {
        return json({ error: "Verdict must be hit, partial, or miss" }, 400);
      }
      const model = cleanText(body.model, 48);
      if (model.length < 2) return json({ error: "Model name is required (e.g. Claude Opus 5.5)" }, 400);
      const note = cleanText(body.note, 240);
      if (note.length < 8) return json({ error: "Add a short 1-line receipt (at least 8 characters)" }, 400);

      const rawMp = body.actualMp !== undefined && body.actualMp !== "" ? Number(body.actualMp) : undefined;
      const actualMp =
        rawMp !== undefined && Number.isFinite(rawMp) && rawMp >= 1 && rawMp <= 5000 ? Math.round(rawMp) : undefined;
      const proofUrl = cleanUrl(body.proofUrl);

      const lockKey = `rcptlock:${await clientHash(request, `rcpt:${id}`)}`;
      if (await env.GRIMOIRE_VOTES.get(lockKey)) {
        return json({ error: "Already logged a cast receipt for this spell today" }, 429);
      }

      const today = new Date().toISOString().slice(0, 10);
      const receipt: CastReceipt = {
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        verdict,
        model,
        ...(actualMp !== undefined ? { actualMp } : {}),
        note,
        ...(proofUrl ? { proofUrl } : {}),
        date: today,
      };

      const [existing, allStats] = await Promise.all([loadReceiptsForSpell(env, id), loadReceiptStats(env)]);
      const nextList = [receipt, ...existing].slice(0, 30);
      const prev: ReceiptStats = allStats[id] || {
        hits: 0,
        partials: 0,
        misses: 0,
        total: 0,
        mpSum: 0,
        mpCount: 0,
      };
      const nextStats: ReceiptStats = {
        hits: prev.hits + (verdict === "hit" ? 1 : 0),
        partials: prev.partials + (verdict === "partial" ? 1 : 0),
        misses: prev.misses + (verdict === "miss" ? 1 : 0),
        total: prev.total + 1,
        mpSum: prev.mpSum + (actualMp ?? 0),
        mpCount: prev.mpCount + (actualMp !== undefined ? 1 : 0),
        lastModel: model,
        lastDate: today,
      };
      allStats[id] = nextStats;

      await Promise.all([
        env.GRIMOIRE_VOTES.put(`rcpt:${id}`, JSON.stringify(nextList)),
        env.GRIMOIRE_VOTES.put(RECEIPT_STATS_KEY, JSON.stringify(allStats)),
        env.GRIMOIRE_VOTES.put(lockKey, "1", { expirationTtl: 60 * 60 * 24 }),
      ]);

      return json({ id, receipt, stats: nextStats, receipts: nextList }, 201);
    }

    const voteMatch = url.pathname.match(/^\/api\/vote\/([a-z0-9-]+)$/);
    if (voteMatch && request.method === "POST") {
      const id = voteMatch[1];
      if (!SLUG_RE.test(id)) return json({ error: "Invalid spell id" }, 400);

      let delta: 1 | -1 = 1;
      try {
        const body = (await request.json()) as { delta?: number };
        if (body?.delta === -1) delta = -1;
      } catch {
        // default delta = 1
      }

      const lockKey = `lock:${await clientHash(request, `vote:${id}`)}`;
      const alreadyVoted = Boolean(await env.GRIMOIRE_VOTES.get(lockKey));
      const counts = await loadCounts(env);
      const cur = Number(counts[id] || 0);

      let next = cur;
      let voted = alreadyVoted;

      if (delta === 1 && !alreadyVoted) {
        next = cur + 1;
        voted = true;
        counts[id] = next;
        await Promise.all([
          env.GRIMOIRE_VOTES.put(COUNTS_KEY, JSON.stringify(counts)),
          env.GRIMOIRE_VOTES.put(lockKey, "1", { expirationTtl: 60 * 60 * 24 * 90 }),
        ]);
      } else if (delta === -1 && alreadyVoted) {
        next = Math.max(0, cur - 1);
        voted = false;
        counts[id] = next;
        await Promise.all([
          env.GRIMOIRE_VOTES.put(COUNTS_KEY, JSON.stringify(counts)),
          env.GRIMOIRE_VOTES.delete(lockKey),
        ]);
      }

      return json({ id, count: next, voted, votes: counts });
    }

    return env.ASSETS.fetch(request);
  },
};
