"use client";

import { ArrowLeft, Clock, Eye, LoaderCircle, Mail, Save, Send } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Notice } from "@/components/ReportSection";
import { SectionTitle, fullTime } from "@/components/ui";
import { CATEGORIES } from "@/lib/categories";
import type { CategoryId, SendLogEntry, Settings } from "@/lib/types";

interface Status {
  smtp: { configured: boolean };
  cron: { configured: boolean; hour: number; timezone: string };
}
type Msg = { tone: "ok" | "error" | "info" | "warn"; text: string } | null;

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings>({ email: "", categories: CATEGORIES.map((c) => c.id), autoSend: false });
  const [log, setLog] = useState<SendLogEntry[]>([]);
  const [lastScheduled, setLastScheduled] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [saveMsg, setSaveMsg] = useState<Msg>(null);
  const [sendMsg, setSendMsg] = useState<Msg>(null);
  const [preview, setPreview] = useState<{ html: string; subject: string; to: string; usedAi: boolean } | null>(null);
  const [busy, setBusy] = useState<"save" | "preview" | "send" | null>(null);
  const sending = useRef(false);

  const loadSettings = async () => {
    const r = await fetch("/api/settings", { cache: "no-store" });
    if (!r.ok) return;
    const d = (await r.json()) as { settings: Settings; log: SendLogEntry[]; lastScheduledDate: string | null };
    setSettings(d.settings);
    setLog(d.log);
    setLastScheduled(d.lastScheduledDate);
  };

  useEffect(() => {
    void loadSettings();
    fetch("/api/status")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => undefined);
  }, []);

  const toggleCat = (id: CategoryId) =>
    setSettings((s) => ({
      ...s,
      categories: s.categories.includes(id) ? s.categories.filter((c) => c !== id) : [...s.categories, id],
    }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("save");
    setSaveMsg(null);
    try {
      const r = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const d = (await r.json()) as { ok: boolean; error?: string; settings?: Settings };
      if (!r.ok || !d.ok) setSaveMsg({ tone: "error", text: d.error ?? "저장 실패" });
      else {
        setSettings(d.settings!);
        setSaveMsg({ tone: "ok", text: "설정이 서버의 로컬 JSON 파일(data/settings.json)에 저장되었습니다." });
      }
    } catch {
      setSaveMsg({ tone: "error", text: "서버에 연결하지 못했습니다." });
    } finally {
      setBusy(null);
    }
  };

  const loadPreview = async () => {
    setBusy("preview");
    try {
      const r = await fetch("/api/email/preview", { cache: "no-store" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setPreview(await r.json());
    } catch (e) {
      setSendMsg({ tone: "error", text: `미리보기를 불러오지 못했습니다: ${(e as Error).message}` });
    } finally {
      setBusy(null);
    }
  };

  const send = async () => {
    if (sending.current) return;
    sending.current = true;
    setBusy("send");
    setSendMsg(null);
    try {
      const r = await fetch("/api/email/send", { method: "POST" });
      const d = (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      setSendMsg(
        r.ok && d.ok
          ? { tone: "ok", text: d.message ?? "발송 성공" }
          : { tone: "error", text: d.error ?? d.message ?? `발송 실패 (HTTP ${r.status})` },
      );
      void loadSettings();
    } catch {
      setSendMsg({ tone: "error", text: "발송 실패: 서버에 연결하지 못했습니다." });
    } finally {
      sending.current = false;
      setBusy(null);
    }
  };

  const smtpReady = status?.smtp.configured ?? false;

  return (
    <>
      <AppHeader>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-navy-900 hover:bg-slate-50"
        >
          <ArrowLeft className="size-4" aria-hidden /> 대시보드
        </Link>
      </AppHeader>

      <main className="mx-auto grid max-w-6xl gap-8 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[minmax(0,380px)_1fr]">
        <div className="space-y-8">
          <section>
            <SectionTitle icon={<Mail className="size-5" />} title="이메일 수신 설정" />
            <form onSubmit={save} className="space-y-5 rounded-xl border border-slate-200 p-5">
              <label className="block">
                <span className="text-sm font-semibold text-navy-900">수신 이메일 주소</span>
                <input
                  type="email"
                  value={settings.email}
                  onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600"
                />
              </label>

              <fieldset>
                <legend className="text-sm font-semibold text-navy-900">관심 카테고리</legend>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {CATEGORIES.map((c) => (
                    <label
                      key={c.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm ${
                        settings.categories.includes(c.id) ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-600"
                      }`}
                    >
                      <input type="checkbox" checked={settings.categories.includes(c.id)} onChange={() => toggleCat(c.id)} className="accent-emerald-600" />
                      {c.label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={settings.autoSend}
                  onChange={(e) => setSettings({ ...settings, autoSend: e.target.checked })}
                  className="mt-1 accent-emerald-600"
                />
                <span className="text-sm">
                  <span className="font-semibold text-navy-900">매일 자동 발송</span>
                  <span className="block text-xs text-slate-500">
                    매일 {status?.cron.hour ?? 8}시 ({status?.cron.timezone ?? "Asia/Seoul"}) 발송 · 스케줄러(npm run scheduler)와 서버가 실행 중이어야 합니다.
                  </span>
                </span>
              </label>

              <button
                type="submit"
                disabled={busy === "save"}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
              >
                {busy === "save" ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />} 설정 저장
              </button>
              {saveMsg && <Notice tone={saveMsg.tone}>{saveMsg.text}</Notice>}
            </form>
          </section>

          <section className="space-y-2 text-sm">
            <h3 className="font-bold text-navy-900">발송 환경</h3>
            <StatusRow ok={smtpReady} label="Gmail SMTP" okText="발송 가능" offText="미설정 · 미리보기만 가능" />
            <StatusRow ok={status?.cron.configured ?? false} label="예약 실행 (CRON_SECRET)" okText="설정됨" offText="미설정 · 자동 발송 불가" />
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <Clock className="size-3.5" aria-hidden /> 마지막 예약 발송일: {lastScheduled ?? "없음"}
            </p>
          </section>

          {log.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-bold text-navy-900">최근 발송 기록</h3>
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-xs">
                {log.map((l) => (
                  <li key={l.at} className="flex items-start gap-2 p-2.5">
                    <span className={`mt-1 size-2 shrink-0 rounded-full ${l.ok ? "bg-emerald-500" : "bg-red-500"}`} aria-hidden />
                    <div className="min-w-0">
                      <p className="text-slate-500">
                        {fullTime(l.at)} · {l.type === "scheduled" ? "예약" : "수동"}
                      </p>
                      <p className="break-words text-navy-800">{l.message}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section className="min-w-0">
          <SectionTitle
            icon={<Eye className="size-5" />}
            title="오늘의 경제 리포트 미리보기"
            desc="이미 생성된 오늘자 AI 리포트를 사용합니다. 미리보기와 발송은 Gemini API를 호출하지 않습니다."
            right={
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={loadPreview}
                  disabled={busy === "preview"}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-navy-900 hover:bg-slate-50 disabled:opacity-50"
                >
                  {busy === "preview" ? <LoaderCircle className="size-4 animate-spin" /> : <Eye className="size-4" />} 미리보기
                </button>
                <button
                  type="button"
                  onClick={send}
                  disabled={!smtpReady || busy === "send" || !settings.email}
                  title={!smtpReady ? "SMTP 인증 정보가 없어 발송할 수 없습니다" : undefined}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {busy === "send" ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />} 지금 발송
                </button>
              </div>
            }
          />
          {!smtpReady && status && (
            <Notice tone="warn">SMTP 인증 정보(SMTP_USER, SMTP_PASS)가 없어 미리보기 기능만 제공됩니다.</Notice>
          )}
          {sendMsg && <Notice tone={sendMsg.tone}>{sendMsg.text}</Notice>}
          {preview ? (
            <div className="mt-3 overflow-hidden rounded-lg border border-slate-200">
              <div className="space-y-0.5 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600">
                <p>
                  <b>제목</b> {preview.subject}
                </p>
                <p>
                  <b>받는 사람</b> {preview.to || "(저장된 이메일 없음)"} · {preview.usedAi ? "AI 요약 포함" : "AI 요약 미포함"}
                </p>
              </div>
              <iframe title="이메일 미리보기" srcDoc={preview.html} sandbox="" className="h-[640px] w-full bg-white" />
            </div>
          ) : (
            <p className="mt-3 rounded-lg border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
              미리보기 버튼을 눌러 발송될 이메일을 확인하세요. 설정 저장 후 미리보기를 불러와야 관심 카테고리가 반영됩니다.
            </p>
          )}
        </section>
      </main>
    </>
  );
}

function StatusRow({ ok, label, okText, offText }: { ok: boolean; label: string; okText: string; offText: string }) {
  return (
    <p className="flex items-center gap-2 text-sm">
      <span className={`size-2 rounded-full ${ok ? "bg-emerald-500" : "bg-slate-300"}`} aria-hidden />
      <span className="font-medium text-navy-800">{label}</span>
      <span className="text-slate-500">{ok ? okText : offText}</span>
    </p>
  );
}
