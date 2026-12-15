# Store Listing Metadata & Lokalisasi — Chrome Web Store & Microsoft Edge Add-ons

Dokumen ini siap salin langsung ke dashboard **Chrome Web Store** dan **Microsoft Edge Add-ons** (memenuhi seluruh aturan audit Bab 06 Minggu 4 & Bab 07.1 Blueprint).

---

## 1. Aset Visual Siap Unggah (`apps/extension/store-assets/`)

| Aset | File | Ukuran |
| :--- | :--- | :--- |
| **Store Icon** | `apps/extension/store-assets/icon-128.png` | `128 × 128 px` |
| **Small Promo Tile (Wajib Featured)** | `apps/extension/store-assets/promo-small-440x280.png` | `440 × 280 px` |
| **Marquee Banner** | `apps/extension/store-assets/promo-marquee-1400x560.png` | `1400 × 560 px` |
| **Screenshot 1 (Etsy SEO)** | `apps/extension/store-assets/screenshot-1-etsy-seo-1280x800.png` | `1280 × 800 px` |
| **Screenshot 2 (Shopee SEO)** | `apps/extension/store-assets/screenshot-2-shopee-seo-1280x800.png` | `1280 × 800 px` |
| **Screenshot 3 (Review Reply)** | `apps/extension/store-assets/screenshot-3-review-reply-1280x800.png` | `1280 × 800 px` |
| **Screenshot 4 (Pricing & Brand Voice)** | `apps/extension/store-assets/screenshot-4-pricing-brand-1280x800.png` | `1280 × 800 px` |

---

## 2. Chrome Web Store Listing (English — Default)

- **Paket Upload:** `apps/extension/dist-packages/sellpilot-chrome-v1.0.0.zip`
- **Name:** `SellPilot AI – Listing SEO & Reply Copilot for Etsy & Shopee`
- **Summary (≤132 chars):** `AI listing SEO optimizer and review reply assistant Chrome extension for Etsy & Shopee sellers right inside your browser Side Panel.`
- **Category:** `Productivity` / `Shopping` (Developer tools / Workflow)
- **Full Description:**
  ```text
  SellPilot AI is an AI listing SEO optimizer and review reply assistant Chrome extension built for solo Etsy and Shopee sellers who want faster, marketplace-safe workflows without bloated $39/mo subscriptions.

  KEY FEATURES
  • User-Initiated Side Panel Reader: Click "Read Active Tab" on your Etsy or Shopee Seller Centre listing or review page to pull product details or buyer feedback—zero background scanning.
  • 3 Character-Verified SEO Titles: Generates 3 distinct title angles respecting exact platform limits (Etsy ≤140 chars; Shopee 100–255 chars) with live character counters.
  • 13 Long-Tail Tags + Structured Description: Produces 13 unique search keywords (≤20 chars per Etsy tag) plus a scannable hook and bullet points ready for 1-click Copy.
  • 1–2★ Review De-escalation Copilot: Automatically detects buyer language (EN, ID, ES, DE, FR, PT) and drafts 3 calm, policy-safe reply options.
  • Anti-Hallucination Grounding: Strictly uses the product facts you provide without inventing brands, years, or unstated parts.
  • Honest Freemium & 1-Click Cancel: Start with 5 free trial actions (no login required), unlock 20 free actions/month on sign-in, and cancel paid plans anytime in 1 click.

  PRIVACY & MARKETPLACE SAFETY
  SellPilot AI is a human-in-the-loop copilot. It never auto-clicks publish, never auto-submits marketplace forms, and never scrapes competitor catalogs.
  ```

---

## 3. Microsoft Edge Add-ons Listing (Bebas Kata "Chrome")

- **Paket Upload:** `apps/extension/dist-packages/sellpilot-edge-v1.0.0.zip`
- **Name:** `SellPilot AI – Listing SEO & Reply Copilot for Etsy & Shopee`
- **Short Description:** `AI listing SEO optimizer and review reply assistant Edge extension for Etsy & Shopee sellers right inside your browser Side Panel.`
- **Full Description:**
  *(Gunakan teks Full Description di atas dengan mengganti kata `Chrome extension` menjadi `Microsoft Edge extension` — pastikan 0 kemunculan kata `Chrome` pada seluruh metadata Edge Add-ons).*
- **Website Link (Dofollow Backlink):** Isi URL Companion Web App Cloudflare Pages Anda (`https://<domain-atau-pages-dev>`).

---

## 4. Lokalisasi Metadata Internasional (Bab 7.1 Blueprint)

| Bahasa | Title | Short Summary |
| :--- | :--- | :--- |
| **Indonesian (`id`)** | `SellPilot AI – Asisten SEO Judul & Balas Ulasan Etsy & Shopee` | `Optimalkan judul SEO Shopee (100–255 kar) & Etsy (≤140 kar), 13 tag, serta draf balasan ulasan bintang 1–2 dalam 1 klik via Side Panel.` |
| **Spanish (`es`)** | `SellPilot AI – Copiloto SEO de Listados y Reseñas para Etsy y Shopee` | `Genera 3 títulos SEO, 13 etiquetas largas y respuestas empáticas a reseñas desde el panel lateral del navegador en 1 clic.` |
| **German (`de`)** | `SellPilot AI – Listing-SEO & Bewertungs-Copilot für Etsy & Shopee` | `Erstelle 3 SEO-Titel (≤140 Zeichen), 13 Long-Tail-Tags und professionelle Käuferantworten direkt in der Seitenleiste.` |
| **French (`fr`)** | `SellPilot AI – Assistant SEO Fiches Produits & Avis Etsy & Shopee` | `Générez 3 titres SEO vérifiés, 13 tags pertinents et 3 réponses aux avis clients en 1 clic depuis le panneau latéral.` |
| **Portuguese (`pt`)** | `SellPilot AI – Copiloto de SEO e Respostas para Etsy e Shopee` | `Otimize títulos de SEO, 13 tags long-tail e respostas para avaliações de compradores diretamente no painel lateral.` |
| **Turkish (`tr`)** | `SellPilot AI – Etsy & Shopee İçin Liste SEO ve Yorum Yanıt Asistanı` | `Tarayıcı yan panelinden tek tıkla 3 SEO başlığı, 13 uzun kuyruklu etiket ve müşteri yorumu yanıtları oluşturun.` |

---

## 5. Deklarasi Tab Privacy Practices (Wajib Sinkron 100% dengan `manifest.json` & `/privacy`)

1. **Single Purpose Statement:**
   `Assist e-commerce sellers in drafting product listing SEO titles, tags, descriptions, and customer review replies directly from a browser Side Panel on user click.`
2. **Permissions Justification:**
   - `activeTab`: Reads product title, description, tags, or review text from the currently active marketplace tab ONLY when the user explicitly clicks "Read Active Tab" / "Read Review Tab".
   - `sidePanel`: Displays the SellPilot AI workspace in the browser Side Panel.
   - `storage`: Stores anonymous trial device ID, session token, cached quota counter, and selected platform locally in `chrome.storage.local`.
   - `host_permissions` (`*://*.etsy.com/*`, `*://seller.shopee.co.id/*`, `*://seller.tokopedia.com/*`, `*://admin.shopify.com/*`): Restricts content script registration exclusively to supported seller dashboards (never `<all_urls>`).
3. **Data Usage Checkboxes (Chrome Web Store):**
   - Centang **Authentication information** (email sign-in opsional untuk kuota 20/bulan) & **Website content** (teks produk/ulasan yang dikirim saat user klik Generate).
   - **Jangan centang** Browsing history, Financial/payment info (ditangani langsung di halaman Midtrans / Dodo Payments), Location, atau Personal communications.
   - Pastikan **3 Pernyataan Wajib** dicentang:
     1. Tidak menjual atau mentransfer data pengguna ke pihak ketiga di luar penyedia inti layanan.
     2. Tidak menggunakan data untuk tujuan di luar fungsi utama ekstensi.
     3. Tidak menggunakan data untuk kelayakan kredit/pinjaman.
4. **Remote Code:** Pilih **"No, I am not using Remote code"** (100% terbundel lokal oleh Vite).
