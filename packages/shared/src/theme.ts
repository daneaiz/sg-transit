export type Palette = {
  bg: string; ink: string; mute: string; line: string; panel: string;
  /** Buttons and bus number plates, and the text on them. */
  button: string; onButton: string;
  /** What lies behind cards, the cards, and the soft edge under anything raised. */
  page: string; card: string; edge: string;
  /** Groups things within a row, straight on bg. */
  block: string;
};

/** ink: outlines that must stand out from the ground, and names. edge: around white and yellow dots. */
export type MapColors = { ground: string; road: string; stop: string; ink: string; edge: string; walk: string };

export const theme = {
  light: {
    bg: "#ffffff", ink: "#152238", mute: "#566575", line: "#dce4e8", panel: "#eef2f4",
    button: "#152238", onButton: "#ffffff",
    page: "#e6ecef", card: "#ffffff", edge: "#b9c6ce",
    block: "#eef2f4",
  } satisfies Palette,
  dark: {
    bg: "#0f1928", ink: "#edf2f6", mute: "#a3b3c2", line: "#2a3a4e", panel: "#1a2738",
    button: "#edf2f6", onButton: "#152238",
    page: "#0a121d", card: "#1a2738", edge: "#33465c",
    block: "#22324a",
  } satisfies Palette,
  /** Yellow, only for what the rider has earned or lit. Text and icons on it use onAccent. */
  accent: "#fed415",
  onAccent: "#152238",
  /** An outline around yellow. */
  accentPale: "#ffe97a",
  /** The edge of a lit bus stop. */
  accentDeep: "#c98a10",
  /** The rider, the destination, and service disruptions. */
  alert: "#e14535",
  /** The edge of the next stop, which blinks red. */
  alertDeep: "#9e2a1f",
  /** A bus that is arriving. Too faint for text on white: use it as a fill with onArriving text. */
  arriving: "#5fc756",
  onArriving: "#14231a",
  /** Where the bus to come is on a map, with white on it, and the light around it. */
  coming: "#1f74d6",
  comingPale: "#6db1ff",
  /** The same for a bus that has just left. */
  gone: "#74838f",
  /** The tick on a stop passed and lit. */
  done: "#2b8a34",
  /** The maps. The bus stop map is light in both modes. */
  map: { ground: "#e6ecef", road: "#ffffff", stop: "#9fb0bb", ink: "#152238", edge: "#152238", walk: "#566575" } satisfies MapColors,
  mapDark: { ground: "#131f30", road: "#34475f", stop: "#6b8096", ink: "#edf2f6", edge: "#0f1928", walk: "#a3b3c2" } satisfies MapColors,
  radius: 8,
} as const;
