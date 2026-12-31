import { describe, expect, it } from "vitest";

import { canOpen } from "@/lib/access";
import { DEFAULT_APPEARANCE, readAppearance } from "@/lib/appearance";

describe("appearance", () => {
  it("reads a saved choice and falls back to the default for anything else", () => {
    expect(readAppearance('{"mode":"dark","accent":"teal"}')).toEqual({ mode: "dark", accent: "teal" });
    expect(readAppearance('{"mode":"neon","accent":"teal"}')).toEqual({ mode: "light", accent: "teal" });
    for (const raw of [null, "", "not json", "null", "3"]) expect(readAppearance(raw)).toEqual(DEFAULT_APPEARANCE);
  });

  it("is open to staff who can't open Settings", () => {
    const staff = { adminLevel: "SUPPORT", permissions: [] } as const;
    expect(canOpen(staff, "/settings/appearance")).toBe(true);
    expect(canOpen(staff, "/settings")).toBe(false);
  });
});
