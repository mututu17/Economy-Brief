import type { CategoryDef } from "../categories";
import type { NewsItem } from "../types";

export interface SourceResult {
  items: NewsItem[];
  /** 일부 카테고리만 실패한 경우의 경고 */
  warning?: string;
}

/** 카테고리별 요청을 병렬 실행. 전부 실패하면 throw, 일부 실패하면 warning 으로 보고 */
export async function settleCategories(
  categories: CategoryDef[],
  fn: (c: CategoryDef) => Promise<NewsItem[]>,
): Promise<SourceResult> {
  const results = await Promise.allSettled(categories.map(fn));
  const items = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const failed = results.flatMap((r, i) =>
    r.status === "rejected" ? [`${categories[i].label}: ${(r.reason as Error)?.message ?? r.reason}`] : [],
  );
  if (failed.length === results.length && failed.length) throw new Error(failed[0]);
  return { items, warning: failed.length ? `일부 카테고리 수집 실패 (${failed.join(", ")})` : undefined };
}
