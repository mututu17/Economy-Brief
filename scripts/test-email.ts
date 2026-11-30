/**
 * 이메일 테스트 — npm run test:email                          (모의 테스트: 실제 발송 없음)
 *                 npm run test:email -- --real --to=me@x.com   (실제 테스트: Gmail SMTP 발송)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import nodemailer from "nodemailer";
import { check, has, tag } from "./_env";
import { buildEmail, sendEmail } from "../src/lib/email";
import { parseReport } from "../src/lib/gemini";
import { SAMPLE_NEWS } from "../src/lib/sample";

async function main() {
  console.log(`\n${tag(false)} 이메일 본문 생성 (예제 데이터 + 모의 AI 응답)`);
  const report = parseReport(
    JSON.stringify({
      articles: [{ id: "a1", summary: "[모의 요약] 예제 기사 요약입니다." }],
      skippedIds: [],
      issues: [{ title: "[모의] 예제 이슈", description: "모의 테스트용 설명입니다.", articleIds: ["a1"] }],
      keywords: ["예제"],
      commonTopics: [],
    }),
    SAMPLE_NEWS,
    { key: "mock", scopeKey: "all", scopeLabel: "전체", model: "mock" },
  );
  const withAi = buildEmail({ report, news: SAMPLE_NEWS, categories: ["rate", "fx"] });
  const noAi = buildEmail({ report: null, news: SAMPLE_NEWS, categories: ["rate"], aiNote: "모의: AI 실패" });
  check("제목 형식", withAi.subject === "[Economy Brief] 오늘의 핵심 경제 뉴스");
  check("주요 이슈 / 기사 요약 / 원본 링크 포함", withAi.html.includes("오늘의 주요 경제 이슈") && withAi.html.includes(SAMPLE_NEWS[0].link));
  check("제목·설명 기반 요약 안내 포함", withAi.html.includes("제목 및 설명 기반 요약"));
  check("AI 실패 시 'AI 분석 미포함' 명시", noAi.html.includes("AI 분석 미포함") && !noAi.html.includes("기사별 요약"));
  mkdirSync("data", { recursive: true });
  writeFileSync("data/test-email-preview.html", withAi.html);
  console.log("  미리보기 저장: data/test-email-preview.html");

  const transport = nodemailer.createTransport({ jsonTransport: true });
  const info = await transport.sendMail({ from: "test@example.com", to: "test@example.com", ...withAi });
  check("Nodemailer 메시지 구성 (jsonTransport, 실제 발송 없음)", Boolean(info.messageId));

  const toArg = process.argv.find((a) => a.startsWith("--to="))?.slice(5);
  if (!process.argv.includes("--real")) {
    console.log(
      `\n  ※ 실제 발송은 하지 않았습니다. ${has("SMTP_USER", "SMTP_PASS") ? "npm run test:email -- --real --to=주소 로 실제 테스트" : "SMTP_USER/SMTP_PASS 미설정"}`,
    );
    return;
  }
  if (!has("SMTP_USER", "SMTP_PASS")) {
    console.log("\n  [건너뜀 - SMTP 인증 정보 없음]");
    return;
  }
  const to = toArg || process.env.SMTP_USER!;
  console.log(`\n${tag(true)} Gmail SMTP 발송 → ${to}`);
  try {
    const id = await sendEmail(to, { ...noAi, subject: "[Economy Brief] SMTP 테스트 (예제 데이터)" });
    check("발송 성공", true, id);
  } catch (e) {
    check("발송 성공", false, (e as Error).message);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
