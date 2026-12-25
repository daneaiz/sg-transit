import type { MaintenanceNotice } from "@transport/shared/types";

/**
 * Maintenance that LTA has emailed about, for the app to warn riders of. Only what touches bus arrival times or
 * train alerts belongs here: the app uses nothing else of LTA's. Times are Singapore's, so they end in +08:00.
 *
 * { from: "2027-01-10T00:00:00+08:00", until: "2027-01-10T05:00:00+08:00" }
 */
export const NOTICES: MaintenanceNotice[] = [];

/** Those not over yet, soonest first. */
export function currentNotices(notices: MaintenanceNotice[], now: number): MaintenanceNotice[] {
  return notices
    .filter((n) => Date.parse(n.until) > now)
    .sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
}
