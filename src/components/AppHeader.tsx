"use client";

import { useEffect, useState } from "react";
import { Logo } from "./ui";

export function AppHeader({ children }: { children?: React.ReactNode }) {
  const [today, setToday] = useState("");
  useEffect(() => {
    setToday(
      new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "full" }).format(new Date()),
    );
  }, []);
  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-4">
          <Logo />
          <span className="hidden border-l border-slate-200 pl-4 text-sm text-slate-500 sm:inline" suppressHydrationWarning>
            {today}
          </span>
        </div>
        <div className="flex items-center gap-2">{children}</div>
      </div>
      <p className="px-4 pb-2 text-xs text-slate-500 sm:hidden" suppressHydrationWarning>
        {today}
      </p>
    </header>
  );
}
