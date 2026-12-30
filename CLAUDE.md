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

## Before Finishing Any PR
1. List exact files created/edited.
2. Report build/typecheck/test results honestly (never claim passing checks you did not run).
3. State any remaining risks or blockers.