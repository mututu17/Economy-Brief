import { ALL_CATEGORY_IDS, isCategoryId } from "@/lib/categories";
import { AiError, generateReport, getLatestReport, getUsage } from "@/lib/gemini";
import { collectNews, selectForAI } from "@/lib/news";
import { scopeOf } from "@/lib/reportService";
import { clientIp, isSameOrigin, rateLimit, tooMany } from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** 저장된 최신 리포트 조회 — Gemini 를 호출하지 않음 */
export async function GET() {
  return Response.json({ report: await getLatestReport(), usage: await getUsage() });
}

/** 'AI 리포트 생성' 버튼 전용 — 동일 뉴스 목록이면 캐시 반환 */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return Response.json({ ok: false, error: "허용되지 않은 요청입니다." }, { status: 403 });
  const rl = rateLimit(`report:${clientIp(req)}`, 3, 60_000);
  if (!rl.ok) return tooMany(rl.retryAfter);

  const body = (await req.json().catch(() => ({}))) as { category?: string };
  const cats = isCategoryId(body.category) ? [body.category] : [...ALL_CATEGORY_IDS];
  const news = await collectNews();
  const pool = news.items.filter((i) => cats.includes(i.category));
  try {
    const { report, cached } = await generateReport(selectForAI(pool), scopeOf(cats));
    return Response.json({ ok: true, report, cached, usage: await getUsage() });
  } catch (e) {
    const err = e instanceof AiError ? e : new AiError("API_ERROR", `AI 분석 실패: ${(e as Error).message}`);
    return Response.json({ ok: false, code: err.code, error: err.message, usage: await getUsage() }, { status: err.status });
  }
}
