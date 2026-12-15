# Checklist Penyelesaian Minggu 1 (Hari 1–5) — SellPilot AI

Dokumen ini memastikan seluruh fondasi pada **Bab 06 — Minggu 1** di `Blueprint_PRD_SellPilot_AI.docx` telah 100% tuntas dan siap dihubungkan ke akun cloud milikmu.

---

## 1. Status Otomatis di Repositori (100% Selesai)

- [x] **Mode Review-Driven & Dokumen PRD:** Tersimpan di `docs/PRD.md`.
- [x] **Aturan Ketat Agen Antigravity:** Tersimpan langsung di `.agents/rules/project-rules.md` dengan YAML frontmatter valid (`sellpilot-core-rules`).
- [x] **Inisialisasi Git & Keamanan Secret:** `.git` aktif dan `.gitignore` memblokir `.dev.vars`, `.env`, `.wrangler/`, serta `*.zip` agar kunci rahasia tidak pernah bocor ke GitHub.
- [x] **Environment Sandbox Lokal:** `apps/api/.dev.vars` sudah disiapkan untuk pengembangan lokal instan (`npm run dev`), dan database SQLite D1 lokal siap dimigrasi via Wrangler.

---

## 2. Checklist Pengaturan Akun Pribadi Developer (Wajib Dicek Manual)

### A. Kunci Pengaturan Billing Google Antigravity Pro
- [ ] Buka menu **Settings / Billing** pada akun Google AI Pro (Antigravity).
- [ ] Pastikan opsi **Overage AI Credits** disetel ke **`Never`** agar tidak pernah ada tagihan tak terduga di luar kuota refresh 5-jam paket langganan.

### B. Klaim GitHub Student Developer Pack (Opsional — Rp0)
- [ ] Daftar menggunakan email kampus di `education.github.com/pack` untuk mendapatkan GitHub Pro dan kredit cloud mahasiswa tanpa kartu kredit.

### C. Akun Cloudflare (Workers + D1 + Pages — Free Tier Komersial Rp0)
1. Buat akun di Cloudflare Dashboard, lalu login dari terminal:
   ```powershell
   npx wrangler login
   ```
2. Buat database D1 produksi/staging:
   ```powershell
   npx wrangler d1 create sellpilot-db
   ```
3. Salin `database_id` yang muncul ke `apps/api/wrangler.toml`, lalu jalankan migrasi:
   ```powershell
   npm run db:migrate:local --workspace=@sellpilot/api
   # Untuk remote D1:
   npx wrangler d1 migrations apply sellpilot-db --remote
   ```

### D. Kunci Gemini API (Google AI Studio)
- [ ] Buka Google AI Studio (`aistudio.google.com`), buat API Key pengembangan (Rp0 untuk uji pribadi; aktifkan **Tier 1 Paid** minimal \$5–\$15 pada Minggu 3 sebelum rilis publik agar data toko pelanggan tidak dipakai melatih model AI).
- [ ] Untuk uji lokal dengan Gemini asli, ganti `GEMINI_API_KEY` di `apps/api/.dev.vars`. Untuk produksi, simpan via:
  ```powershell
  cd apps/api
  npx wrangler secret put GEMINI_API_KEY
  ```

### E. Midtrans Sandbox (Pasar IDR — Rp79.000/bln)
- [ ] Daftar akun Midtrans (cukup KTP untuk individu), alihkan dashboard ke **Sandbox**.
- [ ] Salin **Server Key** (`SB-Mid-server-...`) dan **Client Key** (`SB-Mid-client-...`) ke `apps/api/.dev.vars` (atau `wrangler secret put MIDTRANS_SERVER_KEY`).
- [ ] Setel **Payment Notification URL** di Midtrans Dashboard ke:
  `https://<worker-domain>/api/v1/webhook/midtrans`

### F. Dodo Payments Test Mode / Sandbox (Pasar Global USD — \$12 & \$24/bln)
- [ ] Daftar akun Dodo Payments (mendukung solo developer Indonesia via KYC KTP/Paspor; proses KYC bisa berjalan paralel sambil coding di Test Mode).
- [ ] Buat 2 produk Subscription di Test Mode:
  - `Pro Global Seller` (\$12/bulan) → salin `product_id` ke `DODO_PRODUCT_PRO_USD`
  - `Shop High-Volume` (\$24/bulan) → salin `product_id` ke `DODO_PRODUCT_SHOP_USD`
- [ ] Buat API Key & Webhook Endpoint (`https://<worker-domain>/api/v1/webhook/dodo`) lalu simpan `DODO_API_KEY` dan `DODO_WEBHOOK_SECRET` via `wrangler secret put`.
