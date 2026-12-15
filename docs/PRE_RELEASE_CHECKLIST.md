# Checklist Rilis Produksi (Minggu 3 & Minggu 4) — SellPilot AI v1.0

Seluruh kode monorepo, migrasi database, dual-store `.zip` builder, serta aset gambar Store telah selesai dan teraudit. Gunakan checklist berikut saat Anda siap menayangkan aplikasi ke publik.

---

## Fase A — Persiapan Produksi (Minggu 3 Blueprint)

### 1. Aktifkan Gemini API Tier 1 (Wajib Privasi Pelanggan)
- [ ] Buka **Google AI Studio (`aistudio.google.com`)** → aktifkan billing **Tier 1** (\$5–\$15 awal) agar data produk & ulasan pelanggan tidak dijadikan data training model AI dan bebas *rate-limit* / antrean Free Tier.

### 2. Deploy Backend & Database (`apps/api` → Cloudflare Workers + D1)
1. Login & buat database D1 produksi:
   ```powershell
   npx wrangler login
   npx wrangler d1 create sellpilot-db
   ```
2. Salin `database_id` yang keluar ke `apps/api/wrangler.toml`, lalu setel `[vars]`:
   - `ENVIRONMENT = "production"`
   - `APP_WEB_URL = "https://<domain-web-anda>"`
   - `MIDTRANS_IS_PRODUCTION = "true"` (atau `"false"` selama uji Sandbox)
   - `DODO_API_BASE_URL = "https://live.dodopayments.com"` (atau `"https://test.dodopayments.com"` saat Sandbox)
3. Terapkan migrasi SQL ke database D1 remote:
   ```powershell
   cd "d:\Data D\project\sellpilot-ai\apps\api"
   npx wrangler d1 migrations apply sellpilot-db --remote
   ```
4. Simpan seluruh secret produksi di Cloudflare Workers Secrets (JANGAN taruh di repo):
   ```powershell
   npx wrangler secret put GEMINI_API_KEY
   npx wrangler secret put JWT_SECRET
   npx wrangler secret put DEVICE_HASH_SALT
   npx wrangler secret put MIDTRANS_SERVER_KEY
   npx wrangler secret put DODO_API_KEY
   npx wrangler secret put DODO_WEBHOOK_SECRET
   # Opsional untuk verifikasi Email OTP di produksi (Gratis 3.000 email/bln di Resend):
   npx wrangler secret put RESEND_API_KEY
   ```
5. Deploy Worker API:
   ```powershell
   npx wrangler deploy
   ```

### 3. Deploy Companion Web App (`apps/web` → Cloudflare Pages)
1. Build dengan URL Worker API produksi:
   ```powershell
   cd "d:\Data D\project\sellpilot-ai"
   $env:VITE_API_BASE_URL="https://<worker-url-anda>"
   npm run build --workspace=@sellpilot/web
   ```
2. Deploy folder `apps/web/dist` ke Cloudflare Pages:
   ```powershell
   npx wrangler pages deploy apps/web/dist --project-name=sellpilot-ai
   ```
3. Pastikan URL publik aktif:
   - `/` (Landing Page)
   - `/dashboard` (Web Copy-Paste Copilot & Quota Dashboard)
   - `/tools/title-tag-checker` (Free SEO Length Checker)
   - `/privacy` (Privacy Policy sinkron `manifest.json`)
   - `/terms` (Terms of Service)

### 4. Konfigurasi Webhook & Uji Sandbox End-to-End
- [ ] **Midtrans Dashboard:** Setel Payment Notification URL ke `https://<worker-url>/api/v1/webhook/midtrans`, lalu lakukan 1 simulasi QRIS/VA di Midtrans Simulator.
- [ ] **Dodo Payments Dashboard:** Setel Webhook Endpoint ke `https://<worker-url>/api/v1/webhook/dodo` (subscribe event `subscription.active`, `subscription.renewed`, `subscription.cancelled`, `payment.failed`) dan salin `DODO_PRODUCT_PRO_USD` serta `DODO_PRODUCT_SHOP_USD`.

---

## Fase B — Pengemasan Akhir & Publikasi Store (Minggu 4 Blueprint)

1. Build ulang ekstensi dengan URL API produksi & hasilkan `.zip` teraudit:
   ```powershell
   $env:VITE_API_BASE_URL="https://<worker-url-anda>"
   npm run package:stores --workspace=@sellpilot/extension
   npm run audit:store
   ```
2. **Microsoft Edge Add-ons (Biaya Daftar Rp0):**
   - Unggah `apps/extension/dist-packages/sellpilot-edge-v1.0.0.zip`.
   - Salin metadata Edge + aset dari `docs/STORE_LISTING_CHROME_EDGE.md` dan `apps/extension/store-assets/`.
3. **Chrome Web Store (Biaya Daftar \$5 sekali seumur hidup):**
   - Unggah `apps/extension/dist-packages/sellpilot-chrome-v1.0.0.zip`.
   - Isi tab **Privacy Practices** persis mengikuti Bagian 5 di `docs/STORE_LISTING_CHROME_EDGE.md` dan tempel URL `/privacy` aktif Anda.
4. **Pencatatan Hak Cipta Program Komputer (DJKI — Rp0 via PP 30/2026):**
   - Arsipkan kode sumber bersih (tanpa `.dev.vars` / `node_modules`) dan surat pernyataan keabsahan pencipta untuk pencatatan resmi gratis di DJKI.
