import { describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  assertPublicClean,
  encounterPlays,
  evaluateEquipCheck,
  GRIMOIRE_ENCOUNTERS,
  loadSpellsFromDir,
  publicSortDate,
  sanitizeSpellForPublic,
  SCHOOL_META,
  tweetDateFromId,
} from "../src/schema";
import { buildPublicGrimoire } from "../src/build";
import { renderGrimoireHtml } from "../src/grimoire-renderer";

const ROOT = resolve(import.meta.dir, "..");
const SPELLS_DIR = join(ROOT, "spells");

describe("Grimoire (public standalone repo)", () => {
  test("all 35 canonical public spell markdown files are clean and have valid RPG stats", () => {
    const spells = loadSpellsFromDir(SPELLS_DIR);
    expect(spells.length).toBe(35);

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

  test("builds public Grimoire HTML with zero private leaks and full interactive shell", () => {
    const tmp = mkdtempSync(join(tmpdir(), "grimoire-pub-"));
    try {
      const res = buildPublicGrimoire({ spellsDir: SPELLS_DIR, outDir: tmp });
      expect(res.spellCount).toBe(35);
      expect(res.hasHighlight).toBe(true);
      const html = readFileSync(res.outPath, "utf8");
      assertPublicClean(html);
      expect(html).toContain("grimoire.phuaky.com");
      expect(html).toContain('id="spec"');
      expect(html).toContain('id="guideBtn"');
      expect(html).toContain('data-sort="new"');
      expect(html).toContain("prose-to-code-ablation-audit");
      expect(html).toContain("messy-repo-deep-rip");
      expect(html).toContain("60.5K");
      expect(html).not.toContain("Private Sanctum");
      expect(html).not.toContain("Repo Forge");
      expect(() => assertPublicClean("leak /Users/alice/secret-repo")).toThrow();
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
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
    expect(files.filter((f) => f.endsWith(".md")).length).toBe(35);
  });
});
