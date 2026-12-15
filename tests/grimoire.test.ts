import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  assertPublicClean,
  buildMagesRoster,
  encounterPlays,
  evaluateEquipCheck,
  extractMageIdsFromSource,
  GRIMOIRE_ENCOUNTERS,
  loadSpellsFromDir,
  publicSortDate,
  sanitizeSpellForPublic,
  SCHOOL_META,
  tweetDateFromId,
} from "../src/schema";
import { buildPublicGrimoire } from "../src/build";
import { renderGrimoireHtml } from "../src/grimoire-renderer";
import worker from "../src/worker";

const ROOT = resolve(import.meta.dir, "..");
const SPELLS_DIR = join(ROOT, "spells");

describe("Grimoire (public standalone repo)", () => {
  test("all 43 canonical public spell markdown files are clean and have valid RPG stats", () => {
    const spells = loadSpellsFromDir(SPELLS_DIR);
    expect(spells.length).toBe(43);

    const ids = new Set(spells.map((s) => s.id));
    const validSchools = new Set(Object.keys(SCHOOL_META));

    for (const s of spells) {
      expect(s.public).toBe(true);
      expect(validSchools.has(s.school)).toBe(true);
      expect(s.mp_cost).toBeGreaterThan(0);
      expect(s.mp_label.length).toBeGreaterThan(3);
      expect(["apprentice", "mage", "archmage"]).toContain(s.mana_reserve);
      expect(["burst", "channeled", "passive"]).toContain(s.mana_mode);
      expect(["read-only", "plan-first", "branch-required"]).toContain(s.ward);
      expect(["tactical", "high-leverage", "breakthrough"]).toContain(s.power);
      expect(s.requires.length).toBeGreaterThan(0);
      expect(s.prompt.length).toBeGreaterThan(30);
      expect(s.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const combo of s.combos) {
        expect(ids.has(combo)).toBe(true);
      }

      const raw = readFileSync(s.path, "utf8");
      assertPublicClean(raw);
    }

    const hlRaw = readFileSync(join(SPELLS_DIR, "_highlight.json"), "utf8");
    assertPublicClean(hlRaw);

    const publicEncounters = GRIMOIRE_ENCOUNTERS.filter((e) => !e.privateOnly);
    const homed = new Set(publicEncounters.flatMap((e) => e.steps.map((st) => st.id)));
    expect([...ids].filter((id) => !homed.has(id))).toEqual([]);
    expect([...homed].filter((id) => !ids.has(id))).toEqual([]);
  });

  test("snowflake date decoding and sorting rank seed-batch spells accurately", () => {
    expect(tweetDateFromId("2124548469540974596")).toBe("2026-11-22");
    expect(publicSortDate("2026-11-28", "2026-11-22")).toBe("2026-11-22");
    expect(publicSortDate("2026-12-13", "2026-12-03")).toBe("2026-12-13");
  });

  test("evaluateEquipCheck matches spell prerequisites against repo signals", () => {
    const uiCheck = evaluateEquipCheck(["live-browser", "fresh-branch"], {
      hasUI: true,
      hasTests: false,
      hasAgent: false,
      hasDocs: false,
    });
    expect(uiCheck.ready).toBe(true);
    expect(uiCheck.checks.map((c) => c.status)).toEqual(["met", "met"]);

    const cliCheck = evaluateEquipCheck(["live-browser", "agent-docs"], {
      hasUI: false,
      hasTests: true,
      hasAgent: false,
      hasDocs: false,
    });
    expect(cliCheck.ready).toBe(false);
    expect(cliCheck.checks.map((c) => c.status)).toEqual(["missing", "missing"]);
  });

  test("builds public Grimoire HTML with zero private leaks, 25 mages, voting, and favorites", () => {
    const tmp = mkdtempSync(join(tmpdir(), "grimoire-pub-"));
    try {
      const res = buildPublicGrimoire({ spellsDir: SPELLS_DIR, outDir: tmp });
      expect(res.spellCount).toBe(43);
      expect(res.mageCount).toBe(25);
      expect(res.hasHighlight).toBe(true);
      const html = readFileSync(res.outPath, "utf8");
      assertPublicClean(html);
      expect(html).toContain("grimoire.phuaky.com");
      expect(html).toContain('id="spec"');
      expect(html).toContain('id="guideBtn"');
      expect(html).toContain('data-sort="new"');
      expect(html).toContain('data-sort="votes"');
      expect(html).toContain("prose-to-code-ablation-audit");
      expect(html).toContain("messy-repo-deep-rip");
      expect(html).toContain("ambitious-prompt-history-audit");
      expect(html).toContain("voxyz_ai.webp");
      expect(html).toContain("60.5K");
      expect(html).not.toContain("Private Sanctum");
      expect(html).not.toContain("Repo Forge");
      expect(() => assertPublicClean("leak /Users/alice/secret-repo")).toThrow();

      // Verify all 25 mage portraits (via-relays excluded) were copied to dist/mages/ and Tobi Lutke holds Grand Archmage
      const mages = buildMagesRoster(loadSpellsFromDir(SPELLS_DIR).map(sanitizeSpellForPublic), "./mages");
      expect(mages[0]?.id).toBe("tobi");
      expect(mages[0]?.rank).toBe("grand-archmage");
      expect(mages[0]?.spellIds.length).toBe(6);
      expect(mages.filter((m) => m.rank === "grand-archmage").map((m) => m.id)).toEqual(["tobi"]);
      expect(mages.filter((m) => m.rank === "archmage").map((m) => m.id).sort()).toEqual([
        "brian_armstrong",
        "dhh",
        "kuanyu",
        "poteto",
      ]);
      expect(mages.find((m) => m.id === "luke10ferrari")?.rank).toBe("mage");
      expect(mages.find((m) => m.id === "voxyz_ai")?.rank).toBe("mage");
      expect(mages.find((m) => m.id === "coreyganim")?.rank).toBe("mage");
      expect(mages.find((m) => m.id === "alexfinn")?.rank).toBe("mage");
      expect(mages.find((m) => m.id === "shannholmberg")?.rank).toBe("mage");
      // Podcast hosts / clip sharers credited as "(via @handle)" are relays, not spell authors.
      expect(mages.some((m) => m.id === "davidsenra")).toBe(false);
      expect(mages.some((m) => m.id === "azolotov")).toBe(false);
      expect(mages.find((m) => m.id === "dhh")).toBeDefined();
      expect(mages.find((m) => m.id === "tobi")?.spellIds).toContain("ambitious-prompt-history-audit");
      expect(extractMageIdsFromSource("@tobi & @dhh (via @davidsenra)")).toEqual(["tobi", "dhh"]);
      expect(extractMageIdsFromSource("@tobi (VIA @davidsenra)")).toEqual(["tobi"]);
      expect(extractMageIdsFromSource("operator")).toEqual(["kuanyu"]);
      // Full attribution stays on the spell card; the via handle renders as plain text, not a broken #mages/ link.
      expect(html).toContain("(via @davidsenra)");
      expect(html).not.toContain("davidsenra.webp");
      for (const m of mages) {
        expect(existsSync(join(tmp, "mages", `${m.id}.webp`))).toBe(true);
      }
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test("worker voting API reads seeded votes, deduplicates per client, and supports toggle", async () => {
    const store = new Map<string, string>();
    const env = {
      ASSETS: { fetch: async () => new Response("asset-ok") },
      GRIMOIRE_VOTES: {
        get: async (k: string) => store.get(k) ?? null,
        put: async (k: string, v: string) => { store.set(k, v); },
        delete: async (k: string) => { store.delete(k); },
      },
    };

    const r0 = await worker.fetch(new Request("https://grimoire.phuaky.com/api/votes"), env);
    expect(r0.status).toBe(200);
    const j0 = (await r0.json()) as { votes: Record<string, number> };
    expect(j0.votes["ambitious-prompt-history-audit"]).toBe(1);

    const headers = { "cf-connecting-ip": "203.0.113.10", "user-agent": "test-agent" };
    const r1 = await worker.fetch(
      new Request("https://grimoire.phuaky.com/api/vote/messy-repo-deep-rip", { method: "POST", headers, body: JSON.stringify({ delta: 1 }) }),
      env
    );
    const j1 = (await r1.json()) as { count: number; voted: boolean };
    expect(j1.count).toBe(1);
    expect(j1.voted).toBe(true);

    // Duplicate +1 from same client stays idempotent
    const rDup = await worker.fetch(
      new Request("https://grimoire.phuaky.com/api/vote/messy-repo-deep-rip", { method: "POST", headers, body: JSON.stringify({ delta: 1 }) }),
      env
    );
    expect(((await rDup.json()) as { count: number }).count).toBe(1);

    // Toggle -1 removes vote cleanly
    const r2 = await worker.fetch(
      new Request("https://grimoire.phuaky.com/api/vote/messy-repo-deep-rip", { method: "POST", headers, body: JSON.stringify({ delta: -1 }) }),
      env
    );
    const j2 = (await r2.json()) as { count: number; voted: boolean };
    expect(j2.count).toBe(0);
    expect(j2.voted).toBe(false);
  });

  test("renders Private Sanctum mode with Sanctum spells, Repo Forge, and Bound Skills", () => {
    const pubSpells = loadSpellsFromDir(SPELLS_DIR).slice(0, 4).map(sanitizeSpellForPublic);
    const privSpell = {
      ...pubSpells[0],
      id: "sanctum-test-spell",
      title: "Sanctum Secret Ritual",
      public: false,
    };
    const all = [...pubSpells, privSpell];
    const html = renderGrimoireHtml({
      mode: "private",
      generatedDate: "2026-12-14",
      spells: all,
      encounters: encounterPlays(all, true),
      repos: [
        {
          slug: "demo-web-repo",
          path: "/tmp/demo-web-repo",
          bucket: "old",
          lastCommitDate: "2026-10-01",
          idleDays: 74,
          lastCommitSubject: "wip",
          description: "Demo web app",
          stack: ["TS/JS"],
          hasUI: true,
          hasTests: false,
          hasAgent: true,
          hasDocs: true,
          ripIdeas: [{ promptId: pubSpells[0].id, angle: "Cleanup", why: "Idle repo" }],
        },
      ],
      skills: [
        {
          id: "browser-qa",
          name: "BrowserQA",
          description: "Drive a real browser for visual QA",
          useWhen: "verify deploy, check page, screenshot",
          notFor: "headless scraping",
          school: "divination",
          path: "/tmp/BrowserQA/SKILL.md",
        },
      ],
    });
    expect(html).toContain("Private Sanctum");
    expect(html).toContain("sanctum-test-spell");
    expect(html).toContain("demo-web-repo");
    expect(html).toContain("BrowserQA");
  });

  test("no stray hidden private files exist under spells/", () => {
    const walk = (dir: string): string[] => {
      const out: string[] = [];
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name);
        if (e.isDirectory()) out.push(...walk(p));
        else out.push(p);
      }
      return out;
    };
    const files = walk(SPELLS_DIR);
    expect(files.filter((f) => f.endsWith(".md")).length).toBe(43);
  });
});
