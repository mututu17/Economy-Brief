/**
 * 매일 REPORT_HOUR 시(TIMEZONE 기준)에 예약 발송 API를 호출하는 스케줄러.
 *   npm run scheduler   : 상시 실행 (Next 서버도 실행 중이어야 함)
 *   npm run cron:once   : 즉시 1회 호출 (Windows 작업 스케줄러 / cron 등 외부 스케줄러용)
 * 같은 날짜 중복 발송은 서버(data/send-log.json)에서 차단된다.
 */
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const BASE = process.env.APP_URL || "http://localhost:3000";
const HOUR = Number(process.env.REPORT_HOUR || 8);
const TZ = process.env.TIMEZONE || "Asia/Seoul";
const SECRET = process.env.CRON_SECRET;
const MAX_ATTEMPTS = 3;
const RETRY_MS = 5 * 60_000;

if (!SECRET) {
  console.error("CRON_SECRET이 설정되지 않았습니다. .env.local에 CRON_SECRET을 설정하세요.");
  process.exit(1);
}

function now() {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(fmt.formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}

async function trigger() {
  const ts = new Date().toISOString();
  try {
    const res = await fetch(`${BASE}/api/cron/daily-report`, {
      method: "POST",
      headers: { Authorization: `Bearer ${SECRET}` },
    });
    const body = await res.json().catch(() => ({}));
    console.log(`[${ts}] HTTP ${res.status} ${body.status ?? ""} ${body.message ?? ""}`);
    return body.status ?? "failed";
  } catch (e) {
    console.error(`[${ts}] 서버 연결 실패 (${BASE}) — Next 서버가 실행 중인지 확인하세요: ${e.message}`);
    return "failed";
  }
}

if (process.argv.includes("--once")) {
  const status = await trigger();
  process.exit(status === "failed" ? 1 : 0);
}

const state = { date: "", done: false, attempts: 0, lastTry: 0 };

async function tick() {
  const { date, hour } = now();
  if (state.date !== date) Object.assign(state, { date, done: false, attempts: 0, lastTry: 0 });
  if (state.done || hour !== HOUR || state.attempts >= MAX_ATTEMPTS || Date.now() - state.lastTry < RETRY_MS) return;
  state.attempts++;
  state.lastTry = Date.now();
  const status = await trigger();
  if (status !== "failed") state.done = true;
}

console.log(`Economy Brief 스케줄러 시작 — 매일 ${HOUR}시 (${TZ}) → ${BASE}/api/cron/daily-report`);
await tick();
setInterval(tick, 60_000);
