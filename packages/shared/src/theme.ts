export type Palette = { bg: string; ink: string; mute: string; line: string; panel: string; sea: string };

export const theme = {
  light: { bg: "#ffffff", ink: "#101614", mute: "#5b6661", line: "#e2e7e4", panel: "#f5f7f6", sea: "#0d3b36" } satisfies Palette,
  dark: { bg: "#0f1513", ink: "#e9efe9", mute: "#9aa6a0", line: "#25302c", panel: "#151d1a", sea: "#08201d" } satisfies Palette,
  accent: "#00463c",
  gold: "#f5b301",
  focus: "#5b12f5",
  radius: 6,
} as const;
