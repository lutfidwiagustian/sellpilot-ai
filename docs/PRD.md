# Product Requirements Document (PRD) — SellPilot AI (v1.0 MVP)

- **Produk:** SellPilot AI — AI Listing SEO & Review Reply Copilot
- **Tipe:** Browser Extension (Manifest V3 untuk Chrome & Microsoft Edge) + Companion Web App
- **Model Bisnis:** Build-First Freemium Micro-SaaS (Zero DP di muka; dual-currency IDR & USD)
- **Target Platform v1.0:** Etsy Seller Dashboard & Shopee Seller Centre (ekstensi arsitektur siap untuk Shopify Admin & Tokopedia Seller)
- **Status Dokumen:** Siap Eksekusi (Google Antigravity Pro — Review-Driven Development)

---

## 1. Ringkasan Eksekutif & Tujuan Bisnis

SellPilot AI membantu penjual *e-commerce* solo dan UMKM mengoptimalkan judul SEO, kata kunci/tag, deskripsi produk, serta menyusun draf balasan ulasan pembeli dalam satu klik langsung melalui **Browser Side Panel**.

### Metrik Target 90 Hari Pertama
- **Akuisisi Organik:** 1.000 instalasi aktif (Chrome Web Store + Microsoft Edge Add-ons) dengan anggaran iklan Rp0.
- **Konversi *Free-to-Paid*:** 3%–5% dari pengguna aktif bulanan.
- **Aktivasi (*Aha! Moment*):** Pengguna merasakan hasil AI pertama dalam waktu **< 60 detik** setelah instalasi tanpa hambatan login (*frictionless trial*).

---

## 2. Target Pengguna (User Personas)

### Persona A — Global Solo Seller (Pasar USD)
- **Profil:** Penjual solo di Etsy atau Shopify (AS, Inggris, Eropa, Australia) kategori *handmade*, *print-on-demand* (POD), atau produk digital.
- **Masalah Utama:** Alat riset/SEO mapan terlalu mahal ($30–$99/bulan), kuota kredit AI cepat habis, atau terjebak perpanjangan tahunan diam-diam.
- **Harapan:** Copilot ringan langsung di halaman listing, harga transparan ($12/bulan), dan tombol batal 1-klik.

### Persona B — UMKM Marketplace Indonesia (Pasar IDR)
- **Profil:** Pemilik toko atau admin tunggal di Shopee & Tokopedia/TikTok Shop dengan puluhan hingga ratusan SKU.
- **Masalah Utama:** Kewalahan menulis judul ramah pencarian organik (terutama pasca kenaikan komisi marketplace) dan membalas ulasan/komplain bintang 1–2 secara cepat tanpa merusak reputasi toko.
- **Harapan:** Alat lokal berbahasa Indonesia natural, langsung pakai di Shopee Seller Centre, bayar praktis via QRIS/VA (Rp79.000/bulan).

---

## 3. Ruang Lingkup Fitur MVP v1.0

| ID | Fitur | Deskripsi Fungsional & Aturan Perilaku | Prioritas |
| :--- | :--- | :--- | :--- |
| **F-01** | **Context-Aware DOM Reader** | Saat user menekan ikon ekstensi (membuka `chrome.sidePanel`), *Content Script* membaca konteks teks judul, deskripsi, tag, atau ulasan pembeli pada tab aktif. **Wajib *user-initiated*** (dilarang memindai tab di latar belakang). | **P0 (Wajib)** |
| **F-02** | **1-Click Listing SEO Optimizer** | Mengirim konteks halaman ke Backend API untuk menghasilkan: (1) **3 opsi Judul SEO** sesuai batas karakter platform (Etsy maks 140 karakter; Shopee 100–255 karakter), (2) **13 *long-tail tags*/kata kunci**, (3) **Deskripsi terstruktur + *bullet points***, masing-masing dilengkapi tombol **Copy 1-Klik**. | **P0 (Wajib)** |
| **F-03** | **Smart Review & Chat Reply** | Membaca teks ulasan pembeli (bintang 1–5) dan menghasilkan **3 variasi balasan** sesuai nada (*Friendly*, *Professional*, *Empathetic De-escalation* untuk komplain bintang 1–2) dengan deteksi bahasa otomatis (EN/ID/ES/DE/FR/PT). | **P0 (Wajib)** |
| **F-04** | **Frictionless Trial + Freemium Meter** | Pengguna baru langsung memperoleh **5 aksi gratis tanpa login** (berbasis `device_id` lokal + validasi server). Login Google atau Email OTP membuka **15 aksi tambahan** (total **20 aksi gratis/bulan**). Indikator sisa kuota tampil jelas di header Side Panel. | **P0 (Wajib)** |
| **F-05** | **Dual-Currency Paywall & Billing** | Saat kuota habis atau user memilih mode Pro, muncul paywall transparan (1-klik batal kapan saja, tanpa jebakan *auto-renew*): **Midtrans** (Rp79.000/bln — QRIS/VA/GoPay) untuk Indonesia, atau **Dodo Payments MoR** ($12/bln Pro · $24/bln Shop) untuk global. Status akun aktif otomatis via *verified webhook*. | **P0 (Wajib)** |
| **F-06** | **Brand Voice Memory (Pro)** | Pengguna Pro dapat menyimpan nama toko, kebijakan retur, dan gaya bahasa khas toko di Cloudflare D1 agar seluruh output AI konsisten dengan identitas brand. | **P1 (Pasca-Rilis)** |

### Batasan Ketat (*Out of Scope* v1.0)
- **Dilarang** membuat bot *auto-click*, *auto-fill submit*, atau otomasi tanpa persetujuan manual (berisiko melanggar ToS marketplace dan memicu penangguhan akun toko pengguna).
- **Dilarang** melakukan *mass scraping* jutaan produk kompetitor.
- **Dilarang** membangun aplikasi mobile (Android/iOS) sebelum versi Ekstensi + Web mencapai validasi pasar.

---

## 4. Arsitektur Teknis & Spesifikasi Sistem

### 4.1 Struktur Monorepo
```text
sellpilot-ai/
├── .agents/
│   └── rules/
│       └── project-rules.md       # Aturan ketat arsitektur & keamanan Antigravity
├── docs/
│   └── PRD.md                     # Dokumen ini
├── apps/
│   ├── extension/                 # Chrome & Edge Extension (Manifest V3, Vite + CRXJS, React, TS, Tailwind)
│   ├── api/                       # Cloudflare Workers (Hono.js, Zod, D1, Gemini API, Payment Webhooks)
│   └── web/                       # Cloudflare Pages (Landing Page, Privacy Policy, Terms, Free Mini-Tool)
└── packages/
    └── shared/                    # Shared TypeScript types, Zod schemas, platform character limits
```

### 4.2 Extension Stack (`apps/extension`)
- **Manifest:** `manifest_version: 3` dengan `chrome.sidePanel` API.
- **UI Framework:** React + TypeScript (*strict*) + Tailwind CSS (terisolasi agar tidak bentrok dengan CSS marketplace).
- **State Persistence:** Seluruh state sesi disimpan di `chrome.storage.local` (dilarang mengandalkan memori global Service Worker yang bersifat *ephemeral*).
- **Izin Minimal (*Least Privilege*):**
  - `permissions`: `["activeTab", "sidePanel", "storage"]`
  - `host_permissions`: HANYA domain spesifik target (`*://*.etsy.com/*`, `*://seller.shopee.co.id/*`, `*://seller.tokopedia.com/*`, `*://admin.shopify.com/*`).
  - **Dilarang keras:** `<all_urls>`, `tabs` yang tidak terpakai, `eval()`, atau *remote code execution* / CDN script.

### 4.3 Backend & Database Stack (`apps/api`)
- **Runtime:** Cloudflare Workers + **Hono.js** + **Zod** untuk validasi payload.
- **Database:** Cloudflare D1 (SQLite).
- **AI Inference:**
  - *Free & Standard:* `gemini-3.5-flash-lite` (pengganti resmi `2.5-flash-lite` dari Gemini API; otomatis *fallback* ke `gemini-3.1-flash-lite` dengan cooldown saat terjadi lonjakan `503`).
  - *Pro Mode (Kualitas Tinggi):* `gemini-3.1-flash-lite` (~$0,25 input / $1,50 output per 1M token).
  - **Streaming:** Wajib mendukung *Server-Sent Events* (SSE) agar teks mulai tampil di Side Panel dalam **< 3 detik**.
  - **Privasi Produksi:** Produksi wajib memakai **Gemini API Tier 1 (berbayar)** sehingga data toko/ulasan pelanggan tidak digunakan untuk melatih model AI.
- **Manajemen Secret:** `GEMINI_API_KEY`, `MIDTRANS_SERVER_KEY`, `DODO_API_KEY`, dan `DODO_WEBHOOK_SECRET` **hanya** disimpan di Cloudflare Workers Secrets.

### 4.4 Skema Database Awal (Cloudflare D1)
```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  auth_provider TEXT NOT NULL,
  country_code TEXT DEFAULT 'ID',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE entitlements (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  plan TEXT NOT NULL DEFAULT 'free',          -- 'free' | 'pro_idr' | 'pro_usd' | 'shop_usd'
  status TEXT NOT NULL DEFAULT 'active',      -- 'active' | 'canceled' | 'past_due'
  monthly_quota INTEGER NOT NULL DEFAULT 20,
  used_this_cycle INTEGER NOT NULL DEFAULT 0,
  cycle_reset_at DATETIME NOT NULL,
  payment_provider TEXT,                      -- 'midtrans' | 'dodo'
  external_subscription_id TEXT,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE anonymous_usage (
  device_hash TEXT PRIMARY KEY,
  used_count INTEGER NOT NULL DEFAULT 0,
  first_seen_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_used_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE usage_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  device_hash TEXT,
  action_type TEXT NOT NULL,                  -- 'seo_optimize' | 'review_reply'
  platform TEXT NOT NULL,                     -- 'etsy' | 'shopee' | 'shopify' | 'tokopedia'
  model_used TEXT NOT NULL,
  input_tokens INTEGER DEFAULT 0,
  output_tokens INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE brand_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  shop_name TEXT,
  tone_preference TEXT DEFAULT 'friendly',
  return_policy_summary TEXT,
  custom_instructions TEXT,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### 4.5 Endpoint API Utama (`apps/api`)
- `POST /api/v1/optimize` — Menerima konteks produk (`platform`, `title`, `description`, `tags`, `language`), memverifikasi kuota (anonim/login/pro), dan mengembalikan *stream* JSON/teks berisi 3 judul SEO, 13 tag, dan deskripsi.
- `POST /api/v1/reply` — Menerima teks ulasan (`platform`, `rating`, `review_text`, `tone`, `language`), memverifikasi kuota, dan mengembalikan 3 opsi balasan.
- `GET /api/v1/quota` — Mengembalikan status paket, sisa kuota bulan berjalan, dan tanggal reset.
- `POST /api/v1/checkout/midtrans` — Membuat transaksi pembayaran IDR (Rp79.000/bln).
- `POST /api/v1/checkout/dodo` — Membuat sesi langganan USD ($12/$24/bln) via Dodo Payments.
- `POST /api/v1/webhook/midtrans` — Memverifikasi *signature key* SHA-512 Midtrans dan mengaktifkan status `pro_idr` di D1.
- `POST /api/v1/webhook/dodo` — Memverifikasi *webhook signature* Dodo Payments dan memperbarui status `pro_usd` / `shop_usd` di D1.

---

## 5. Flowchart Sistem & Mesin Pertumbuhan

### 5.1 Alur Pengguna, Freemium Gate, AI Proxy & Pembayaran
```mermaid
flowchart TD
    A([User Instal Ekstensi dari Chrome / Edge Store]) --> B[Buka Halaman Produk/Ulasan di Etsy, Shopify, Shopee, atau Tokopedia]
    B --> C[Klik Ikon SellPilot AI -> Buka Side Panel]
    C --> D[Content Script Baca Teks Halaman Aktif via activeTab]
    D --> E{Pilih Aksi AI}
    E -->|Optimasi Judul, Tag, Deskripsi| F[Kirim Payload ke Cloudflare Worker API]
    E -->|Balas Ulasan / Komplain Pembeli| F
    F --> G{Cek Status Akun & Kuota di Cloudflare D1}
    G -->|Anonim < 5 Aksi| H[Proses via Gemini 2.5 Flash-Lite]
    G -->|Free Login < 20 Aksi/Bln| H
    G -->|User Pro Aktif| I[Proses via Gemini 2.5 / 3.1 Flash-Lite + Brand Voice]
    G -->|Kuota Habis| J[Tampilkan Paywall Jujur di Side Panel]
    H --> K[Catat Pemakaian di D1 & Streaming Hasil ke Side Panel]
    I --> K
    K --> L[User Klik Copy -> Tempel ke Toko]
    J --> M{Deteksi Lokasi / Pilihan Mata Uang}
    M -->|Indonesia - IDR Rp79rb/bln| N[Checkout Midtrans: QRIS / VA / GoPay]
    M -->|Global - USD $12-$24/bln| O[Checkout Dodo Payments MoR: Kartu / Wallet]
    N --> P[Webhook Payment Sukses -> Worker Verifikasi Signature]
    O --> P
    P --> Q[Update Status Pro & Reset Kuota di Cloudflare D1]
    Q --> I
```

### 5.2 Mesin Pertumbuhan Organik (Budget Iklan Rp0)
```mermaid
flowchart LR
    T1[Chrome & Edge Store SEO + AI Citations] --> LP[Halaman Store & Web Tool Gratis]
    T2[Video Demo 30 Detik Before-After: TikTok / Shorts / Reels] --> LP
    T3[Komunitas Seller: Reddit / Grup FB / Enemy of Your Enemy] --> LP
    T4[Artikel SEO Alternatif EverBee & Alura] --> LP
    LP --> INS[Instal Gratis Tanpa Kartu Kredit]
    INS --> AHA[Aha! Moment < 60 Detik: 5 Aksi Tanpa Login]
    AHA --> REG[Login Google -> 20 Aksi/Bln Gratis]
    REG --> CONV{Konversi 3% - 5% ke Pro}
    CONV -->|Belum Upgrade| FB[Form Feedback 1-Klik -> Perbaiki Produk di Antigravity]
    CONV -->|Merasa Terbantu| PAY[Berlangganan IDR / USD]
    PAY --> REF[Minta Review Bintang 5 di Store + Afiliasi 30% -> Ranking Store Naik!]
    REF --> T1
```

---

## 6. Kepatuhan Privasi, Keamanan & Store Listing

1. **Privacy Policy Sinkron:** Halaman `/privacy` di `apps/web` wajib menyatakan secara eksplisit bahwa ekstensi hanya membaca teks produk/ulasan saat pengguna mengklik tombol aksi, tidak mengumpulkan riwayat penjelajahan umum, mentransmisikan data terenkripsi via HTTPS, dan tidak menjual data pengguna (patuh Chrome Web Store Privacy Practices & UU PDP PP 33/2026).
2. **Audit Anti-Penolakan Chrome Web Store:**
   - Lolos cek izin minimal (cegah *Purple Potassium*).
   - 100% kode terbundel lokal di `.zip` (cegah *Blue Argon*).
   - Deklarasi *Privacy Practices* identik dengan perilaku kode (cegah *Purple Lithium*).
   - Penamaan aman tanpa kata "Official" (misal: `SellPilot AI – Listing SEO & Reply Copilot for Etsy & Shopee`).
3. **Aset Store Wajib:** Ikon 128×128 px, 3–5 *screenshot* UI asli 1280×800 px, *small promo tile* 440×280 px, dan *marquee banner* 1400×560 px. Metadata Edge Add-ons wajib bebas dari kata "Chrome".

---

## 7. Acceptance Criteria (Definisi Selesai v1.0)

- [ ] *Time to First Token* (TTFT) streaming AI di Side Panel **< 3 detik** pada koneksi standar.
- [ ] **0 *console error*** dan tidak ada elemen terpotong pada lebar Side Panel standar (320px–420px) saat diuji di Etsy Seller Dashboard & Shopee Seller Centre.
- [ ] Validasi kuota 5 aksi anonim dan 20 aksi login bekerja akurat di Cloudflare D1 (tidak dapat diakali hanya dengan refresh halaman).
- [ ] Simulasi *webhook* Midtrans Sandbox dan Dodo Payments Sandbox berhasil menaikkan status akun ke Pro secara otomatis dan menolak *signature* palsu (HTTP 401/403).
- [ ] Paket `.zip` ekstensi lulus uji *load unpacked* via Antigravity `/browser` tanpa peringatan Manifest V3.
