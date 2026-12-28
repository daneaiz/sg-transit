// OneMap also finds MRT stations that are still being built, or built but not yet open. No trip can end at one.
// Take a line or a station off when it opens. One missing here is still found, which is better than hiding one that is open.

/** Cross Island Line with its Punggol branch, and Jurong Region Line. */
const LINES = ["CR", "CP", "JS", "JE", "JW"];
/** Bukit Brown, Mount Pleasant and Marina South: trains pass, but do not stop. */
const STATIONS: Record<string, string> = { CC18: "BUKIT BROWN", TE10: "MOUNT PLEASANT", TE21: "MARINA SOUTH" };

const opened = (code: string) => !LINES.includes(code.slice(0, 2)) && !(code in STATIONS);

/** Whether a place OneMap found is a station, or an exit of one, with no trains yet. building: as "ANG MO KIO MRT STATION (CR11)". */
export function isUnopenedStation(building: string): boolean {
  const [, name, rest] = /^(.*?)\s*\b[ML]RT STATION\b(.*)$/i.exec(building) ?? [];
  if (rest === undefined) return false;
  const codes = rest.toUpperCase().match(/\b[A-Z]{2}\d+\b/g);
  // Exits have no number, only the station's name.
  return codes ? !codes.some(opened) : Object.values(STATIONS).includes(name.toUpperCase());
}
