import { NextResponse } from "next/server";
import { getRun } from "workflow/api";

// One watched bus, by the id from POST /api/bus-alert. Nobody can guess another's.
//   GET    whether it is still being watched: { on }
//   DELETE stops it

type Context = { params: Promise<{ id: string }> };
const headers = { "Cache-Control": "no-store" };

async function find({ params }: Context) {
  const { id } = await params;
  if (!/^wrun_\w{10,60}$/.test(id)) return null;
  const run = getRun(id);
  return (await run.exists) ? run : null;
}

const isOn = async (run: NonNullable<Awaited<ReturnType<typeof find>>>) => ["pending", "running"].includes(await run.status);

async function answer(work: () => Promise<boolean>) {
  try {
    return NextResponse.json({ on: await work() }, { headers });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Alerts are unavailable right now." }, { status: 502, headers });
  }
}

export async function GET(_request: Request, context: Context) {
  return answer(async () => {
    const run = await find(context);
    return run !== null && isOn(run);
  });
}

export async function DELETE(_request: Request, context: Context) {
  return answer(async () => {
    const run = await find(context);
    if (run && (await isOn(run))) await run.cancel();
    return false;
  });
}
