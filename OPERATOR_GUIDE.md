# IMEN491W Operator Guide — Marketing Dashboard
**Scope:** GitHub Pages frontend, separate Naver Ads FastAPI and AI Agent API. Check actual environment and endpoint availability before any external operation.

## 1. Setup and security
1. Clone this repository; copy `.env.example` to `.env`. Never commit real credentials.
2. Register Naver Ads API / Commerce API and optional LLM keys in the server's env vars, not browser JavaScript.
3. Use `docker compose up --build` for the sample Ads API + static frontend. Visit http://localhost:8080/ for the frontend and http://localhost:8000/api/health for the Ads API.
4. The published dashboard uses Render service URLs. Running local Docker does **not** automatically redirect those hardcoded endpoints; see `index.html` for them. For full local integration, configure/repoint the API URL and deploy the separate agent API.
5. For the sample SQL schema: `psql -f schema.sql` then `psql -f seed.sql` against your own PostgreSQL DB. The existing live backend does **not** automatically use this schema; these are reproducibility reference files.

## 2. Daily routine (marketer/merchandiser)
1. Check dashboard > 광고 분석 connection timestamp and 30-day exposure, clicks, and conversions.
2. Verify that paid ad conversions differ from net accepted orders (exclude cancellations/returns).
3. Dashboard > 상품 분석: compare actual selling price with verified cost, packing, fees, shipping and ad spend; do not treat competitor retail price as supplier COGS.
4. Dashboard > 상품 및 SNS 콘텐츠 자동화: input verified product facts; generate drafts and check every claim against actual origin/weight/stock.
5. Approval queue: review proposed changes. **Do not equate a button click or draft with confirmed API execution.** Save server-side response ID, reviewer, time, success/failure, and screenshot when actual execution is available.
6. Dashboard > 최종보고서 점검: record weekly KPIs, 2–4-day before/after iterations, sourcing evidence and sprint plan. Export JSON backup and Markdown report draft; these are **manual local records**, not server data.
7. Ad stop-loss: if a keyword reaches the specified high-click/zero-conversion threshold, review its attribution, traffic and spend, then pause only if an authorized platform interface confirms the change. Current report UI provides a recommendation threshold, **not automatic ad suspension**.

## 3. Evidence and screenshots
Capture the following after logging into your own authorized services:
- `docs/screenshots/01-dashboard.png` — live dashboard, date and status.
- `docs/screenshots/02-ads.png` — Ads exposure/clicks/conversions and reporting window.
- `docs/screenshots/03-products.png` — approved SKU, price and actual COGS evidence.
- `docs/screenshots/04-report.png` — completed scorecard and 4-week improvements.
- `docs/screenshots/05-approval.png` — anonymized approval and successful API response (only if verified).
**Screenshots are not included yet. Do not invent or reuse unrelated images.**

## 4. Troubleshooting/restart
- Ads API: check Render logs and `GET /api/health`; verify Naver credential names and IP allowlist (403).
- AI API: check `GET /health`, provider env names, quota / authentication (401 / 429 / 503). Avoid repeated batches after a quota failure.
- Docker: `docker compose logs --tail=100 ads-api`, `docker compose restart ads-api`; if build changed `docker compose up -d --build`.
- GitHub Pages: confirm `main` branch and GitHub Pages deployment, then hard refresh; committed code is not necessarily deployed.
- Save evidence/JSON backups offline; localStorage is specific to one browser and can be cleared.
- For order issues or supplier delays, fulfill/cancel via the authorized commerce platform, not via a fabricated dashboard action.

## 5. Known implementation limitations
Coupang Wing connector, real net orders, real order fulfillment, external write API and persistent server-side audit trail are **not confirmed** by the inspected main branch. The report entry fields cannot create these integrations. Use verified source screenshots and official reports instead.

## 6. Final report evidence and API workflow (updated 2026-12-13)
- Render production backend: `guamegi-ai-sales-agent-api`, deployed from `feature/smartstore-products-agent-integration`. This differs from GitHub Pages `main`.
- The final-report **visual scorecard** includes user-supplied figures: 6/100 net orders, KRW 172,200 revenue, and 5% margin (KRW 8,610 **estimated** net profit). These are not yet verified against a payment/return ledger.
- In **최종보고서 점검** > **실행·증빙 데이터 센터**, enter the seller approval token **in the password control** (it is never persisted to the browser); choose a rubric component; input date, metrics and evidence source; click **서버에 증빙 저장**. A successful API write stores a versioned unverified event in PostgreSQL.
- Endpoints: `GET /agent/report/health` (anonymous metadata), `GET /agent/report/summary`, `GET /agent/report/events`, `POST /agent/report/events` (seller-token protected). Each event is immutable and stores kind, key, original payload, source, evidence URL, timestamp and `verified=false`.
- `GET /agent/report/ads-30d` retrieves live Naver **30-day** adgroup aggregates via Search Ad service. `POST /agent/report/guardrails/evaluate` evaluates click threshold / zero conversion and records a recommendation; **never pauses campaigns**. `GET /agent/report/economics` computes pre-ad contribution margin, break-even ROAS and expected break-even CPC from provided complete costs.
- For Week 1–4 and funnel iterations, input historical facts from the existing weekly reports. Never invent before/after experimental observations. 7-day Sprint daily actuals should be updated against verified order exports.
- GitHub `main` is a static frontend and `feature/smartstore-products-agent-integration` serves the currently deployed agent API. The real external writes for Naver product listings and Instagram require separate approved API credentials, an accessible media URL and an explicit approval action. The generic `/agent/approvals` demonstration only records authorization and **does not** perform external writes.
- Local Docker example includes PostgreSQL, ads-api, agent-api, nginx; `docker compose up --build -d`. URLs: ads API `http://localhost:8000/api/health`; agent API `http://localhost:8001/health`; local frontend `http://localhost:8080/`. **Static frontend currently hardcodes the cloud Render agent URL**, so local full-stack demo requires replacing that URL in the frontend to `http://localhost:8001` or a development configuration. Container startup alone does not prove all real API integrations work.
- For report playback, keep actual screenshots and an authorized, sanitized successful API execution receipt. The screenshot cannot substitute for an unlisted 3–5 minute real walkthrough.
