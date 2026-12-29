// Alerts on the rider's phone, through Expo, which hands them on to Apple and Google.
const URL = "https://exp.host/--/api/v2/push/send";

/** The address of one app on one phone. */
export const isPushToken = (s: unknown): s is string => typeof s === "string" && /^Expo(nent)?PushToken\[[\w-]{10,64}\]$/.test(s);

export type Push = { title: string; body: string; /** Of no use after this many seconds. */ ttl: number; data: Record<string, unknown> };

/** False when the app is no longer on that phone, or may not tell it anything. Throws when it is worth another try. */
export async function push(to: string, { title, body, ttl, data }: Push): Promise<boolean> {
  const res = await fetch(URL, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    // Gets through a Focus, where the rider lets it.
    body: JSON.stringify({ to, title, body, ttl, data, sound: "default", priority: "high", interruptionLevel: "time-sensitive" }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Expo push failed (${res.status})`);
  const { data: ticket } = (await res.json()) as { data?: { status?: string; message?: string; details?: { error?: string } } };
  if (ticket?.status === "ok") return true;
  if (ticket?.details?.error === "DeviceNotRegistered") return false;
  throw new Error(`Expo push failed: ${ticket?.details?.error ?? ticket?.message ?? "no ticket"}`);
}
