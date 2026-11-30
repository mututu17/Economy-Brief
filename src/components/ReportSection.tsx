import { CircleAlert, CircleCheck, ExternalLink, Hash, Info, LoaderCircle, Sparkles } from "lucide-react";
import type { AiReport } from "@/lib/types";
import { PlatformBadge, SectionTitle, fullTime } from "./ui";

export interface ReportState {
  loading: boolean;
  error?: string;
  info?: string;
}

interface Props {
  report: AiReport | null;
  state: ReportState;
  scopeLabel: string;
  usage: { used: number; limit: number } | null;
  geminiReady: boolean;
  disabledReason?: string;
  onGenerate: () => void;
}

export function ReportSection({ report, state, scopeLabel, usage, geminiReady, disabledReason, onGenerate }: Props) {
  const disabled = state.loading || !geminiReady || Boolean(disabledReason);
  return (
    <section className="rounded-xl border border-slate-200 bg-navy-50/60 p-5 sm:p-6" aria-labelledby="ai-report">
      <SectionTitle
        icon={<Sparkles className="size-5" />}
        title="Gemini AI 경제 리포트"
        desc="버튼을 누를 때만 Gemini API를 1회 호출합니다. 동일한 뉴스 목록은 60분간 캐시된 결과를 재사용합니다."
        right={
          <div className="flex flex-col items-end gap-1">
            <button
              type="button"
              onClick={onGenerate}
              disabled={disabled}
              className="inline-flex items-center gap-2 rounded-md bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {state.loading ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              {state.loading ? "분석 중…" : `AI 리포트 생성 (${scopeLabel})`}
            </button>
            {usage && (
              <span className="text-xs text-slate-500">
                오늘 Gemini 호출 {usage.used}/{usage.limit}회
              </span>
            )}
          </div>
        }
      />

      {!geminiReady && (
        <Notice tone="warn">GEMINI_API_KEY가 설정되지 않아 AI 분석을 사용할 수 없습니다. 뉴스 수집과 원문 조회는 정상 동작합니다.</Notice>
      )}
      {disabledReason && geminiReady && <Notice tone="info">{disabledReason}</Notice>}
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.info && !state.error && <Notice tone="ok">{state.info}</Notice>}

      {!report ? (
        <p className="mt-4 rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          아직 생성된 AI 리포트가 없습니다.
        </p>
      ) : (
        <div className="mt-4 space-y-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="font-semibold text-navy-800">범위: {report.scopeLabel}</span>
            <span>생성: {fullTime(report.generatedAt)}</span>
            <span>모델: {report.model}</span>
            <span>입력 기사 {report.inputCount}개</span>
          </div>
          <p className="flex items-start gap-1.5 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            기사 본문·영상 자막을 수집하지 않았습니다. 모든 요약은 <b>제목 및 제공된 설명 기반</b>이며, 정확한 내용은 원문 링크에서 확인하세요.
          </p>

          {report.keywords.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {report.keywords.map((k) => (
                <span key={k} className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  <Hash className="size-3" aria-hidden />
                  {k}
                </span>
              ))}
            </div>
          )}

          {report.commonTopics.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-bold text-navy-900">여러 매체가 함께 다룬 이슈</h3>
              <ul className="mt-2 space-y-2">
                {report.commonTopics.map((t) => (
                  <li key={t.topic} className="text-sm">
                    <span className="font-medium text-navy-800">{t.topic}</span>
                    <span className="ml-2 text-xs text-slate-500">{t.sources.join(" · ")}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h3 className="mb-2 text-sm font-bold text-navy-900">기사별 요약 ({report.articles.length})</h3>
            <ol className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
              {report.articles.map((a, i) => (
                <li key={a.id} className="p-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-emerald-700">{String(i + 1).padStart(2, "0")}</span>
                    <PlatformBadge platform={a.platform} />
                    <span className="font-medium text-navy-800">{a.source}</span>
                    <span>{fullTime(a.publishedAt)}</span>
                  </div>
                  <p className="mt-1.5 font-semibold text-navy-900">{a.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">{a.summary}</p>
                  <a
                    href={a.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    {a.platform === "youtube" ? "원본 영상" : "원본 기사"} <ExternalLink className="size-3" aria-hidden />
                  </a>
                </li>
              ))}
            </ol>
          </div>

          {report.skipped.length > 0 && (
            <div className="text-xs text-slate-500">
              <p className="font-semibold">정보 부족으로 요약하지 않은 기사</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {report.skipped.map((s) => (
                  <li key={s.id}>
                    <a href={s.link} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      {s.title}
                    </a>{" "}
                    ({s.source})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function Notice({ tone, children }: { tone: "warn" | "error" | "info" | "ok"; children: React.ReactNode }) {
  const styles = {
    warn: "border-amber-200 bg-amber-50 text-amber-800",
    error: "border-red-200 bg-red-50 text-red-700",
    info: "border-slate-200 bg-white text-slate-600",
    ok: "border-emerald-200 bg-emerald-50 text-emerald-800",
  }[tone];
  const Icon = tone === "ok" ? CircleCheck : tone === "info" ? Info : CircleAlert;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`mt-3 flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${styles}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}
