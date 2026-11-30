import { CirclePlay } from "lucide-react";
import Link from "next/link";
import type { Platform } from "@/lib/types";

const TZ = "Asia/Seoul";

export function timeAgo(iso: string | null): string {
  if (!iso) return "게시일 미상";
  const diff = (Date.now() - new Date(iso).getTime()) / 60_000;
  if (diff < 1) return "방금 전";
  if (diff < 60) return `${Math.floor(diff)}분 전`;
  if (diff < 1440) return `${Math.floor(diff / 60)}시간 전`;
  return `${Math.floor(diff / 1440)}일 전`;
}

export function fullTime(iso: string | null): string {
  if (!iso) return "게시일 정보 없음";
  return new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

export function kstDate(d: Date | string = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(d));
}

const BADGE: Record<Platform, { label: string; cls: string; mark: React.ReactNode }> = {
  naver: {
    label: "네이버",
    cls: "bg-[#03c75a]/10 text-[#029c47] ring-[#03c75a]/30",
    mark: <span className="grid size-3.5 place-items-center rounded-[3px] bg-[#03c75a] text-[9px] font-black text-white">N</span>,
  },
  google: {
    label: "Google News",
    cls: "bg-blue-50 text-blue-700 ring-blue-200",
    mark: <span className="grid size-3.5 place-items-center rounded-full bg-blue-600 text-[9px] font-black text-white">G</span>,
  },
  youtube: {
    label: "YouTube",
    cls: "bg-red-50 text-red-600 ring-red-200",
    mark: <CirclePlay className="size-3.5" aria-hidden />,
  },
};

export function PlatformBadge({ platform }: { platform: Platform }) {
  const b = BADGE[platform];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${b.cls}`}>
      {b.mark}
      {b.label}
    </span>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Economy Brief 홈">
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="7" fill="#0b1f3a" />
        <path d="M7 21.5l5.5-5.5 4 3.5L25 10.5" fill="none" stroke="#34d399" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="25" cy="10.5" r="2" fill="#34d399" />
      </svg>
      <span className="text-lg font-extrabold tracking-tight text-navy-900">
        Economy <span className="text-emerald-600">Brief</span>
      </span>
    </Link>
  );
}

export function SectionTitle({ icon, title, desc, right }: { icon: React.ReactNode; title: string; desc?: string; right?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold text-navy-900">
          <span className="text-emerald-600">{icon}</span>
          {title}
        </h2>
        {desc && <p className="mt-1 text-sm text-slate-500">{desc}</p>}
      </div>
      {right}
    </div>
  );
}
