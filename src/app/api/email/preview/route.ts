import { smtpConfigured } from "@/lib/email";
import { buildManualEmail } from "@/lib/reportService";
import { isSameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** 이메일 미리보기 — 기존 리포트만 사용, Gemini 호출 없음 */
export async function GET(req: Request) {
  if (!isSameOrigin(req)) return Response.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  const { content, to, usedAi, newsCount } = await buildManualEmail();
  return Response.json({ subject: content.subject, html: content.html, to, usedAi, newsCount, smtpConfigured: smtpConfigured() });
}
