import type { CategoryDef } from "../categories";
import type { NewsItem } from "../types";
import { settleCategories, type SourceResult } from "./settle";
import { hashId, sourceFromUrl, stripHtml, toIso, truncate } from "../text";

/** 네이버 검색 API (뉴스) — https://developers.naver.com/docs/serviceapi/search/news/news.md */
export function naverConfigured(): boolean {
  return Boolean(process.env.NAVER_CLIENT_ID && process.env.NAVER_CLIENT_SECRET);
}

interface NaverItem {
  title: string;
  originallink: string;
  link: string;
  description: string;
  pubDate: string;
}

async function fetchCategory(cat: CategoryDef): Promise<NewsItem[]> {
  const url = `https://openapi.naver.com/v1/search/news.json?query=${encodeURIComponent(cat.query)}&display=20&sort=date`;
  const res = await fetch(url, {
    headers: {
      "X-Naver-Client-Id": process.env.NAVER_CLIENT_ID!,
      "X-Naver-Client-Secret": process.env.NAVER_CLIENT_SECRET!,
    },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`네이버 API 오류 (HTTP ${res.status})`);
  const data = (await res.json()) as { items?: NaverItem[] };
  return (data.items ?? []).map((it) => {
    const link = it.originallink || it.link;
    return {
      id: hashId(link),
      platform: "naver" as const,
      category: cat.id,
      title: stripHtml(it.title),
      source: sourceFromUrl(link),
      publishedAt: toIso(it.pubDate),
      link,
      description: truncate(stripHtml(it.description), 500),
    };
  });
}

export function fetchNaver(categories: CategoryDef[]): Promise<SourceResult> {
  return settleCategories(categories, fetchCategory);
}
