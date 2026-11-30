export type Platform = "naver" | "google" | "youtube";
export type CategoryId = "domestic" | "global" | "stock" | "realestate" | "rate" | "fx";

export interface NewsItem {
  id: string;
  platform: Platform;
  category: CategoryId;
  title: string;
  source: string;
  publishedAt: string | null;
  link: string;
  description: string;
  thumbnail?: string;
  /** 같은 이슈를 다룬 다른 매체 (중복 제거 과정에서 병합됨) */
  relatedSources?: string[];
  score?: number;
  /** 예제 데이터 여부. true 이면 실제 뉴스가 아님 */
  isSample?: boolean;
}

export interface PlatformStatus {
  platform: Platform;
  label: string;
  configured: boolean;
  ok: boolean;
  count: number;
  error?: string;
  warning?: string;
}

export interface NewsResult {
  items: NewsItem[];
  platforms: PlatformStatus[];
  fetchedAt: string;
  fromCache: boolean;
  isSample: boolean;
  notice?: string;
}

export interface ArticleRef {
  id: string;
  title: string;
  source: string;
  platform: Platform;
  link: string;
  publishedAt: string | null;
}

export interface ReportArticle extends ArticleRef {
  summary: string;
}

export interface ReportIssue {
  title: string;
  description: string;
  related: ArticleRef[];
}

export interface CommonTopic {
  topic: string;
  sources: string[];
  related: ArticleRef[];
}

export interface AiReport {
  key: string;
  scopeKey: string;
  scopeLabel: string;
  model: string;
  generatedAt: string;
  /** 본문/자막 없이 제목·설명만으로 생성된 요약 */
  basis: "title_description";
  inputCount: number;
  articles: ReportArticle[];
  skipped: ArticleRef[];
  issues: ReportIssue[];
  keywords: string[];
  commonTopics: CommonTopic[];
}

export interface Settings {
  email: string;
  categories: CategoryId[];
  autoSend: boolean;
}

export interface SendLogEntry {
  at: string;
  date: string;
  type: "manual" | "scheduled";
  ok: boolean;
  to: string;
  message: string;
  usedAi: boolean;
}
