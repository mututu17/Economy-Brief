import nodemailer from "nodemailer";
import { categoryLabel } from "./categories";
import { formatKoreanDateTime, localDate } from "./text";
import type { AiReport, CategoryId, NewsItem } from "./types";

export function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? esc(u) : "#");

const PLATFORM: Record<string, string> = { naver: "네이버", google: "Google News", youtube: "YouTube" };

/** 이메일 본문 생성 — report 가 없으면 AI 분석 없이 수집 뉴스 목록만 포함하고 그 사실을 명시 */
export function buildEmail(opts: {
  report: AiReport | null;
  news: NewsItem[];
  categories: CategoryId[];
  aiNote?: string;
}): EmailContent {
  const { report, news, categories } = opts;
  const date = localDate();
  const subject = "[Economy Brief] 오늘의 핵심 경제 뉴스";
  const navy = "#0b1f3a";
  const green = "#059669";
  const muted = "#64748b";
  const link = (href: string, label: string) =>
    `<a href="${safeUrl(href)}" style="color:${green};text-decoration:none;font-weight:600">${esc(label)}</a>`;
  const section = (title: string, body: string) =>
    `<tr><td style="padding:24px 28px 8px"><h2 style="margin:0 0 12px;font-size:16px;color:${navy};border-left:3px solid ${green};padding-left:8px">${esc(title)}</h2>${body}</td></tr>`;

  const parts: string[] = [];
  const lines: string[] = [`${subject} (${date})`, `관심 카테고리: ${categories.map(categoryLabel).join(", ")}`, ""];

  if (report) {
    if (report.issues.length) {
      parts.push(
        section(
          "오늘의 주요 경제 이슈",
          report.issues
            .map(
              (i, n) =>
                `<div style="margin-bottom:14px"><div style="font-weight:700;color:${navy}">${n + 1}. ${esc(i.title)}</div><div style="color:#334155;font-size:14px;line-height:1.6;margin-top:4px">${esc(i.description)}</div>${
                  i.related.length
                    ? `<div style="font-size:12px;margin-top:4px">${i.related.map((r) => link(r.link, `${r.source} 원문`)).join(" · ")}</div>`
                    : ""
                }</div>`,
            )
            .join(""),
        ),
      );
      lines.push("■ 오늘의 주요 경제 이슈");
      report.issues.forEach((i, n) => lines.push(`${n + 1}. ${i.title} — ${i.description}`, ...i.related.map((r) => `   ${r.link}`)));
      lines.push("");
    }
    if (report.keywords.length) {
      parts.push(
        section(
          "주요 키워드",
          report.keywords
            .map(
              (k) =>
                `<span style="display:inline-block;margin:0 6px 6px 0;padding:3px 10px;border-radius:999px;background:#ecfdf5;color:#047857;font-size:12px">#${esc(k)}</span>`,
            )
            .join(""),
        ),
      );
      lines.push(`■ 키워드: ${report.keywords.join(", ")}`, "");
    }
    parts.push(
      section(
        "기사별 요약",
        report.articles
          .map(
            (a) =>
              `<div style="padding:12px 0;border-bottom:1px solid #e2e8f0"><div style="font-size:12px;color:${muted}">${esc(PLATFORM[a.platform])} · ${esc(a.source)} · ${esc(formatKoreanDateTime(a.publishedAt))}</div><div style="font-weight:700;color:${navy};margin:4px 0">${esc(a.title)}</div><div style="font-size:14px;line-height:1.6;color:#334155">${esc(a.summary)}</div><div style="font-size:12px;margin-top:6px">${link(a.link, a.platform === "youtube" ? "원본 영상 보기 →" : "원본 기사 보기 →")}</div></div>`,
          )
          .join(""),
      ),
    );
    lines.push("■ 기사별 요약");
    report.articles.forEach((a) => lines.push(`- [${a.source}] ${a.title}`, `  ${a.summary}`, `  ${a.link}`));
    lines.push("");
  } else {
    const notice = opts.aiNote ?? "AI 리포트가 생성되지 않았습니다.";
    parts.push(
      `<tr><td style="padding:20px 28px 0"><div style="background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;font-size:13px;padding:10px 12px;border-radius:6px">AI 분석 미포함: ${esc(notice)} 아래는 수집된 뉴스 원문 목록입니다.</div></td></tr>`,
    );
    lines.push(`※ AI 분석 미포함: ${notice}`, "");
  }

  const headlines = news.filter((n) => !report?.articles.some((a) => a.id === n.id)).slice(0, report ? 5 : 10);
  if (headlines.length) {
    parts.push(
      section(
        report ? "추가 주요 뉴스" : "주요 뉴스 (원문 목록)",
        `<ul style="margin:0;padding-left:18px">${headlines
          .map(
            (n) =>
              `<li style="margin-bottom:8px;font-size:14px">${link(n.link, n.title)}<div style="font-size:12px;color:${muted}">${esc(PLATFORM[n.platform])} · ${esc(n.source)} · ${esc(formatKoreanDateTime(n.publishedAt))}</div></li>`,
          )
          .join("")}</ul>`,
      ),
    );
    lines.push(report ? "■ 추가 주요 뉴스" : "■ 주요 뉴스");
    headlines.forEach((n) => lines.push(`- [${n.source}] ${n.title}`, `  ${n.link}`));
  }

  const footer = report
    ? `AI 요약: ${esc(report.model)} · ${esc(formatKoreanDateTime(report.generatedAt))} 생성 · 기사 본문/영상 자막이 아닌 <b>제목 및 설명 기반 요약</b>입니다. 정확한 내용은 원문을 확인하세요.`
    : "AI 요약이 포함되지 않은 리포트입니다.";

  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#f1f5f9;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#ffffff;border-radius:8px;overflow:hidden">
<tr><td style="background:${navy};padding:22px 28px;color:#fff"><div style="font-size:20px;font-weight:800">Economy <span style="color:#34d399">Brief</span></div><div style="font-size:13px;color:#cbd5e1;margin-top:4px">${esc(date)} · ${esc(categories.map(categoryLabel).join(", "))}</div></td></tr>
${parts.join("\n")}
<tr><td style="padding:20px 28px 24px;font-size:12px;color:${muted};line-height:1.6;border-top:1px solid #e2e8f0">${footer}<br>수신 설정은 Economy Brief 이메일 설정 페이지에서 변경할 수 있습니다.</td></tr>
</table></td></tr></table></body></html>`;

  lines.push("", report ? "※ 제목 및 설명 기반 요약입니다. 정확한 내용은 원문을 확인하세요." : "※ AI 요약 미포함");
  return { subject, html, text: lines.join("\n") };
}

export async function sendEmail(to: string, content: EmailContent): Promise<string> {
  if (!smtpConfigured()) throw new Error("SMTP 인증 정보(SMTP_USER, SMTP_PASS)가 설정되지 않았습니다.");
  const port = Number(process.env.SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 15_000,
  });
  const info = await transporter.sendMail({
    from: `"Economy Brief" <${process.env.SMTP_USER}>`,
    to,
    subject: content.subject,
    html: content.html,
    text: content.text,
  });
  if (info.rejected?.length) throw new Error(`수신 거부: ${info.rejected.join(", ")}`);
  return info.messageId;
}

export function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 254;
}
