import { existsSync } from "node:fs";

/** .env.local 로드 (Node 20.12+ 내장 기능) */
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export const has = (...keys: string[]) => keys.every((k) => Boolean(process.env[k]));
export const tag = (real: boolean) => (real ? "[실제 테스트]" : "[모의 테스트]");
export function check(name: string, cond: boolean, detail = ""): boolean {
  console.log(`${cond ? "  ✔" : "  ✘"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!cond) process.exitCode = 1;
  return cond;
}
