import { collectNews } from "@/lib/news";
import { SAMPLE_NEWS } from "@/lib/sample";
import { clientIp, rateLimit } from "@/lib/security";
import type { NewsResult } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  if (url.searchParams.get("sample") === "1") {
    const result: NewsResult = {
      items: SAMPLE_NEWS,
      platforms: [],
      fetchedAt: new Date().toISOString(),
      fromCache: false,
      isSample: true,
      notice: "예제 데이터입니다. 실제 뉴스가 아닙니다.",
    };
    return Response.json(result);
  }
  let force = url.searchParams.get("refresh") === "1";
  let notice: string | undefined;
  if (force && !rateLimit(`news-refresh:${clientIp(req)}`, 1, 20_000).ok) {
    force = false;
    notice = "새로고침은 20초에 한 번만 가능합니다. 최근 수집 결과를 표시합니다.";
  }
  const result = await collectNews({ force });
  return Response.json({ ...result, notice });
}
