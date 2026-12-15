# SellPilot AI (v1.0 MVP)

**AI Listing SEO & Review Reply Copilot** untuk penjual **Etsy** dan **Shopee Seller Centre** (arsitektur siap diperluas ke Shopify Admin & Tokopedia Seller).

## Struktur Monorepo

- `packages/shared` (`@sellpilot/shared`): Konstanta batas karakter platform (Etsy 140 char / 13×20 tag, Shopee 100–255 char), katalog harga IDR/USD, sanitasi DOM, dan skema validasi Zod.
- `apps/extension` (`@sellpilot/extension`): Ekstensi Browser Manifest V3 (Chrome & Microsoft Edge) dengan Vite + CRXJS + React + TypeScript strict + Tailwind CSS, `chrome.sidePanel`, stateless Service Worker, dan Content Script *100% user-initiated*.
- `apps/api` (`@sellpilot/api`): Backend Cloudflare Workers (Hono.js + Zod) + Cloudflare D1 SQLite + streaming SSE Gemini 2.5 / 3.1 Flash-Lite + checkout & verified webhook Midtrans (SHA-512) serta Dodo Payments (HMAC-SHA256).
- `apps/web` (`@sellpilot/web`): Companion Web App untuk Cloudflare Pages (Landing Page, Web Copilot & Quota Dashboard `/dashboard`, Free Title & Tag Length Checker `/tools/title-tag-checker`, Privacy Policy sinkron `manifest.json` `/privacy`, dan Terms of Service `/terms`).

## Perintah Utama

```powershell
# 1. Instal seluruh dependensi workspace
npm install

# 2. Jalankan strict TypeScript check di seluruh paket
npm run typecheck

# 3. Jalankan seluruh unit test & integrasi D1/Webhook
npm run test

# 4. Build produksi seluruh paket (shared, api, extension, web)
npm run build

# 5. Kemas paket .zip siap unggah untuk Chrome Web Store & Microsoft Edge Add-ons
npm run package:stores --workspace=@sellpilot/extension
```

## Menjalankan Mode Pengembangan Lokal

1. Terapkan migrasi database Cloudflare D1 lokal:
   ```powershell
   npm run db:migrate:local --workspace=@sellpilot/api
   ```
2. Jalankan server API Cloudflare Workers lokal (`http://127.0.0.1:8787`):
   ```powershell
   npm run dev --workspace=@sellpilot/api
   ```
3. Jalankan Companion Web App (`http://localhost:5173`):
   ```powershell
   npm run dev --workspace=@sellpilot/web
   ```
4. Muat ekstensi ke Chrome / Edge:
   - Buka `chrome://extensions` atau `edge://extensions`
   - Aktifkan **Developer mode** → klik **Load unpacked** → pilih folder `apps/extension/dist`.

Lihat panduan konfigurasi akun cloud & payment sandbox Minggu 1 di `docs/MINGGU1_SETUP_CHECKLIST.md`.
