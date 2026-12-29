import type { Gate } from '@transport/shared';

export const isGate = (x: unknown): x is Gate => {
  const g = x as Gate | null;
  return typeof g === 'object' && g !== null && Number.isFinite(g.lat) && Number.isFinite(g.lng) && typeof g.name === 'string' && typeof g.near === 'string';
};

export const gateKey = (g: Gate) => `${g.lat},${g.lng}`;

export const gateName = (road: string | null) => (road ? `Shortcut on ${road}` : 'Your shortcut');

/** Its name. The first ones were saved as gates. */
export const gateTitle = (g: Gate) => g.name.replace(/^Gate on /, 'Shortcut on ').replace(/^Your gate$/, 'Your shortcut');

/** What to say once a gate is saved during a walk. saved: minutes it takes off; null when the streets could not be asked about. */
export function gateNews(saved: number | null): string {
  if (saved === null) return "Shortcut saved. Couldn't check this walk, so it's for next time.";
  if (saved <= 0) return "Shortcut saved, but it's no shorter for this walk.";
  return `Shortcut saved, ${saved} min shorter. Your legs say thanks 🦵`;
}

/** Further out than this, a gate cannot be told from its neighbours. */
export const GATE_ZOOM = 15.5;
