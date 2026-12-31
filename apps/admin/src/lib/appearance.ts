// Settings › Appearance: light or dark and the accent colour, kept in this browser (localStorage) and put on <html> as
// the class "dark" and data-accent; globals.css has the colours for each.

export const MODES = ["light", "dark", "system"] as const;
export type Mode = (typeof MODES)[number];

export const ACCENTS = [
  { key: "taxi", label: "Taxi Orange", description: "The brand default, taken from the logo.", color: "#d84315", shade: "#a8330e" },
  { key: "blue", label: "Ocean Blue", description: "Calm and familiar for long shifts.", color: "#1d6fe0", shade: "#1a4fa3" },
  { key: "emerald", label: "Emerald", description: "Fresh and steady. Easy on the eyes all day.", color: "#0a8a5f", shade: "#066044" },
  { key: "teal", label: "Teal", description: "Technical and clean.", color: "#0f857b", shade: "#0b5d57" },
  { key: "saffron", label: "Saffron", description: "Warm and energetic.", color: "#b86200", shade: "#854600" },
  { key: "violet", label: "Violet", description: "Confident, slightly playful.", color: "#7437e6", shade: "#5423ad" },
] as const;

/** Shaded themes: three colours run through the open menu item, icon tiles and main buttons. */
export const SHADES = [
  { key: "mix-sunset", label: "Sunset", description: "Golden yellow into coral and pink.", colors: ["#ffb52e", "#f4511e", "#d61f69"] },
  { key: "mix-ocean", label: "Deep Ocean", description: "Aqua into blue and indigo.", colors: ["#22d3ee", "#2f7bf0", "#4f46e5"] },
  { key: "mix-aurora", label: "Aurora", description: "Green into teal and violet.", colors: ["#4ade80", "#12a594", "#7c3aed"] },
  { key: "mix-berry", label: "Berry", description: "Pink into magenta and purple.", colors: ["#fb7ba8", "#d9338a", "#7e22ce"] },
  { key: "mix-forest", label: "Forest", description: "Lime into green and deep teal.", colors: ["#a3d92f", "#2a9d4a", "#0f6b6b"] },
  { key: "mix-twilight", label: "Twilight", description: "Peach into violet and midnight blue.", colors: ["#ffa07a", "#8f55e8", "#2743a6"] },
] as const;
export type Accent = (typeof ACCENTS)[number]["key"] | (typeof SHADES)[number]["key"];

export interface Appearance {
  readonly mode: Mode;
  readonly accent: Accent;
}

export const DEFAULT_APPEARANCE: Appearance = { mode: "light", accent: "taxi" };
export const APPEARANCE_KEY = "tt-admin-appearance";
export const APPEARANCE_EVENT = "tt-admin-appearance";

/** The saved choice; anything missing or unknown falls back to the default. */
export function readAppearance(raw: string | null): Appearance {
  let saved: { mode?: unknown; accent?: unknown } | null = null;
  try {
    saved = JSON.parse(raw ?? "null");
  } catch {
    // Not ours: use the default.
  }
  return {
    mode: MODES.find((m) => m === saved?.mode) ?? DEFAULT_APPEARANCE.mode,
    accent: [...ACCENTS, ...SHADES].find((a) => a.key === saved?.accent)?.key ?? DEFAULT_APPEARANCE.accent,
  };
}

/**
 * Runs in <head> before the first paint, so a dark page never flashes white, and again when the choice changes (here or
 * in another tab) or the device switches between light and dark.
 */
export const APPEARANCE_SCRIPT = `(function(){var q=matchMedia("(prefers-color-scheme: dark)"),e=document.documentElement;function a(){var s=null;try{s=JSON.parse(localStorage.getItem("${APPEARANCE_KEY}"))}catch(x){}s=s||{};e.classList.toggle("dark",s.mode==="dark"||(s.mode==="system"&&q.matches));e.setAttribute("data-accent",s.accent||"${DEFAULT_APPEARANCE.accent}")}a();q.addEventListener("change",a);addEventListener("storage",a);addEventListener("${APPEARANCE_EVENT}",a)})()`;
