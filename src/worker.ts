export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  GRIMOIRE_VOTES: {
    get(key: string): Promise<string | null>;
    put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
    delete(key: string): Promise<void>;
  };
}

const COUNTS_KEY = "spell_votes_v1";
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

async function voterLockKey(request: Request, spellId: string): Promise<string> {
  const ip =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const ua = (request.headers.get("user-agent") || "").slice(0, 64);
  const data = new TextEncoder().encode(`grimoire-vote:${spellId}:${ip}:${ua}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const hex = Array.from(new Uint8Array(digest).slice(0, 12))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `lock:${hex}`;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/votes" && request.method === "GET") {
      const votes = await loadCounts(env);
      return json({ votes });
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

      const lockKey = await voterLockKey(request, id);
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
