import { ALL_CATEGORY_IDS, categoryLabel } from "./categories";
import { buildEmail, sendEmail, smtpConfigured, type EmailContent } from "./email";
import { AiError, findCachedByScope, generateReport, getLatestReport, isToday } from "./gemini";
import { collectNews, selectForAI } from "./news";
import { appendSendLog, getSendLog, getSettings } from "./store";
import { localDate } from "./text";
import type { AiReport, CategoryId } from "./types";

export function scopeOf(categories: CategoryId[]): { scopeKey: string; scopeLabel: string } {
  const sorted = [...categories].sort();
  const all = sorted.length === ALL_CATEGORY_IDS.length;
  return { scopeKey: all ? "all" : sorted.join(","), scopeLabel: all ? "전체" : sorted.map(categoryLabel).join(", ") };
}

/** 미리보기/수동 발송용 — 이미 생성된 오늘자 리포트만 사용하고 Gemini 를 호출하지 않는다 */
export async function buildManualEmail(): Promise<{ content: EmailContent; to: string; usedAi: boolean; newsCount: number }> {
  const settings = await getSettings();
  const news = await collectNews({ categories: settings.categories });
  const latest = await getLatestReport();
  const report = isToday(latest) ? latest : null;
  const content = buildEmail({
    report,
    news: news.items,
    categories: settings.categories,
    aiNote: "오늘 생성된 AI 리포트가 없습니다. 대시보드에서 'AI 리포트 생성'을 먼저 실행하면 요약이 포함됩니다.",
  });
  return { content, to: settings.email, usedAi: Boolean(report), newsCount: news.items.length };
}

export async function sendManualEmail(): Promise<{ ok: boolean; message: string }> {
  const { content, to, usedAi, newsCount } = await buildManualEmail();
  const date = localDate();
  if (!to) return { ok: false, message: "수신 이메일 주소가 설정되지 않았습니다." };
  if (!newsCount) return { ok: false, message: "수집된 뉴스가 없어 발송하지 않았습니다." };
  try {
    const id = await sendEmail(to, content);
    const message = `발송 성공 (${usedAi ? "AI 요약 포함" : "AI 요약 미포함"}) · ${id}`;
    await appendSendLog({ at: new Date().toISOString(), date, type: "manual", ok: true, to, message, usedAi });
    return { ok: true, message };
  } catch (e) {
    const message = `발송 실패: ${(e as Error).message}`;
    await appendSendLog({ at: new Date().toISOString(), date, type: "manual", ok: false, to, message, usedAi });
    return { ok: false, message };
  }
}

const g = globalThis as unknown as { __ebScheduledRunning?: boolean };

export type ScheduledStatus = "sent" | "skipped" | "failed";

/** 예약 발송 — 같은 날짜에는 1회만 발송. 캐시된 리포트가 없을 때만 Gemini 호출 */
export async function runScheduledReport(): Promise<{ status: ScheduledStatus; message: string }> {
  const settings = await getSettings();
  const date = localDate();
  if (!settings.autoSend) return { status: "skipped", message: "자동 발송이 꺼져 있습니다." };
  if (!settings.email) return { status: "skipped", message: "수신 이메일 주소가 없습니다." };
  if (!smtpConfigured()) return { status: "skipped", message: "SMTP 미설정 — 미리보기만 가능합니다." };
  if ((await getSendLog()).lastScheduledDate === date) {
    return { status: "skipped", message: `${date} 예약 리포트는 이미 발송되었습니다.` };
  }
  if (g.__ebScheduledRunning) return { status: "skipped", message: "예약 발송이 이미 진행 중입니다." };
  g.__ebScheduledRunning = true;

  try {
    const news = await collectNews({ categories: settings.categories, force: true });
    if (!news.items.length) {
      const message = "수집된 뉴스가 없어 발송하지 않았습니다.";
      await appendSendLog({ at: new Date().toISOString(), date, type: "scheduled", ok: false, to: settings.email, message, usedAi: false });
      return { status: "failed", message };
    }
    const scope = scopeOf(settings.categories);
    let report: AiReport | null = await findCachedByScope(scope.scopeKey);
    let aiNote: string | undefined;
    if (!report) {
      try {
        report = (await generateReport(selectForAI(news.items), scope)).report;
      } catch (e) {
        aiNote = e instanceof AiError ? e.message : `AI 분석 실패: ${(e as Error).message}`;
      }
    }
    const content = buildEmail({ report, news: news.items, categories: settings.categories, aiNote });
    try {
      const id = await sendEmail(settings.email, content);
      const message = `예약 발송 성공 (${report ? "AI 요약 포함" : "AI 요약 미포함"}) · ${id}`;
      await appendSendLog(
        { at: new Date().toISOString(), date, type: "scheduled", ok: true, to: settings.email, message, usedAi: Boolean(report) },
        date,
      );
      return { status: "sent", message };
    } catch (e) {
      const message = `예약 발송 실패: ${(e as Error).message}`;
      await appendSendLog({ at: new Date().toISOString(), date, type: "scheduled", ok: false, to: settings.email, message, usedAi: Boolean(report) });
      return { status: "failed", message };
    }
  } finally {
    g.__ebScheduledRunning = false;
  }
}
