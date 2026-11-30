import { ExternalLink, Layers } from "lucide-react";
import { categoryLabel } from "@/lib/categories";
import type { NewsItem } from "@/lib/types";
import { PlatformBadge, fullTime, timeAgo } from "./ui";

export function NewsCard({ item }: { item: NewsItem }) {
  const related = item.relatedSources ?? [];
  return (
    <article className="flex flex-col rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-navy-700/40">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
        <PlatformBadge platform={item.platform} />
        <span className="font-medium text-navy-800">{item.source}</span>
        <span aria-hidden>·</span>
        <time dateTime={item.publishedAt ?? undefined} title={fullTime(item.publishedAt)}>
          {timeAgo(item.publishedAt)}
        </time>
        <span className="ml-auto rounded bg-navy-50 px-1.5 py-0.5 text-[11px] font-medium text-navy-700">{categoryLabel(item.category)}</span>
      </div>

      <div className="mt-3 flex gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-navy-900">
            <a href={item.link} target="_blank" rel="noopener noreferrer" className="hover:underline">
              {item.title}
            </a>
          </h3>
          {item.description ? (
            <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-slate-600">{item.description}</p>
          ) : (
            <p className="mt-1.5 text-xs text-slate-400">제공된 설명 없음 (제목만 수집됨)</p>
          )}
        </div>
        {item.thumbnail && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.thumbnail} alt="" loading="lazy" className="h-16 w-28 shrink-0 rounded object-cover" />
        )}
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-xs">
        {related.length > 0 ? (
          <span className="flex items-center gap-1 text-slate-500" title={related.join(", ")}>
            <Layers className="size-3.5" aria-hidden />
            {related.length}개 매체 추가 보도
          </span>
        ) : (
          <span />
        )}
        <a
          href={item.link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800"
        >
          {item.platform === "youtube" ? "영상 보기" : "원문 보기"}
          <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
    </article>
  );
}
