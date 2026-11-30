import { CATEGORIES, relevance } from "./categories";
import { fetchGoogleNews } from "./sources/googleNews";
import { fetchNaver, naverConfigured } from "./sources/naver";
import { fetchYoutube, youtubeConfigured } from "./sources/youtube";
import { bigrams, jaccard, normalizeTitle, normalizeUrl, truncate } from "./text";
import type { SourceResult } from "./sources/settle";
import type { CategoryId, NewsItem, NewsResult, Platform, PlatformStatus } from "./types";

const CACHE_TTL_MS = 10 * 60_000;
const PER_CATEGORY_LIMIT = 15;

type NewsCache = Map<string, { at: number; result: NewsResult }>;
const g = globalThis as unknown as { __ebNewsCache?: NewsCache };
const cache: NewsCache = (g.__ebNewsCache ??= new Map());

const LABELS: Record<Platform, string> = { naver: "네이버 뉴스", google: "Google News", youtube: "YouTube" };

export async function collectNews(opts: { categories?: CategoryId[]; force?: boolean } = {}): Promise<NewsResult> {
  const cats = CATEGORIES.filter((c) => !opts.categories?.length || opts.categories.includes(c.id));
  const key = cats.map((c) => c.id).join(",");
  const hit = cache.get(key);
  if (!opts.force && hit && Date.now() - hit.at < CACHE_TTL_MS) return { ...hit.result, fromCache: true };

  const jobs: { platform: Platform; configured: boolean; run: () => Promise<SourceResult> }[] = [
    { platform: "naver", configured: naverConfigured(), run: () => fetchNaver(cats) },
    { platform: "google", configured: true, run: () => fetchGoogleNews(cats) },
    { platform: "youtube", configured: youtubeConfigured(), run: () => fetchYoutube(cats) },
  ];

  // 플랫폼별 병렬 수집 — 한 플랫폼이 실패해도 나머지는 정상 처리
  const settled = await Promise.allSettled(jobs.map((j) => (j.configured ? j.run() : Promise.resolve<SourceResult>({ items: [] }))));
  const platforms: PlatformStatus[] = [];
  const raw: NewsItem[] = [];
  settled.forEach((r, i) => {
    const { platform, configured } = jobs[i];
    const items = r.status === "fulfilled" ? r.value.items : [];
    raw.push(...items);
    platforms.push({
      platform,
      label: LABELS[platform],
      configured,
      ok: configured && r.status === "fulfilled",
      count: items.length,
      error: !configured
        ? "API 키 미설정 (수집 제외)"
        : r.status === "rejected"
          ? String((r.reason as Error)?.message ?? r.reason)
          : undefined,
      warning: r.status === "fulfilled" ? r.value.warning : undefined,
    });
  });

  const items = rank(dedupe(raw));
  const result: NewsResult = {
    items,
    platforms,
    fetchedAt: new Date().toISOString(),
    fromCache: false,
    isSample: false,
  };
  if (items.length) cache.set(key, { at: Date.now(), result });
  return result;
}

/** URL 및 제목 유사도 기반 중복 제거. 다른 매체의 동일 이슈는 relatedSources 로 병합 */
export function dedupe(items: NewsItem[]): NewsItem[] {
  const sorted = [...items].sort((a, b) => (b.description.length > 0 ? 1 : 0) - (a.description.length > 0 ? 1 : 0) || time(b) - time(a));
  const seenUrl = new Set<string>();
  const kept: { item: NewsItem; norm: string; grams: Set<string> }[] = [];
  for (const it of sorted) {
    const u = normalizeUrl(it.link);
    if (seenUrl.has(u)) continue;
    seenUrl.add(u);
    const norm = normalizeTitle(it.title);
    const grams = bigrams(norm);
    const dup = kept.find(
      (k) => k.item.platform !== "youtube" && it.platform !== "youtube" && (k.norm === norm || jaccard(k.grams, grams) >= 0.6),
    );
    if (dup) {
      const rel = (dup.item.relatedSources ??= []);
      if (it.source !== dup.item.source && !rel.includes(it.source)) rel.push(it.source);
      continue;
    }
    kept.push({ item: { ...it, relatedSources: [] }, norm, grams });
  }
  return kept.map((k) => k.item);
}

function time(it: NewsItem): number {
  return it.publishedAt ? new Date(it.publishedAt).getTime() : 0;
}

/** 최신성 + 카테고리 관련성 + 다수 매체 보도 여부로 점수화 후 카테고리별 상위 기사만 유지 */
export function rank(items: NewsItem[]): NewsItem[] {
  const now = Date.now();
  const scored = items.map((it) => {
    const hours = it.publishedAt ? (now - time(it)) / 3_600_000 : 48;
    const recency = Math.max(0, 1 - hours / 48) * 50;
    const rel = Math.min(30, relevance(it.title, it.category) * 8 + relevance(it.description, it.category) * 3);
    const coverage = Math.min(it.relatedSources?.length ?? 0, 4) * 6;
    const info = it.description.length > 40 ? 5 : 0;
    return { ...it, score: Math.round(recency + rel + coverage + info) };
  });
  const out: NewsItem[] = [];
  for (const c of CATEGORIES) {
    out.push(...scored.filter((i) => i.category === c.id).sort((a, b) => b.score! - a.score!).slice(0, PER_CATEGORY_LIMIT));
  }
  return out.sort((a, b) => b.score! - a.score!);
}

/** Gemini 입력용 1차 선별: 최대 10개, 카테고리·매체 다양성 유지, 설명 500자 제한 */
export function selectForAI(items: NewsItem[], max = 10): NewsItem[] {
  const byCat = CATEGORIES.map((c) => items.filter((i) => i.category === c.id && !i.isSample)).filter((l) => l.length);
  const picked: NewsItem[] = [];
  const perSource = new Map<string, number>();
  let round = 0;
  while (picked.length < max && byCat.some((l) => l.length > round)) {
    for (const list of byCat) {
      const it = list[round];
      if (!it || picked.length >= max) continue;
      const n = perSource.get(it.source) ?? 0;
      if (n >= 3) continue;
      perSource.set(it.source, n + 1);
      picked.push({ ...it, description: truncate(it.description, 500) });
    }
    round++;
  }
  return picked;
}

/** AI 미사용 시 상단에 보여줄 '다수 매체 보도' 이슈 (규칙 기반 집계) */
export function topCovered(items: NewsItem[], n = 3): NewsItem[] {
  return items
    .filter((i) => (i.relatedSources?.length ?? 0) > 0)
    .sort((a, b) => b.relatedSources!.length - a.relatedSources!.length || b.score! - a.score!)
    .slice(0, n);
}
