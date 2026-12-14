#!/usr/bin/env bun
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import {
  assertPublicClean,
  encounterPlays,
  loadSpellsFromDir,
  sanitizePublicSource,
  sanitizePublicText,
  sanitizeSpellForPublic,
  type GrimoireHighlight,
} from "./schema";
import { renderGrimoireHtml } from "./grimoire-renderer";

const ROOT = resolve(dirname(import.meta.path), "..");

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
  highlight?: GrimoireHighlight | null;
}): { outDir: string; outPath: string; spellCount: number; hasHighlight: boolean } {
  const spellsDir = options?.spellsDir ? resolve(options.spellsDir) : join(ROOT, "spells");
  const outDir = options?.outDir ? resolve(options.outDir) : join(ROOT, "dist");
  const outPath = join(outDir, "index.html");
  const today = new Date().toISOString().slice(0, 10);

  const rawCards = loadSpellsFromDir(spellsDir);
  const publicCards = rawCards.filter((c) => c.public !== false);
  const spells = publicCards.map(sanitizeSpellForPublic);
  const encounters = encounterPlays(spells, false);

  const rawHighlight = options?.highlight !== undefined ? options.highlight : loadPublicHighlight(spellsDir);
  const highlight =
    rawHighlight && spells.some((s) => s.id === rawHighlight.promptId)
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
    highlight,
  });

  assertPublicClean(html);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(outPath, html, "utf8");

  return {
    outDir,
    outPath,
    spellCount: spells.length,
    hasHighlight: Boolean(highlight),
  };
}

if (import.meta.main) {
  const res = buildPublicGrimoire();
  console.log(`Built Grimoire (${res.spellCount} spells, highlight=${res.hasHighlight}) -> ${res.outPath}`);
}
