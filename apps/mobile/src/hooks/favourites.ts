/** Toggle a stop code: remove if saved, otherwise append (saved order is kept). */
export function favouritesReducer(codes: string[], code: string): string[] {
  return codes.includes(code) ? codes.filter((c) => c !== code) : [...codes, code];
}
