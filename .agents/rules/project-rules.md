---
name: sellpilot-core-rules
description: Strict architectural, security, UI craft, and Chrome/Edge Web Store compliance rules for SellPilot AI
---

# Project Rules — SellPilot AI (Google Antigravity Pro)

Ikuti seluruh aturan di bawah ini secara ketat pada setiap perencanaan, penulisan kode, refactoring, dan pengujian.

## 1. Workflow & Review Discipline
- Selalu baca `docs/PRD.md` sebelum merancang fitur atau mengubah skema.
- Gunakan pendekatan **Review-Driven**: buat Implementation Plan & Task List sebelum mengedit atau membuat file besar.
- Pertahankan struktur monorepo yang bersih:
  - `apps/extension` (Chrome & Edge Manifest V3)
  - `apps/api` (Cloudflare Workers + Hono + D1)
  - `apps/web` (Cloudflare Pages)
  - `packages/shared` (Shared Zod schemas & TypeScript types)
- Jangan menambahkan fitur *Out of Scope* (bot *auto-click/auto-submit*, *mass scraping*, atau kode mobile).

## 2. Chrome & Edge Manifest V3 Compliance (Wajib Lolos Review)
- WAJIB menggunakan `"manifest_version": 3` dan `chrome.sidePanel` API.
- **Least Privilege Permissions:** Hanya izinkan `["activeTab", "sidePanel", "storage"]`. DILARANG KERAS menambahkan `<all_urls>`, `tabs` yang tidak perlu, `cookies`, atau `webRequest`.
- `host_permissions` hanya boleh mencantumkan domain marketplace target secara eksplisit (`*://*.etsy.com/*`, `*://seller.shopee.co.id/*`, `*://seller.tokopedia.com/*`, `*://admin.shopify.com/*`).
- **Zero Remote Code:** DILARANG memuat skrip JavaScript eksternal/CDN, `eval()`, `new Function()`, atau inline script yang melanggar CSP Manifest V3. Semua dependensi harus terbundel lokal oleh Vite.
- **Stateless Service Worker:** Dilarang menyimpan state penting pada variabel memori *background service worker*. Selalu simpan state ke `chrome.storage.local`.
- **User-Initiated DOM Access:** *Content script* hanya boleh membaca DOM halaman ketika dipicu aksi pengguna dari Side Panel; dilarang melakukan pemindaian atau pengiriman data otomatis di latar belakang.

## 3. Backend, Database & Security (`apps/api`)
- Gunakan **Hono.js** dengan validasi input ketat menggunakan **Zod** (impor skema dari `packages/shared`).
- **Secrets Hygiene:** DILARANG KERAS menaruh `GEMINI_API_KEY`, `MIDTRANS_SERVER_KEY`, `DODO_API_KEY`, atau secret apa pun di `apps/extension` atau `apps/web`. Seluruh kredensial hanya boleh dibaca dari `c.env` Cloudflare Workers Secrets.
- **Cloudflare D1 Best Practices:**
  - Selalu gunakan *prepared statements* (`.bind(...)`) untuk mencegah SQL injection.
  - Gunakan `env.DB.batch([...])` untuk operasi tulis multi-query yang harus atomik (misal: menaikkan `used_this_cycle` sekaligus mencatat `usage_logs`).
- **Quota & Abuse Guard:** Setiap endpoint AI (`/api/v1/optimize`, `/api/v1/reply`) wajib memeriksa sisa kuota di D1 **sebelum** memanggil Gemini API, membatasi panjang karakter input agar biaya token tidak membengkak, dan menerapkan *rate limiting* dasar.
- **Webhook Verification:** Endpoint `/api/v1/webhook/midtrans` dan `/api/v1/webhook/dodo` wajib memverifikasi *cryptographic signature* dan menolak request tidak valid dengan status `401` atau `403`. Pastikan proses pembaruan status Pro bersifat *idempotent*.

## 4. AI Engineering & Cost Discipline
- Model default untuk pengguna anonim/gratis dan tugas standar adalah `gemini-3.5-flash-lite` (dengan fallback otomatis & cooldown ke `gemini-3.1-flash-lite` bila terjadi `503`/`404`).
- Model `gemini-3.1-flash-lite` digunakan langsung sebagai model utama untuk pengguna berstatus `pro_idr`, `pro_usd`, atau `shop_usd`.
- Gunakan *streaming response* (SSE) agar *Time to First Token* di Side Panel < 3 detik pada Gemini API Tier 1 produksi.
- Sanitasi teks yang diekstrak dari DOM marketplace (hapus HTML berlebih dan karakter kontrol), pisahkan instruksi sistem dari data pengguna (`<untrusted_marketplace_input>`), dan terapkan aturan *Strict Factual Grounding* (anti-hallucination).

## 5. UI/UX Craft (Anti-Slop Standard)
- Side Panel (lebar 320px–420px) harus terasa seperti alat kerja profesional yang ringkas, cepat, dan bersih—bukan halaman marketing yang penuh hiasan.
- Hindari gradien ungu/neon generik, animasi berlebihan, dan teks basa-basi AI.
- Prioritaskan kejelasan fungsional:
  - Indikator sisa kuota yang jujur dan terlihat jelas.
  - Tombol **Copy 1-Klik** dengan umpan balik singkat (*"Copied"*).
  - Penghitung karakter *real-time* pada setiap opsi judul SEO (misal `132 / 140 chars` untuk Etsy).
  - Penanganan *loading state* (skeleton/streaming), *empty state* (saat tab bukan halaman produk/ulasan), dan *error state* yang ramah serta actionable.
- Copywriting Paywall harus jujur: tekankan "Batal 1-klik kapan saja, tanpa perpanjangan diam-diam".

## 6. Verification Before Done
- Jalankan `typecheck` (TypeScript strict tanpa `any` sembarangan) dan build produksi untuk `extension`, `api`, serta `web` tanpa error.
- Gunakan Browser Subagent (`/browser`) untuk memverifikasi *load unpacked extension*, rendering Side Panel pada lebar 360px, dan memastikan 0 *console error*.
