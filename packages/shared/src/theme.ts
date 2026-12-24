export type Palette = {
  bg: string; ink: string; mute: string; line: string; panel: string;
  /** The top of Home, the text on it, and its icons. */
  top: string; onTop: string; topIcon: string;
};

export const theme = {
  // mute is a darker shade of the palette's #929397, which is too faint for small text on white.
  light: {
    bg: "#ffffff", ink: "#272831", mute: "#6b6c72", line: "#dedee2", panel: "#f5f5f6",
    top: "#272831", onTop: "#ffffff", topIcon: "#fed415",
  } satisfies Palette,
  dark: {
    bg: "#272831", ink: "#f5f5f6", mute: "#b8b9c1", line: "#43444f", panel: "#32333d",
    top: "#1c1d24", onTop: "#ffffff", topIcon: "#fed415",
  } satisfies Palette,
  /** Primary yellow. Text and icons on it use onAccent; on white or a map it is too faint for lines and dots. */
  accent: "#fed415",
  onAccent: "#272831",
  /** Rewards and notices; also takes onAccent text. */
  highlight: "#fda014",
  /** What must stand out on the map, and service disruptions. */
  alert: "#e14535",
  /** A bus that is arriving. Too faint for text on white: use it as a fill with onAccent text. */
  arriving: "#5fc756",
  /** Bus routes and stops on the map, which is light in both modes. */
  route: "#272831",
  radius: 6,
} as const;
