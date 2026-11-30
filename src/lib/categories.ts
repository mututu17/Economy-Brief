import type { CategoryId } from "./types";

export interface CategoryDef {
  id: CategoryId;
  label: string;
  query: string;
  keywords: string[];
}

export const CATEGORIES: CategoryDef[] = [
  {
    id: "domestic",
    label: "국내 경제",
    query: "국내 경제",
    keywords: ["경제", "성장률", "수출", "물가", "소비", "고용", "한국은행", "기재부", "내수", "GDP"],
  },
  {
    id: "global",
    label: "해외 경제",
    query: "세계 경제",
    keywords: ["미국", "중국", "일본", "유럽", "글로벌", "세계", "관세", "무역", "연준", "IMF"],
  },
  {
    id: "stock",
    label: "주식",
    query: "증시 코스피",
    keywords: ["코스피", "코스닥", "증시", "주가", "나스닥", "주식", "상장", "외국인", "S&P"],
  },
  {
    id: "realestate",
    label: "부동산",
    query: "부동산 시장",
    keywords: ["부동산", "아파트", "집값", "분양", "전세", "주택", "매매", "청약", "재건축"],
  },
  {
    id: "rate",
    label: "금리",
    query: "기준금리",
    keywords: ["금리", "기준금리", "금통위", "연준", "국채", "대출금리", "인하", "인상", "채권"],
  },
  {
    id: "fx",
    label: "환율",
    query: "원달러 환율",
    keywords: ["환율", "원달러", "달러", "엔화", "위안", "외환", "원화", "강달러"],
  },
];

export const ALL_CATEGORY_IDS = CATEGORIES.map((c) => c.id);

export function categoryLabel(id: CategoryId): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

export function isCategoryId(v: unknown): v is CategoryId {
  return typeof v === "string" && (ALL_CATEGORY_IDS as string[]).includes(v);
}

/** 제목/설명에서 카테고리 키워드 일치 수로 가장 관련 높은 카테고리를 추정 */
export function classify(text: string, fallback: CategoryId = "domestic"): CategoryId {
  let best = fallback;
  let bestHits = 0;
  for (const c of CATEGORIES) {
    const hits = c.keywords.filter((k) => text.includes(k)).length;
    if (hits > bestHits) {
      best = c.id;
      bestHits = hits;
    }
  }
  return best;
}

export function relevance(text: string, id: CategoryId): number {
  const def = CATEGORIES.find((c) => c.id === id);
  if (!def) return 0;
  return def.keywords.filter((k) => text.includes(k)).length;
}
