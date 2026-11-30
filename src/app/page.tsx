"use client";

import { Database, Flame, LoaderCircle, Mail, Newspaper, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { NewsCard } from "@/components/NewsCard";
import { Notice, ReportSection, type ReportState } from "@/components/ReportSection";
import { PlatformBadge, SectionTitle, kstDate, timeAgo } from "@/components/ui";
import { CATEGORIES, categoryLabel } from "@/lib/categories";
import type { AiReport, CategoryId, NewsItem, NewsResult } from "@/lib/types";

interface Status {
  gemini: { configured: boolean; model: string; used: number; limit: number };
  smtp: { configured: boolean };
}

type Tab = CategoryId | "all";

export default function Dashboard() {
  const [news, setNews] = useState<NewsResult | null>(null);
  const [newsLoading, setNewsLoading] = useState(true);
  const [newsError, setNewsError] = useState<string>();
  const [tab, setTab] = useState<Tab>("all");
  const [visible, setVisible] = useState(12);
  const [status, setStatus] = useState<Status | null>(null);
  const [report, setReport] = useState<AiReport | null>(null);
  const [reportState, setReportState] = useState<ReportState>({ loading: false });
  const reportBusy = useRef(false);
  const newsBusy = useRef(false);

  const loadNews = useCallback(async (mode: "normal" | "refresh" | "sample") => {
    if (newsBusy.current) return;
    newsBusy.current = true;
    setNewsLoading(true);
    setNewsError(undefined);
    try {
      const q = mode === "refresh" ? "?refresh=1" : mode === "sample" ? "?sample=1" : "";
      const res = await fetch(`/api/news${q}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setNews((await res.json()) as NewsResult);
    } catch (e) {
      setNewsError(`뉴스를 불러오지 못했습니다: ${(e as Error).message}`);
    } finally {
      newsBusy.current = false;
      setNewsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNews("normal");
    fetch("/api/status")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setStatus(null));
    // 저장된 리포트만 조회 (Gemini 호출 없음)
    fetch("/api/report")
      .then((r) => r.json())
      .then((d: { report: AiReport | null }) => setReport(d.report))
      .catch(() => undefined);
  }, [loadNews]);

  const items = useMemo(() => news?.items ?? [], [news]);
  const filtered = useMemo(() => (tab === "all" ? items : items.filter((i) => i.category === tab)), [items, tab]);
  const counts = useMemo(() => {
    const m = new Map<Tab, number>([["all", items.length]]);
    for (const i of items) m.set(i.category, (m.get(i.category) ?? 0) + 1);
    return m;
  }, [items]);

  const todayReport = report && kstDate(report.generatedAt) === kstDate() ? report : null;
  const covered = useMemo(
    () =>
      items
        .filter((i) => !i.isSample && (i.relatedSources?.length ?? 0) > 0)
        .sort((a, b) => b.relatedSources!.length - a.relatedSources!.length || (b.score ?? 0) - (a.score ?? 0))
        .slice(0, 3),
    [items],
  );

  const generate = async () => {
    if (reportBusy.current) return; // 연속 클릭 방지
    reportBusy.current = true;
    setReportState({ loading: true });
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: tab }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        report?: AiReport;
        cached?: boolean;
        usage?: { count: number; limit: number };
      };
      if (data.usage && status) setStatus({ ...status, gemini: { ...status.gemini, used: data.usage.count, limit: data.usage.limit } });
      if (!res.ok || !data.ok || !data.report) {
        setReportState({ loading: false, error: data.error ?? `AI 리포트 생성 실패 (HTTP ${res.status})` });
      } else {
        setReport(data.report);
        setReportState({
          loading: false,
          info: data.cached ? "동일한 뉴스 목록의 캐시된 리포트를 표시합니다 (API 호출 없음)." : "AI 리포트가 생성되었습니다.",
        });
      }
    } catch (e) {
      setReportState({ loading: false, error: `서버에 연결하지 못했습니다: ${(e as Error).message}` });
    } finally {
      reportBusy.current = false;
    }
  };

  const reportDisabled = newsLoading
    ? "뉴스 수집이 끝나면 생성할 수 있습니다."
    : news?.isSample
    ? "예제 데이터는 AI 분석 대상이 아닙니다. 실제 뉴스를 수집한 뒤 생성하세요."
    : !filtered.length
      ? "분석할 뉴스가 없습니다."
      : undefined;

  return (
    <>
      <AppHeader>
        <button
          type="button"
          onClick={() => loadNews("refresh")}
          disabled={newsLoading}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-navy-900 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`size-4 ${newsLoading ? "animate-spin" : ""}`} aria-hidden />
          뉴스 새로고침
        </button>
        <Link
          href="/settings"
          className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <Mail className="size-4" aria-hidden />
          <span className="hidden sm:inline">이메일 설정</span>
        </Link>
      </AppHeader>

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-6 sm:px-6 sm:py-8">
        <StatusBar news={news} status={status} />

        {news?.isSample && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span>
              <b>예제 데이터 표시 중</b> — 화면 확인용 더미 데이터이며 실제 최신 뉴스가 아닙니다.
            </span>
            <button type="button" onClick={() => loadNews("refresh")} className="font-semibold underline">
              실제 뉴스 수집
            </button>
          </div>
        )}
        {news?.notice && !news.isSample && <Notice tone="info">{news.notice}</Notice>}

        {/* 상단: 오늘의 핵심 경제 이슈 */}
        <section aria-labelledby="issues">
          <SectionTitle
            icon={<Flame className="size-5" />}
            title="오늘의 핵심 경제 이슈"
            desc={
              todayReport?.issues.length
                ? `Gemini AI 분석 결과 · ${todayReport.scopeLabel}`
                : "AI 리포트가 없어 여러 매체가 함께 보도한 뉴스를 규칙 기반으로 표시합니다 (AI 분석 아님)."
            }
          />
          <div className="grid gap-4 md:grid-cols-3">
            {todayReport?.issues.length
              ? todayReport.issues.map((issue, i) => (
                  <IssueCard key={issue.title} index={i} title={issue.title} body={issue.description} links={issue.related} ai />
                ))
              : covered.length
                ? covered.map((n, i) => (
                    <IssueCard
                      key={n.id}
                      index={i}
                      title={n.title}
                      body={`${n.source} 외 ${n.relatedSources!.length}개 매체 보도 · ${timeAgo(n.publishedAt)}`}
                      links={[n]}
                    />
                  ))
                : (
                  <p className="rounded-lg border border-dashed border-slate-300 p-6 text-sm text-slate-500 md:col-span-3">
                    {newsLoading ? "뉴스 수집 중…" : "표시할 이슈가 없습니다. 아래에서 AI 리포트를 생성해 보세요."}
                  </p>
                )}
          </div>
        </section>

        {/* 중앙: 카테고리별 뉴스 */}
        <section aria-labelledby="news">
          <SectionTitle
            icon={<Newspaper className="size-5" />}
            title="카테고리별 주요 뉴스"
            desc="최신성 · 카테고리 관련성 · 다수 매체 보도 여부로 정렬, 제목·URL 기준 중복 제거"
          />
          <div className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist">
            {(["all", ...CATEGORIES.map((c) => c.id)] as Tab[]).map((id) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => {
                  setTab(id);
                  setVisible(12);
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset transition-colors ${
                  tab === id ? "bg-navy-900 text-white ring-navy-900" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                {id === "all" ? "전체" : categoryLabel(id)}
                <span className={`ml-1.5 text-xs ${tab === id ? "text-emerald-300" : "text-slate-400"}`}>{counts.get(id) ?? 0}</span>
              </button>
            ))}
          </div>

          {newsError && <Notice tone="error">{newsError}</Notice>}
          {newsLoading && !news ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
              <LoaderCircle className="size-4 animate-spin" /> 뉴스를 수집하고 있습니다…
            </div>
          ) : filtered.length ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filtered.slice(0, visible).map((item) => (
                  <NewsCard key={item.id} item={item} />
                ))}
              </div>
              {filtered.length > visible && (
                <div className="mt-5 text-center">
                  <button
                    type="button"
                    onClick={() => setVisible((v) => v + 12)}
                    className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-navy-900 hover:bg-slate-50"
                  >
                    더 보기 ({filtered.length - visible})
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              <p>수집된 뉴스가 없습니다. 네트워크 상태와 플랫폼 연결 상태를 확인하세요.</p>
              {!news?.isSample && (
                <button type="button" onClick={() => loadNews("sample")} className="mt-3 font-semibold text-emerald-700 underline">
                  예제 데이터로 화면 확인하기
                </button>
              )}
            </div>
          )}
        </section>

        {/* 하단: Gemini AI 리포트 */}
        <ReportSection
          report={report}
          state={reportState}
          scopeLabel={tab === "all" ? "전체" : categoryLabel(tab)}
          usage={status ? { used: status.gemini.used, limit: status.gemini.limit } : null}
          geminiReady={status?.gemini.configured ?? true}
          disabledReason={reportDisabled}
          onGenerate={generate}
        />
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-400">
        Economy Brief · 개인용 MVP · 뉴스 저작권은 각 언론사 및 채널에 있습니다.
      </footer>
    </>
  );
}

function IssueCard({
  index,
  title,
  body,
  links,
  ai,
}: {
  index: number;
  title: string;
  body: string;
  links: Pick<NewsItem, "id" | "link" | "source" | "platform">[];
  ai?: boolean;
}) {
  return (
    <article className="flex flex-col rounded-lg bg-navy-900 p-5 text-white">
      <div className="flex items-center justify-between">
        <span className="font-mono text-2xl font-bold text-emerald-400">{String(index + 1).padStart(2, "0")}</span>
        <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] text-slate-300">{ai ? "AI 분석" : "다수 매체 보도"}</span>
      </div>
      <h3 className="mt-3 font-bold leading-snug">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-300">{body}</p>
      {links.length > 0 && (
        <div className="mt-auto flex flex-wrap gap-x-3 gap-y-1 pt-4 text-xs">
          {links.slice(0, 3).map((l) => (
            <a key={l.id} href={l.link} target="_blank" rel="noopener noreferrer" className="text-emerald-300 hover:text-emerald-200 hover:underline">
              {l.source} 원문 ↗
            </a>
          ))}
        </div>
      )}
    </article>
  );
}

function StatusBar({ news, status }: { news: NewsResult | null; status: Status | null }) {
  const dot = (state: "ok" | "off" | "err" | "warn") =>
    ({ ok: "bg-emerald-500", off: "bg-slate-300", err: "bg-red-500", warn: "bg-amber-500" })[state];
  return (
    <section aria-label="연결 상태" className="flex flex-wrap items-center gap-2 text-xs">
      {news?.platforms.map((p) => {
        const state = !p.configured ? "off" : !p.ok ? "err" : p.warning ? "warn" : "ok";
        return (
          <span
            key={p.platform}
            title={p.error ?? p.warning ?? `${p.count}건 수집`}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1"
          >
            <span className={`size-2 rounded-full ${dot(state)}`} aria-hidden />
            <PlatformBadge platform={p.platform} />
            <span className="text-slate-600">
              {state === "ok"
                ? `연결됨 · ${p.count}건`
                : state === "warn"
                  ? `일부 실패 · ${p.count}건`
                  : state === "off"
                    ? "키 미설정"
                    : "수집 실패"}
            </span>
          </span>
        );
      })}
      {status && (
        <>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1 text-slate-600">
            <span className={`size-2 rounded-full ${dot(status.gemini.configured ? "ok" : "off")}`} aria-hidden />
            Gemini {status.gemini.configured ? `· ${status.gemini.model}` : "키 미설정"}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1 text-slate-600">
            <span className={`size-2 rounded-full ${dot(status.smtp.configured ? "ok" : "off")}`} aria-hidden />
            이메일 {status.smtp.configured ? "발송 가능" : "미리보기 전용"}
          </span>
        </>
      )}
      {news && !news.isSample && (
        <span className="ml-auto inline-flex items-center gap-1 text-slate-400">
          <Database className="size-3.5" aria-hidden />
          {news.fromCache ? "캐시된 수집 결과 · " : ""}
          {timeAgo(news.fetchedAt)} 수집
        </span>
      )}
    </section>
  );
}
