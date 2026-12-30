# StoreFlow AI — Engineering Rules for Claude

## Project Summary
Multi-tenant commerce operations & AI copilot platform for WooCommerce and Shopify with a modular paid **Dropshipping Add-on** (`StoreAddon`) and an installable Next.js PWA.

## Non-Negotiable Rules
- Work in small PRs: **PR-0 (Cleanup) -> PR-1 (Installable PWA, NO service worker) -> PR-2 (Contracts) -> PR-3 (Prisma) -> PR-4 (Security Core) -> PR-5 (Mobile Shell & Slice)**.
- Do NOT implement later PRs unless explicitly asked.
- Keep `pnpm-lock.yaml` at the repo root authoritative; do not leave duplicate lockfiles in apps.
- Every tenant query must scope by `storeId`.
- Never cache authenticated API responses, cookies, secrets, or logs in any service worker.
- Never log raw secrets, API keys, cookies, or authorization headers (`pino` redaction required).
- Verify webhooks with raw-body HMAC (`timingSafeEqual`), Redis `SET NX`, and `WebhookEvent` idempotency.

## Language
- All error messages in code and API responses are written in English.

## Step Documentation (`project-details/`)
- Every step of work (each PR, or any other task that changes the repo or its setup) gets its own Markdown file in `project-details/`.
- File name: `<NN>-<step-name>.md`, numbered in order (e.g. `01-PR-0-cleanup.md`). One file per step; update that file if the step changes later.
- Write it in Bangla (keep code, paths, and commands in English) with these sections: লক্ষ্য, কী কী করা হয়েছে, ফাইল (created/edited/deleted), Branch ও commit, যাচাইয়ের ফল, বাকি ঝুঁকি, পরের ধাপ.
- Explain every task in detail in simple Bangla under a `সহজ ভাষায়` section: what it is, why it is needed, and a real store example. Do not leave a technical term unexplained.
- A step that is planned but not started may have a file; mark it `অবস্থা: পরিকল্পনা, শুরু হয়নি`.
- Record as done only what actually happened and only checks that were actually run. Never include secrets or `.env` values.
- A step is not finished until its file is written.

## Before Finishing Any PR
1. List exact files created/edited.
2. Report build/typecheck/test results honestly (never claim passing checks you did not run).
3. State any remaining risks or blockers.