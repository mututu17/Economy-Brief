import { isCategoryId } from "@/lib/categories";
import { isValidEmail } from "@/lib/email";
import { clientIp, isSameOrigin, rateLimit, tooMany } from "@/lib/security";
import { getSendLog, getSettings, saveSettings } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!isSameOrigin(req)) return Response.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  const log = await getSendLog();
  return Response.json({ settings: await getSettings(), log: log.entries.slice(0, 10), lastScheduledDate: log.lastScheduledDate ?? null });
}

export async function PUT(req: Request) {
  if (!isSameOrigin(req)) return Response.json({ ok: false, error: "허용되지 않은 요청입니다." }, { status: 403 });
  const rl = rateLimit(`settings:${clientIp(req)}`, 10, 60_000);
  if (!rl.ok) return tooMany(rl.retryAfter);
  const body = (await req.json().catch(() => ({}))) as { email?: unknown; categories?: unknown; autoSend?: unknown };
  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (email && !isValidEmail(email)) return Response.json({ ok: false, error: "올바른 이메일 주소를 입력하세요." }, { status: 400 });
  const categories = Array.isArray(body.categories) ? [...new Set(body.categories.filter(isCategoryId))] : [];
  if (!categories.length) return Response.json({ ok: false, error: "관심 카테고리를 1개 이상 선택하세요." }, { status: 400 });
  const settings = { email, categories, autoSend: body.autoSend === true && Boolean(email) };
  await saveSettings(settings);
  return Response.json({ ok: true, settings });
}
