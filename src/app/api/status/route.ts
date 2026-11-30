import { smtpConfigured } from "@/lib/email";
import { geminiConfig, getUsage } from "@/lib/gemini";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** 서비스 연결 상태 (키 값 자체는 절대 반환하지 않음) */
export async function GET() {
  const cfg = geminiConfig();
  const usage = await getUsage();
  return Response.json({
    gemini: { configured: cfg.configured, model: cfg.model, used: usage.count, limit: usage.limit },
    smtp: { configured: smtpConfigured() },
    cron: { configured: Boolean(process.env.CRON_SECRET), hour: Number(process.env.REPORT_HOUR || 8), timezone: process.env.TIMEZONE || "Asia/Seoul" },
  });
}
