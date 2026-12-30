// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(import.meta.dirname, "tokens.css"), "utf8");
const tokens = new Map([...css.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((m) => [m[1], m[2]]));

function colour(name: string): string {
  const value = name.startsWith("#") ? name : tokens.get(name);
  if (!value) throw new Error(`No token --${name} in tokens.css`);
  return value;
}

function luminance(hex: string): number {
  const channel = (offset: number) => {
    const c = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

export function contrast(foreground: string, background: string): number {
  const [a, b] = [luminance(colour(foreground)), luminance(colour(background))].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

const NORMAL_TEXT = 4.5;

// Each pair is text on the surface it is used on. See docs/spec.md section 3.7.
const pairs: [string, string, string][] = [
  ["ink on a panel", "midnight", "panel"],
  ["ink on the page", "midnight", "page"],
  ["ink on a well", "midnight", "well"],
  ["muted ink on a panel", "muted", "panel"],
  ["muted ink on the page", "muted", "page"],
  ["muted ink on a well", "muted", "well"],
  ["Midnight on Sea Green (primary button)", "midnight", "green"],
  ["Midnight on Marigold", "midnight", "marigold"],
  ["Midnight on Coral", "midnight", "coral"],
  ["white on Cerulean solid", "#ffffff", "cerulean-solid"],
  ["white on Raspberry solid (delete button)", "#ffffff", "raspberry-solid"],
  ["Sea Mist on the Midnight hero", "sea-mist", "midnight"],
  ["white on the Midnight hero", "#ffffff", "midnight"],
  ["green text on a panel", "green-text", "panel"],
  ["marigold text on a panel", "marigold-text", "panel"],
  ["coral text on a panel", "coral-text", "panel"],
  ["cerulean text on a panel", "cerulean-text", "panel"],
  ["raspberry text on a panel", "raspberry-text", "panel"],
  ["green text on the page", "green-text", "page"],
  ["marigold text on the page", "marigold-text", "page"],
  ["coral text on the page", "coral-text", "page"],
  ["cerulean text on the page", "cerulean-text", "page"],
  ["raspberry text on the page", "raspberry-text", "page"],
  ["raspberry text on the Raspberry tint (alert chip)", "raspberry-text", "raspberry-tint"],
  ["late card: secondary text on the late tint", "late-muted", "late-tint"],
  ["late card: ink on the late tint", "midnight", "late-tint"],
  ["late card: raspberry text on the late tint", "raspberry-text", "late-tint"],
  ["Lead status chip", "cerulean-text", "cerulean-tint"],
  ["Qualified status chip", "marigold-text", "marigold-tint"],
  ["Customer status chip", "green-text", "green-tint"],
  ["green text on the green tint (drop slot)", "green-text", "green-tint"],
  ["cerulean text on a panel (links)", "cerulean-text", "panel"],
];

for (const stage of ["new", "qualified", "proposal", "negotiation", "won", "lost"]) {
  pairs.push([`${stage} stage chip`, `stage-${stage}-text`, `stage-${stage}-tint`]);
  pairs.push([`${stage} stage chip text on a panel`, `stage-${stage}-text`, "panel"]);
}

describe("brand contrast (N-4)", () => {
  it.each(pairs)("N-4: %s is at least 4.5:1", (_label, foreground, background) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(NORMAL_TEXT);
  });

  it("N-4: the pure brand shades are not used for small text on white, which is why the text shades exist", () => {
    expect(contrast("green", "panel")).toBeLessThan(NORMAL_TEXT);
    expect(contrast("marigold", "panel")).toBeLessThan(NORMAL_TEXT);
    expect(contrast("coral", "panel")).toBeLessThan(NORMAL_TEXT);
  });

  it("N-4: the muted ink on the late tint would fail, which is why the darker shade is used", () => {
    expect(contrast("muted", "late-tint")).toBeLessThan(NORMAL_TEXT);
  });
});
