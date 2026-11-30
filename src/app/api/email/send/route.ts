import { smtpConfigured } from "@/lib/email";
import { sendManualEmail } from "@/lib/reportService";
import { clientIp, hasCronSecret, isSameOrigin, rateLimit, tooMany } from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** 수동 발송 — 같은 출처(대시보드) 또는 CRON_SECRET 인증 필요, 수신자는 저장된 주소로 고정 */
export async function POST(req: Request) {
  if (!isSameOrigin(req) && !hasCronSecret(req)) {
    return Response.json({ ok: false, error: "인증되지 않은 요청입니다." }, { status: 401 });
  }
  const rl = rateLimit(`email:${clientIp(req)}`, 3, 10 * 60_000);
  if (!rl.ok) return tooMany(rl.retryAfter, "이메일 발송은 10분에 3회까지 가능합니다.");
  if (!smtpConfigured()) {
    return Response.json({ ok: false, error: "SMTP 인증 정보가 없어 발송할 수 없습니다. 미리보기만 가능합니다." }, { status: 503 });
  }
  const result = await sendManualEmail();
  return Response.json(result, { status: result.ok ? 200 : 500 });
}
