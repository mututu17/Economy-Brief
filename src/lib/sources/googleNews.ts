import Parser from "rss-parser";
import type { CategoryDef } from "../categories";
import type { NewsItem } from "../types";
import { settleCategories, type SourceResult } from "./settle";
import { hashId, stripHtml, toIso, truncate } from "../text";

/** Google News RSS — API 키 불필요 */
type GItem = { sourceInfo?: string | { _?: string } };
const parser: Parser<object, GItem> = new Parser({ customFields: { item: [["source", "sourceInfo"]] } });

async function fetchCategory(cat: CategoryDef): Promise<NewsItem[]> {
  const q = encodeURIComponent(`${cat.query} when:2d`);
  const url = `https://news.google.com/rss/search?q=${q}&hl=ko&gl=KR&ceid=KR:ko`;
  const res = await fetch(url, {
    headers: { "User-Agent": "EconomyBrief/0.1 (personal RSS reader)" },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Google News RSS 오류 (HTTP ${res.status})`);
  const feed = await parser.parseString(await res.text());
  return feed.items.slice(0, 20).flatMap((it) => {
    if (!it.link || !it.title) return [];
    const info = it.sourceInfo;
    const source = (typeof info === "string" ? info : info?._)?.trim() || "Google News";
    // RSS 제목은 "기사 제목 - 언론사" 형식
    const title = stripHtml(it.title).replace(new RegExp(`\\s+-\\s+${escapeRe(source)}$`), "");
    // Google News RSS 설명은 제목+언론사 링크뿐이므로 실제 정보가 없으면 비워둔다
    let description = stripHtml(it.contentSnippet || it.content || "");
    if (!description || description.replace(source, "").trim().startsWith(title.slice(0, 15))) description = "";
    return [
      {
        id: hashId(it.link),
        platform: "google" as const,
        category: cat.id,
        title,
        source,
        publishedAt: toIso(it.isoDate || it.pubDate),
        link: it.link,
        description: truncate(description, 500),
      },
    ];
  });
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function fetchGoogleNews(categories: CategoryDef[]): Promise<SourceResult> {
  return settleCategories(categories, fetchCategory);
}
