import roadLinesJson from "../data/openstreetmap/road-lines.json";
import type { Point } from "./geo";

// The roads buses take from stop to stop. From OpenStreetMap: a map that draws them must credit it.

const roadLines: Record<string, string> = roadLinesJson;

/** The road a bus takes from one stop to the next, by their codes. null when it is not known. */
export function roadBetween(from: string, to: string): Point[] | null {
  const text = Object.hasOwn(roadLines, from + to) ? roadLines[from + to] : null;
  return text === null ? null : decodeLine(text);
}

/** Reads a line in Google's encoded polyline format. */
export function decodeLine(text: string): Point[] {
  const points: Point[] = [];
  let i = 0, lat = 0, lng = 0;
  const next = () => {
    let value = 0, shift = 0, chunk: number;
    do {
      chunk = text.charCodeAt(i++) - 63;
      value |= (chunk & 31) << shift;
      shift += 5;
    } while (chunk >= 32);
    return value & 1 ? ~(value >> 1) : value >> 1;
  };
  while (i < text.length) {
    lat += next();
    lng += next();
    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}
