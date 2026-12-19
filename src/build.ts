#!/usr/bin/env bun
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import {
  assertPublicClean,
  buildJobBuckets,
  buildMagesRoster,
  encounterPlays,
  loadSpellsFromDir,
  sanitizePublicSource,
  sanitizePublicText,
  sanitizeSpellForPublic,
  type GrimoireHighlight,
} from "./schema";
import { renderGrimoireHtml } from "./grimoire-renderer";

const ROOT = resolve(dirname(import.meta.path), "..");

export const KEEPER_FAVORITE_IDS = ["ambitious-prompt-history-audit"];

export function loadPublicHighlight(spellsDir: string): GrimoireHighlight | null {
  const p = join(spellsDir, "_highlight.json");
  if (!existsSync(p)) return null;
  try {
    const raw = JSON.parse(readFileSync(p, "utf8"));
    if (!raw?.promptId) return null;
    return {
      week: String(raw.week || ""),
      promptId: String(raw.promptId),
      title: String(raw.title || ""),
      source: sanitizePublicSource(String(raw.source || "")),
      sourceUrl: String(raw.sourceUrl || ""),
      why: sanitizePublicText(String(raw.why || "")),
      engagementLabel: raw.engagementLabel ? sanitizePublicText(String(raw.engagementLabel)) : undefined,
    };
  } catch {
    return null;
  }
}

export function buildPublicGrimoire(options?: {
  spellsDir?: string;
  outDir?: string;
  assetsDir?: string;
  highlight?: GrimoireHighlight | null;
}): { outDir: string; outPath: string; spellCount: number; activeCount: number; archivedCount: number; mageCount: number; hasHighlight: boolean } {
  const spellsDir = options?.spellsDir ? resolve(options.spellsDir) : join(ROOT, "spells");
  const outDir = options?.outDir ? resolve(options.outDir) : join(ROOT, "dist");
  const assetsDir = options?.assetsDir ? resolve(options.assetsDir) : join(ROOT, "assets", "mages");
  const outPath = join(outDir, "index.html");
  const today = new Date().toISOString().slice(0, 10);

  const rawCards = loadSpellsFromDir(spellsDir);
  const publicCards = rawCards.filter((c) => c.public !== false);
  const spells = publicCards.map(sanitizeSpellForPublic);
  const activeCount = spells.filter((s) => !s.archived).length;
  const archivedCount = spells.filter((s) => s.archived).length;
  const encounters = encounterPlays(spells, false);
  const mages = buildMagesRoster(spells, "./mages");

  const rawHighlight = options?.highlight !== undefined ? options.highlight : loadPublicHighlight(spellsDir);
  const highlight =
    rawHighlight && spells.some((s) => s.id === rawHighlight.promptId && !s.archived)
      ? {
          ...rawHighlight,
          source: sanitizePublicSource(rawHighlight.source),
          why: sanitizePublicText(rawHighlight.why),
          engagementLabel: rawHighlight.engagementLabel ? sanitizePublicText(rawHighlight.engagementLabel) : undefined,
        }
      : null;

  const html = renderGrimoireHtml({
    mode: "public",
    generatedDate: today,
    spells,
    encounters,
    jobs: buildJobBuckets(spells),
    highlight,
    mages,
    favoriteIds: KEEPER_FAVORITE_IDS,
    votingEnabled: true,
  });

  assertPublicClean(html);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(outPath, html, "utf8");

  if (existsSync(assetsDir)) {
    const destMages = join(outDir, "mages");
    mkdirSync(destMages, { recursive: true });
    for (const m of mages) {
      const srcFile = join(assetsDir, `${m.id}.webp`);
      if (existsSync(srcFile)) {
        cpSync(srcFile, join(destMages, `${m.id}.webp`));
      }
    }
  }

  return {
    outDir,
    outPath,
    spellCount: spells.length,
    activeCount,
    archivedCount,
    mageCount: mages.length,
    hasHighlight: Boolean(highlight),
  };
}

if (import.meta.main) {
  const res = buildPublicGrimoire();
  console.log(`Built Grimoire (${res.activeCount} active, ${res.archivedCount} archived, ${res.mageCount} mages, highlight=${res.hasHighlight}) -> ${res.outPath}`);
}
