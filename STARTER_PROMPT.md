# Starter Prompt — Google Antigravity Pro (Mode: Review-Driven)

Salin prompt di bawah ini ke sesi pertama Google Antigravity Pro setelah menyimpan `docs/PRD.md` dan `.agents/rules/project-rules.md`.

---

```text
Baca file docs/PRD.md dan ikuti seluruh aturan ketat pada .agents/rules/project-rules.md.

Buat Implementation Plan lengkap dan Task List terstruktur untuk monorepo SellPilot AI v1.0 yang terdiri dari:
1. packages/shared: Zod schemas, TypeScript types, dan konstanta batas karakter platform (Etsy & Shopee).
2. apps/extension: Chrome/Edge Manifest V3 (Vite + CRXJS + React + TypeScript strict + Tailwind CSS) dengan Side Panel UI (tab SEO Optimizer & Review Reply), Content Script user-initiated khusus Etsy & Shopee Seller Centre, serta pelacakan kuota 5 aksi anonim / 20 aksi login.
3. apps/api: Cloudflare Workers (Hono.js + Zod) + migrasi SQL Cloudflare D1 (users, entitlements, anonymous_usage, usage_logs, brand_profiles) + integrasi streaming Gemini 2.5 Flash-Lite / 3.1 Flash-Lite + endpoint checkout & verified webhook untuk Midtrans (IDR) dan Dodo Payments (USD).
4. apps/web: Landing page Cloudflare Pages + Privacy Policy yang sinkron 100% dengan manifest.json + Terms of Service + Free Title & Tag Length Checker.

Jangan menulis kode produksi terlebih dahulu sebelum saya meninjau dan menyetujui Implementation Plan ini.
```
