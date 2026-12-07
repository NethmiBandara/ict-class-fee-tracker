import { getHealthReport } from "@ict/core/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const report = await getHealthReport();
  return Response.json(report, { status: report.ok ? 200 : 503 });
}
