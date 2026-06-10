import { NextResponse } from "next/server";
import { generateDailyPlan } from "@/ai/generate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/daily -> today's suggested plan as JSON.
// Useful for automation: a cron/launchd job can curl this each morning
// (e.g. to send a notification or pre-warm the model).
export async function GET() {
  try {
    const tasks = await generateDailyPlan();
    return NextResponse.json({
      ok: true,
      date: new Date().toISOString(),
      count: tasks.length,
      tasks,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
