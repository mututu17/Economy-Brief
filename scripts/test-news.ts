/**
 * 뉴스 수집 테스트 — npm run test:news
 * - 모의 테스트: 중복 제거 / 선별 로직 (네트워크 없음)
 * - 실제 테스트: Google News RSS(키 불필요), 네이버/YouTube(키가 있을 때만)
 */
import { check, has, tag } from "./_env";
import { collectNews, dedupe, rank, selectForAI } from "../src/lib/news";
import { SAMPLE_NEWS } from "../src/lib/sample";
import type { NewsItem } from "../src/lib/types";

async function main() {
  console.log(`\n${tag(false)} 중복 제거 및 선별 로직`);
  const dupes: NewsItem[] = [
    ...SAMPLE_NEWS,
    { ...SAMPLE_NEWS[0], id: "dup-url", source: "예제 매체 C", link: "https://example.com/sample-1?utm_source=x" },
    { ...SAMPLE_NEWS[0], id: "dup-title", source: "예제 매체 D", link: "https://example.org/other" },
  ];
  const d = dedupe(dupes);
  const first = d.find((i) => i.id === "sample-1");
  check("URL(추적 파라미터 제거) 기준 중복 제거", !d.some((i) => i.id === "dup-url"));
  check("유사 제목 기준 중복 제거 + 관련 매체 병합", !d.some((i) => i.id === "dup-title") && Boolean(first?.relatedSources?.includes("예제 매체 D")));
  check("selectForAI 는 예제 데이터를 제외", selectForAI(rank(d)).length === 0);

  console.log(`\n${tag(true)} 플랫폼별 수집 (Google News RSS는 키 없이 실제 호출)`);
  const t = Date.now();
  const r = await collectNews({ force: true });
  for (const p of r.platforms) {
    const label = p.configured ? tag(true) : "[건너뜀 - API 키 없음]";
    console.log(`  ${label} ${p.label}: ${p.ok ? `성공 ${p.count}건` : p.error}`);
  }
  check("최소 1개 플랫폼에서 수집", r.items.length > 0, `${r.items.length}건 (중복 제거 후), ${Date.now() - t}ms`);
  check("필수 필드(제목/출처/링크) 존재", r.items.every((i) => i.title && i.source && /^https?:/.test(i.link)));
  const ai = selectForAI(r.items);
  check("Gemini 입력 최대 10개 / 설명 500자 이하", ai.length <= 10 && ai.every((i) => i.description.length <= 500), `${ai.length}개`);
  console.log("\n  상위 5개:");
  r.items.slice(0, 5).forEach((i) => console.log(`   - [${i.platform}/${i.category}] ${i.title} (${i.source}, score ${i.score})`));
  if (!has("NAVER_CLIENT_ID", "NAVER_CLIENT_SECRET")) console.log("\n  ※ 네이버: API 키가 없어 실제 테스트하지 않음");
  if (!has("YOUTUBE_API_KEY")) console.log("  ※ YouTube: API 키가 없어 실제 테스트하지 않음");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
