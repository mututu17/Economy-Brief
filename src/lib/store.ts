import { promises as fs } from "node:fs";
import path from "node:path";
import { ALL_CATEGORY_IDS, isCategoryId } from "./categories";
import type { SendLogEntry, Settings } from "./types";

/** 서버 측 로컬 JSON 저장소 (data/ 폴더, .gitignore 등록됨) */
const DATA_DIR = path.join(process.cwd(), "data");

export async function readJson<T>(name: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(path.join(DATA_DIR, name), "utf8")) as T;
  } catch {
    return fallback;
  }
}

export async function writeJson(name: string, data: unknown): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const file = path.join(DATA_DIR, name);
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmp, file);
}

const DEFAULT_SETTINGS: Settings = { email: "", categories: [...ALL_CATEGORY_IDS], autoSend: false };

export async function getSettings(): Promise<Settings> {
  const s = await readJson<Partial<Settings>>("settings.json", {});
  const categories = Array.isArray(s.categories) ? s.categories.filter(isCategoryId) : DEFAULT_SETTINGS.categories;
  return {
    email: typeof s.email === "string" ? s.email : "",
    categories: categories.length ? categories : DEFAULT_SETTINGS.categories,
    autoSend: s.autoSend === true,
  };
}

export async function saveSettings(s: Settings): Promise<void> {
  await writeJson("settings.json", s);
}

export interface SendLog {
  lastScheduledDate?: string;
  entries: SendLogEntry[];
}

export async function getSendLog(): Promise<SendLog> {
  return readJson<SendLog>("send-log.json", { entries: [] });
}

export async function appendSendLog(entry: SendLogEntry, scheduledDate?: string): Promise<void> {
  const log = await getSendLog();
  log.entries = [entry, ...log.entries].slice(0, 30);
  if (scheduledDate) log.lastScheduledDate = scheduledDate;
  await writeJson("send-log.json", log);
}
