# Economy Brief

네이버 뉴스 · Google News · YouTube의 경제 뉴스를 자동으로 수집하고, **Gemini AI(`gemini-3.5-flash-lite`)** 로 핵심 내용을 한국어로 요약해 대시보드와 이메일 리포트로 제공하는 **개인용 로컬 MVP**입니다.

- 카테고리: 국내 경제 · 해외 경제 · 주식 · 부동산 · 금리 · 환율
- 제목·URL 기반 중복 제거, 최신성·카테고리 관련성·다수 매체 보도 여부로 1차 선별 (LLM 미사용)
- Gemini 호출은 **버튼 클릭 또는 예약 발송 시에만, 1회 호출로** 선정·요약·이슈·키워드·공통 이슈를 모두 처리
- Gmail SMTP(앱 비밀번호)로 리포트 발송, 매일 오전 8시(KST) 예약 발송 스크립트 제공

## 요구 사항

- Node.js **20.12 이상** (22 권장)
- (선택) Gemini API 키, 네이버 검색 API 키, YouTube Data API 키, Gmail 앱 비밀번호

> API 키가 하나도 없어도 실행됩니다. Google News RSS는 키 없이 동작하며, 키가 없는 기능만 비활성화됩니다.

## 시작하기

```bash
npm install
cp .env.example .env.local   # Windows PowerShell: Copy-Item .env.example .env.local
# .env.local 에 키 입력 (아래 '환경변수' 참고)
npm run dev
```

브라우저에서 http://localhost:3000 접속 → 대시보드, http://localhost:3000/settings → 이메일 수신 설정

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` / `npm start` | 프로덕션 빌드 / 실행 |
| `npm run typecheck` | TypeScript 타입 검사 |
| `npm run test:news` | 뉴스 수집 테스트 (중복 제거 모의 테스트 + 실제 수집) |
| `npm run test:ai` | Gemini 모의 테스트 (API 호출 없음). `-- --real` 추가 시 실제 1회 호출 |
| `npm run test:email` | 이메일 모의 테스트 (실제 발송 없음). `-- --real --to=주소` 추가 시 실제 발송 |
| `npm run scheduler` | 매일 `REPORT_HOUR`시 예약 발송 (상시 실행) |
| `npm run cron:once` | 예약 발송 API 즉시 1회 호출 (외부 스케줄러용) |

## 환경변수 (`.env.local`)

| 변수 | 용도 |
| --- | --- |
| `GEMINI_API_KEY` | Gemini API 키 (서버에서만 사용) |
| `GEMINI_MODEL` | 사용할 모델. 기본 `gemini-3.5-flash-lite` (임의 변경 금지) |
| `GEMINI_DAILY_REQUEST_LIMIT` | 일일 Gemini 호출 한도 (기본 10회) |
| `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET` | 네이버 검색 API |
| `YOUTUBE_API_KEY` | YouTube Data API v3 |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Gmail SMTP (`smtp.gmail.com`, `465`, Gmail 주소, 앱 비밀번호) |
| `REPORT_HOUR`, `TIMEZONE` | 예약 발송 시각 (기본 8시, `Asia/Seoul`) |
| `CRON_SECRET` | 예약 발송 API 인증 토큰 (임의의 긴 문자열) |
| `APP_URL` (선택) | 스케줄러가 호출할 서버 주소 (기본 `http://localhost:3000`) |

모든 키는 서버 측에서만 읽으며 클라이언트로 전달되지 않습니다. `.env.local`과 `data/`(이메일 주소·발송 기록·AI 캐시)는 `.gitignore`에 등록되어 있습니다.

## 무료 API 키 발급 방법

### Gemini API (Google AI Studio)
1. https://aistudio.google.com/apikey 접속 → **Create API key**
2. `GEMINI_API_KEY`에 입력, `GEMINI_MODEL=gemini-3.5-flash-lite` 유지

> **주의:** 무료 할당량(분당/일일 요청 수, 토큰 수)과 `gemini-3.5-flash-lite` 모델 지원 여부는 **실제 Google AI Studio 프로젝트 설정·지역·결제 등록 여부에 따라 달라질 수 있습니다.** 프로젝트에 결제 계정을 연결하면 무료 범위를 넘는 사용에 요금이 부과될 수 있으니 AI Studio에서 사용량을 확인하세요. 이 앱은 할당량이 소진되어도 다른 모델·유료 API로 자동 전환하지 않습니다.

### 네이버 검색 API
1. https://developers.naver.com/apps → **애플리케이션 등록**
2. 사용 API: **검색** 선택, 환경: WEB 설정 (`http://localhost:3000`)
3. 발급된 Client ID / Client Secret을 `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET`에 입력 (일 25,000회 무료)

### YouTube Data API v3
1. https://console.cloud.google.com → 프로젝트 생성
2. **API 및 서비스 → 라이브러리 → YouTube Data API v3 → 사용**
3. **사용자 인증 정보 → API 키 만들기** → `YOUTUBE_API_KEY`에 입력
4. 기본 할당량은 일 10,000 유닛, 검색 1회 = 100 유닛. 이 앱은 새로고침당 1회만 검색하고 10분간 캐시합니다.

### Gmail SMTP (앱 비밀번호)
1. Google 계정 → **보안 → 2단계 인증** 활성화 (필수)
2. https://myaccount.google.com/apppasswords 에서 앱 비밀번호 생성 (16자리)
3. `SMTP_USER=본인Gmail주소`, `SMTP_PASS=앱비밀번호(공백 없이)` 입력
4. SMTP 정보가 없으면 이메일 **미리보기만** 제공됩니다.

## Gemini 사용량 절약 설계

- 페이지 접속·새로고침·카테고리 변경 시 **Gemini를 호출하지 않음** (저장된 리포트만 조회)
- 'AI 리포트 생성' 버튼 또는 예약 발송 시에만 호출, 기사별 개별 호출 없이 **1회 호출**
- 입력 최대 10개 기사, 기사별 설명 최대 500자, 최대 출력 토큰 2,048
- 동일 뉴스 목록은 **60분간 캐시** 재사용 (`data/report-cache.json`)
- 이메일 미리보기·수동 발송은 이미 생성된 오늘자 리포트만 사용 (Gemini 재호출 없음)
- 연속 클릭·동시 요청 차단, 일일 호출 한도(`GEMINI_DAILY_REQUEST_LIMIT`, 기본 10회)
- 429(사용량 초과) 발생 시 재시도하지 않고 안내 메시지 표시
- 응답은 JSON 스키마로 받아 검증하며, 실패 시 AI 결과를 표시하지 않음

## AI 요약의 한계

- 기사 본문과 영상 자막은 수집하지 않습니다. **모든 요약은 제목 및 제공된 설명 기반**이며 화면과 이메일에 그 사실을 표시합니다.
- Google News RSS는 설명이 거의 없어 제목 수준의 1문장 요약만 생성되며, 정보가 부족한 기사는 요약을 생략합니다.
- 뉴스/영상 설명 안의 지시문은 무시하도록 프롬프트에서 데이터 영역을 분리했습니다.

## 예약 발송 (매일 오전 8시)

**자동 발송에는 계속 실행 중인 서버와 스케줄러(또는 외부 스케줄러)가 필요합니다.** PC가 꺼져 있거나 서버가 실행 중이 아니면 발송되지 않습니다.

1. `.env.local`에 `CRON_SECRET`, SMTP 정보 설정
2. `/settings`에서 이메일·관심 카테고리 입력, **매일 자동 발송** 체크 후 저장
3. 서버와 스케줄러를 함께 실행
   ```bash
   npm run build && npm start      # 터미널 1
   npm run scheduler               # 터미널 2 (매일 REPORT_HOUR시에 실행)
   ```
   또는 Windows 작업 스케줄러 / macOS·Linux cron에서 매일 08:00에 `npm run cron:once` 실행

- 예약 발송 API: `POST /api/cron/daily-report` (헤더 `Authorization: Bearer <CRON_SECRET>` 필수, 시간당 6회 제한)
- 같은 날짜에는 1회만 발송 (`data/send-log.json`), 실패 시 스케줄러가 5분 간격 최대 3회 재시도
- 관심 카테고리 뉴스를 새로 수집하고, 60분 내 캐시된 리포트가 없을 때만 Gemini를 호출
- Gemini 실패 시에도 "AI 분석 미포함"을 명시한 뉴스 목록 메일을 발송

## 보안

- 설정 저장·리포트 생성·이메일 미리보기/발송 API는 같은 출처(대시보드) 요청만 허용
- 이메일 발송: 수신자는 저장된 주소로 고정, 10분에 3회 제한
- 예약 실행: `CRON_SECRET` Bearer 인증 + 요청 횟수 제한
- 로컬 개인용 MVP 기준이므로 외부에 공개 배포할 경우 별도 인증을 추가하세요.

## 프로젝트 구조

```
src/
  app/
    page.tsx                 대시보드 (이슈 · 카테고리 뉴스 · AI 리포트)
    settings/page.tsx        이메일 수신 설정 · 미리보기 · 발송
    api/news                 뉴스 수집 (10분 캐시, 새로고침 20초 제한)
    api/report               AI 리포트 조회(GET) / 생성(POST)
    api/email/preview|send   이메일 미리보기 / 수동 발송
    api/cron/daily-report    예약 발송
    api/settings, api/status 설정 / 연결 상태
  lib/
    sources/                 naver.ts · googleNews.ts · youtube.ts (출처별 수집 모듈)
    news.ts                  병렬 수집 · 중복 제거 · 선별
    gemini.ts                프롬프트 · 1회 호출 · 캐시 · 사용량 제한
    email.ts                 메일 본문 생성 · Nodemailer 발송
    reportService.ts         수동/예약 발송 흐름
    store.ts                 로컬 JSON 저장 (data/)
    sample.ts                예제 데이터 (실제 뉴스 아님, [예제] 표기)
scripts/                     test-news · test-ai · test-email · scheduler
```

## 예제 데이터

모든 플랫폼 수집에 실패한 경우에만 '예제 데이터로 화면 확인하기'를 선택할 수 있습니다. 예제 데이터는 제목에 `[예제]`, 링크는 `example.com`, 게시일 없음으로 표시되고 상단에 경고 배너가 나타나며 AI 분석 대상에서 제외됩니다.

## 팀 소개

| <img src="https://github.com/octocat.png" width="100"> |
| :---: |
| [팀원](https://github.com/octocat) |
| 역할 |
