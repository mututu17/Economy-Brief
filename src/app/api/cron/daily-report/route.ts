import { runScheduledReport } from "@/lib/reportService";
import { clientIp, hasCronSecret, rateLimit, tooMany } from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** 예약 발송 트리거 — Authorization: Bearer <CRON_SECRET> 필수 */
async function handle(req: Request) {
  if (!process.env.CRON_SECRET) {
    return Response.json({ status: "failed", message: "CRON_SECRET이 설정되지 않아 예약 실행이 비활성화되었습니다." }, { status: 503 });
  }
  const rl = rateLimit(`cron:${clientIp(req)}`, 6, 60 * 60_000);
  if (!rl.ok) return tooMany(rl.retryAfter);
  if (!hasCronSecret(req)) return Response.json({ status: "failed", message: "인증 실패" }, { status: 401 });
  const result = await runScheduledReport();
  return Response.json(result, { status: result.status === "failed" ? 500 : 200 });
}

export const GET = handle;
export const POST = handle;
