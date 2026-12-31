import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { canOpen } from "@/lib/access";
import { ACCENTS, DEFAULT_APPEARANCE, SHADES, readAppearance } from "@/lib/appearance";

describe("appearance", () => {
  it("reads a saved choice and falls back to the default for anything else", () => {
    expect(readAppearance('{"mode":"dark","accent":"teal"}')).toEqual({ mode: "dark", accent: "teal" });
    expect(readAppearance('{"mode":"neon","accent":"teal"}')).toEqual({ mode: "light", accent: "teal" });
    expect(readAppearance('{"mode":"dark","accent":"mix-aurora"}').accent).toBe("mix-aurora");
    for (const raw of [null, "", "not json", "null", "3"]) expect(readAppearance(raw)).toEqual(DEFAULT_APPEARANCE);
  });

  it("has colours in globals.css for every accent", () => {
    const css = readFileSync(fileURLToPath(new URL("../src/app/globals.css", import.meta.url)), "utf8");
    for (const { key } of [...ACCENTS, ...SHADES]) expect(css, key).toContain(`[data-accent="${key}"]`);
  });

  it("is open to staff who can't open Settings", () => {
    const staff = { adminLevel: "SUPPORT", permissions: [] } as const;
    expect(canOpen(staff, "/settings/appearance")).toBe(true);
    expect(canOpen(staff, "/settings")).toBe(false);
  });
});
