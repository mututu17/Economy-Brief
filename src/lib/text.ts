import { createHash } from "node:crypto";

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  middot: "·",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

export function stripHtml(s: string | undefined | null): string {
  if (!s) return "";
  return decodeEntities(s.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

export function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
}

export function hashId(s: string, len = 12): string {
  return createHash("sha1").update(s).digest("hex").slice(0, len);
}

export function normalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    for (const k of [...u.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid|ref|from)/i.test(k)) u.searchParams.delete(k);
    }
    u.hash = "";
    return (u.host.replace(/^www\./, "") + u.pathname.replace(/\/$/, "") + u.search).toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

export function normalizeTitle(title: string): string {
  return title
    .replace(/\[[^\]]*\]|【[^】]*】|\([^)]*\)/g, "")
    .replace(/[^\p{L}\p{N}]/gu, "")
    .toLowerCase();
}

export function bigrams(s: string): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2));
  return out;
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

const KNOWN_SOURCES: Record<string, string> = {
  "yna.co.kr": "연합뉴스",
  "yonhapnewstv.co.kr": "연합뉴스TV",
  "hankyung.com": "한국경제",
  "mk.co.kr": "매일경제",
  "sedaily.com": "서울경제",
  "edaily.co.kr": "이데일리",
  "mt.co.kr": "머니투데이",
  "fnnews.com": "파이낸셜뉴스",
  "asiae.co.kr": "아시아경제",
  "heraldcorp.com": "헤럴드경제",
  "chosun.com": "조선일보",
  "joongang.co.kr": "중앙일보",
  "donga.com": "동아일보",
  "hani.co.kr": "한겨레",
  "khan.co.kr": "경향신문",
  "hankookilbo.com": "한국일보",
  "kmib.co.kr": "국민일보",
  "seoul.co.kr": "서울신문",
  "news1.kr": "뉴스1",
  "newsis.com": "뉴시스",
  "kbs.co.kr": "KBS",
  "imbc.com": "MBC",
  "sbs.co.kr": "SBS",
  "ytn.co.kr": "YTN",
  "jtbc.co.kr": "JTBC",
  "biz.chosun.com": "조선비즈",
  "bizwatch.co.kr": "비즈니스워치",
  "etnews.com": "전자신문",
  "zdnet.co.kr": "지디넷코리아",
  "newspim.com": "뉴스핌",
  "dt.co.kr": "디지털타임스",
  "ajunews.com": "아주경제",
  "inews24.com": "아이뉴스24",
  "ebn.co.kr": "EBN",
  "nocutnews.co.kr": "노컷뉴스",
};

export function sourceFromUrl(url: string): string {
  try {
    const host = new URL(url).host.replace(/^(www|m|news|n)\./, "");
    for (const [domain, name] of Object.entries(KNOWN_SOURCES)) {
      if (host === domain || host.endsWith("." + domain)) return name;
    }
    return host;
  } catch {
    return "알 수 없음";
  }
}

export function toIso(dateLike: string | undefined | null): string | null {
  if (!dateLike) return null;
  const t = new Date(dateLike).getTime();
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

export function timezone(): string {
  return process.env.TIMEZONE || "Asia/Seoul";
}

/** 설정된 타임존 기준 YYYY-MM-DD */
export function localDate(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone(),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function formatKoreanDateTime(iso: string | null): string {
  if (!iso) return "게시일 미상";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: timezone(),
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
