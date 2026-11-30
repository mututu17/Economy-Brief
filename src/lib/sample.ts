import type { NewsItem } from "./types";

/**
 * 예제 데이터 — 실제 뉴스가 아니며 UI 확인 및 모의 테스트 전용.
 * 모든 항목은 isSample=true, 제목에 [예제] 표기, example.com 링크, 게시일 없음.
 * AI 리포트 생성 대상에서 제외된다.
 */
const base = { publishedAt: null, isSample: true, relatedSources: [] as string[] };

export const SAMPLE_NEWS: NewsItem[] = [
  {
    ...base,
    id: "sample-1",
    platform: "naver",
    category: "rate",
    title: "[예제] 중앙은행 기준금리 동결 결정 관련 기사 제목 예시",
    source: "예제 데이터",
    link: "https://example.com/sample-1",
    description: "예제 설명입니다. 실제 기사가 아니며 화면 구성을 확인하기 위한 더미 텍스트입니다.",
    relatedSources: ["예제 매체 A", "예제 매체 B"],
  },
  {
    ...base,
    id: "sample-2",
    platform: "google",
    category: "stock",
    title: "[예제] 주가지수 등락 관련 기사 제목 예시",
    source: "예제 데이터",
    link: "https://example.com/sample-2",
    description: "",
  },
  {
    ...base,
    id: "sample-3",
    platform: "youtube",
    category: "fx",
    title: "[예제] 환율 동향 해설 영상 제목 예시",
    source: "예제 채널",
    link: "https://example.com/sample-3",
    description: "예제 영상 설명입니다. 실제 영상이 아닙니다.",
  },
  {
    ...base,
    id: "sample-4",
    platform: "naver",
    category: "realestate",
    title: "[예제] 주택 거래량 통계 관련 기사 제목 예시",
    source: "예제 데이터",
    link: "https://example.com/sample-4",
    description: "예제 설명입니다. 실제 통계 수치를 포함하지 않습니다.",
  },
];
