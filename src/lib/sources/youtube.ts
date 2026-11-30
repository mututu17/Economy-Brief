import { classify, type CategoryDef } from "../categories";
import type { NewsItem } from "../types";
import type { SourceResult } from "./settle";
import { hashId, stripHtml, toIso, truncate } from "../text";

/** YouTube Data API v3 search.list — 호출당 100 유닛 소모하므로 새로고침당 1회만 호출 */
export function youtubeConfigured(): boolean {
  return Boolean(process.env.YOUTUBE_API_KEY);
}

interface YtItem {
  id: { videoId?: string };
  snippet: {
    title: string;
    description: string;
    channelTitle: string;
    publishedAt: string;
    thumbnails?: { medium?: { url: string }; default?: { url: string } };
  };
}

export async function fetchYoutube(categories: CategoryDef[]): Promise<SourceResult> {
  const terms = categories.length === 1 ? [categories[0].query] : ["경제 뉴스", ...categories.map((c) => c.query.split(" ")[0])];
  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    order: "date",
    maxResults: "15",
    q: terms.join("|"),
    regionCode: "KR",
    relevanceLanguage: "ko",
    publishedAfter: new Date(Date.now() - 3 * 86400_000).toISOString(),
    key: process.env.YOUTUBE_API_KEY!,
  });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`, {
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!res.ok) {
    const reason = res.status === 403 ? " — 할당량 초과 또는 키 권한 확인 필요" : "";
    throw new Error(`YouTube API 오류 (HTTP ${res.status})${reason}`);
  }
  const data = (await res.json()) as { items?: YtItem[] };
  const allowed = new Set(categories.map((c) => c.id));
  const items = (data.items ?? []).flatMap((it) => {
    if (!it.id.videoId) return [];
    const title = stripHtml(it.snippet.title);
    const description = truncate(stripHtml(it.snippet.description), 500);
    const category = categories.length === 1 ? categories[0].id : classify(title + " " + description, categories[0].id);
    if (!allowed.has(category)) return [];
    const link = `https://www.youtube.com/watch?v=${it.id.videoId}`;
    return [
      {
        id: hashId(link),
        platform: "youtube" as const,
        category,
        title,
        source: stripHtml(it.snippet.channelTitle),
        publishedAt: toIso(it.snippet.publishedAt),
        link,
        description,
        thumbnail: it.snippet.thumbnails?.medium?.url ?? it.snippet.thumbnails?.default?.url,
      },
    ];
  });
  return { items };
}
