import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const EXT_ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(EXT_ROOT, 'store-assets');

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function renderSvgToPng(svg, outPath) {
  await sharp(Buffer.from(svg, 'utf8')).png({ compressionLevel: 9 }).toFile(outPath);
  const meta = await sharp(outPath).metadata();
  return { file: path.basename(outPath), width: meta.width, height: meta.height };
}

function buildPromoSmallSvg() {
  return `
  <svg width="440" height="280" viewBox="0 0 440 280" xmlns="http://www.w3.org/2000/svg">
    <rect width="440" height="280" fill="#F8FAFC"/>
    <rect x="0" y="0" width="440" height="6" fill="#059669"/>
    <rect x="24" y="28" width="40" height="40" rx="8" fill="#0F172A"/>
    <text x="44" y="54" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="16" font-weight="700" fill="#FFFFFF">SP</text>
    <text x="76" y="46" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="19" font-weight="700" fill="#0F172A">SellPilot AI</text>
    <text x="76" y="65" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="600" fill="#059669">Listing SEO &amp; Review Reply Copilot</text>

    <text x="24" y="106" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="22" font-weight="800" fill="#0F172A">3 SEO Titles + 13 Tags</text>
    <text x="24" y="132" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="22" font-weight="800" fill="#0F172A">&amp; Calm 1–2★ Replies</text>
    <text x="24" y="160" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" fill="#475569">Built for Etsy &amp; Shopee sellers in your Side Panel.</text>

    <rect x="24" y="184" width="122" height="32" rx="6" fill="#FFFFFF" stroke="#CBD5E1"/>
    <text x="85" y="204" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="700" fill="#0F172A">Etsy ≤140 chars</text>

    <rect x="156" y="184" width="136" height="32" rx="6" fill="#FFFFFF" stroke="#CBD5E1"/>
    <text x="224" y="204" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="700" fill="#0F172A">Shopee 100–255</text>

    <rect x="302" y="184" width="114" height="32" rx="6" fill="#ECFDF5" stroke="#A7F3D0"/>
    <text x="359" y="204" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="700" fill="#065F46">1-Click Copy</text>

    <text x="24" y="248" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="600" fill="#334155">5 free actions with zero login · 20/mo free · 1-click cancel</text>
  </svg>`;
}

function buildPromoMarqueeSvg() {
  return `
  <svg width="1400" height="560" viewBox="0 0 1400 560" xmlns="http://www.w3.org/2000/svg">
    <rect width="1400" height="560" fill="#F8FAFC"/>
    <rect x="0" y="0" width="1400" height="10" fill="#059669"/>

    <!-- Left Value Prop -->
    <rect x="72" y="64" width="52" height="52" rx="10" fill="#0F172A"/>
    <text x="98" y="98" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">SP</text>
    <text x="142" y="88" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="26" font-weight="800" fill="#0F172A">SellPilot AI</text>
    <text x="142" y="114" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15" font-weight="600" fill="#059669">Browser Side Panel Copilot for Etsy &amp; Shopee Sellers</text>

    <text x="72" y="196" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="46" font-weight="800" fill="#0F172A">Optimize Listings &amp; Reply to</text>
    <text x="72" y="252" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="46" font-weight="800" fill="#0F172A">1–2★ Reviews in One Click.</text>
    <text x="72" y="302" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="20" fill="#475569">Platform-exact character counters, 13 long-tail tags, and natural EN/ID replies</text>
    <text x="72" y="330" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="20" fill="#475569">right beside your Seller Dashboard — with zero auto-submit bots.</text>

    <rect x="72" y="378" width="210" height="48" rx="8" fill="#0F172A"/>
    <text x="177" y="408" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="16" font-weight="700" fill="#FFFFFF">Try 5 Actions Free</text>

    <rect x="298" y="378" width="250" height="48" rx="8" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/>
    <text x="423" y="408" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="16" font-weight="700" fill="#0F172A">User-Initiated &amp; Safe</text>

    <text x="72" y="472" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15" font-weight="600" fill="#334155">20 free actions/mo on sign-in · Transparent Pro plans · 1-Click Cancel Anytime</text>

    <!-- Right Side Panel Mockup -->
    <rect x="860" y="48" width="468" height="464" rx="14" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
    <rect x="860" y="48" width="468" height="54" rx="14" fill="#0F172A"/>
    <text x="888" y="81" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="17" font-weight="700" fill="#FFFFFF">SellPilot AI · Side Panel</text>
    <rect x="1196" y="63" width="110" height="24" rx="4" fill="#059669"/>
    <text x="1251" y="79" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="700" fill="#FFFFFF">20 / 20 LEFT</text>

    <rect x="884" y="122" width="420" height="92" rx="8" fill="#F8FAFC" stroke="#E2E8F0"/>
    <text x="900" y="146" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="700" fill="#0F172A">#1 High-Intent SEO Title</text>
    <rect x="1174" y="130" width="114" height="22" rx="4" fill="#ECFDF5" stroke="#A7F3D0"/>
    <text x="1231" y="145" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="700" fill="#065F46">128 / 140 chars</text>
    <text x="900" y="172" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" fill="#334155">Handmade Full Grain Leather Card Wallet,</text>
    <text x="900" y="192" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" fill="#334155">Slim Personalized Gift for Him</text>

    <rect x="884" y="230" width="420" height="110" rx="8" fill="#F8FAFC" stroke="#E2E8F0"/>
    <text x="900" y="254" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="700" fill="#0F172A">13 Verified Long-Tail Tags (≤20 chars)</text>
    <rect x="900" y="270" width="128" height="26" rx="4" fill="#FFFFFF" stroke="#CBD5E1"/>
    <text x="964" y="287" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" fill="#1E293B">leather wallet (14)</text>
    <rect x="1038" y="270" width="136" height="26" rx="4" fill="#FFFFFF" stroke="#CBD5E1"/>
    <text x="1106" y="287" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" fill="#1E293B">slim card case (14)</text>
    <rect x="1184" y="270" width="106" height="26" rx="4" fill="#FFFFFF" stroke="#CBD5E1"/>
    <text x="1237" y="287" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" fill="#1E293B">gift for him (12)</text>
    <rect x="900" y="304" width="142" height="26" rx="4" fill="#FFFFFF" stroke="#CBD5E1"/>
    <text x="971" y="321" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" fill="#1E293B">minimalist gift (15)</text>
    <rect x="1052" y="304" width="150" height="26" rx="4" fill="#ECFDF5" stroke="#A7F3D0"/>
    <text x="1127" y="321" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="700" fill="#065F46">+ 9 more tags ready</text>

    <rect x="884" y="356" width="420" height="132" rx="8" fill="#F8FAFC" stroke="#E2E8F0"/>
    <text x="900" y="380" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="700" fill="#0F172A">1–2★ Review De-escalation Reply (EN / ID)</text>
    <text x="900" y="406" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" fill="#334155">"Thank you for letting us know—we sincerely apologize</text>
    <text x="900" y="426" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" fill="#334155">for the shipping delay. Please message our shop team so</text>
    <text x="900" y="446" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" fill="#334155">we can arrange a prompt replacement right away."</text>
    <rect x="1174" y="454" width="114" height="24" rx="4" fill="#0F172A"/>
    <text x="1231" y="470" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">Copy 1-Click</text>
  </svg>`;
}

function buildScreenshotSvg({
  badge,
  headline,
  subheadline,
  leftTitle,
  leftLines,
  sideTabLabel,
  platformPill,
  cards
}) {
  const leftSvg = leftLines
    .map(
      (line, i) =>
        `<text x="106" y="${266 + i * 34}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14" fill="#334155">${escapeXml(line)}</text>`
    )
    .join('\n');

  const cardsSvg = cards
    .map((card, idx) => {
      const y = 240 + idx * 164;
      return `
      <rect x="786" y="${y}" width="414" height="146" rx="8" fill="#F8FAFC" stroke="#CBD5E1"/>
      <text x="804" y="${y + 26}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="700" fill="#0F172A">${escapeXml(card.title)}</text>
      <rect x="1062" y="${y + 10}" width="124" height="22" rx="4" fill="#ECFDF5" stroke="#A7F3D0"/>
      <text x="1124" y="${y + 25}" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="700" fill="#065F46">${escapeXml(card.meta)}</text>
      <text x="804" y="${y + 56}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" fill="#334155">${escapeXml(card.line1)}</text>
      <text x="804" y="${y + 78}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" fill="#334155">${escapeXml(card.line2)}</text>
      <rect x="804" y="${y + 102}" width="92" height="28" rx="5" fill="#0F172A"/>
      <text x="850" y="${y + 120}" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="700" fill="#FFFFFF">Copy 1-Click</text>`;
    })
    .join('\n');

  return `
  <svg width="1280" height="800" viewBox="0 0 1280 800" xmlns="http://www.w3.org/2000/svg">
    <rect width="1280" height="800" fill="#F1F5F9"/>
    <rect x="0" y="0" width="1280" height="96" fill="#0F172A"/>
    <rect x="48" y="20" width="190" height="24" rx="4" fill="#059669"/>
    <text x="143" y="36" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="700" fill="#FFFFFF">${escapeXml(badge)}</text>
    <text x="48" y="72" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="24" font-weight="800" fill="#FFFFFF">${escapeXml(headline)}</text>
    <text x="720" y="70" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15" fill="#CBD5E1">${escapeXml(subheadline)}</text>

    <!-- Browser Frame -->
    <rect x="48" y="122" width="1184" height="642" rx="12" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
    <rect x="48" y="122" width="1184" height="44" rx="12" fill="#E2E8F0"/>
    <circle cx="76" cy="144" r="6" fill="#94A3B8"/>
    <circle cx="98" cy="144" r="6" fill="#94A3B8"/>
    <circle cx="120" cy="144" r="6" fill="#94A3B8"/>
    <rect x="150" y="131" width="540" height="26" rx="6" fill="#FFFFFF"/>
    <text x="166" y="149" font-family="Consolas, monospace" font-size="12" fill="#475569">${escapeXml(leftTitle)}</text>

    <!-- Left Marketplace Page Context -->
    <text x="86" y="216" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="20" font-weight="700" fill="#0F172A">Active Seller Tab (User-Initiated Read)</text>
    <rect x="86" y="232" width="620" height="390" rx="8" fill="#F8FAFC" stroke="#E2E8F0"/>
    ${leftSvg}
    <rect x="86" y="644" width="620" height="72" rx="8" fill="#ECFDF5" stroke="#A7F3D0"/>
    <text x="106" y="676" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14" font-weight="700" fill="#065F46">Marketplace-Safe Human-in-the-Loop Copilot</text>
    <text x="106" y="698" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" fill="#047857">Zero auto-submit bots · Zero background scraping · Strict activeTab only</text>

    <!-- Right Side Panel -->
    <rect x="760" y="166" width="472" height="598" fill="#FFFFFF" stroke="#CBD5E1"/>
    <rect x="760" y="166" width="472" height="56" fill="#FFFFFF" stroke="#E2E8F0"/>
    <text x="786" y="200" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="16" font-weight="800" fill="#0F172A">SellPilot AI · ${escapeXml(sideTabLabel)}</text>
    <rect x="1076" y="180" width="124" height="26" rx="5" fill="#0F172A"/>
    <text x="1138" y="197" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="700" fill="#FFFFFF">${escapeXml(platformPill)}</text>

    ${cardsSvg}
  </svg>`;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.copyFileSync(path.join(EXT_ROOT, 'public/icons/icon-128.png'), path.join(OUT_DIR, 'icon-128.png'));

  const outputs = [];
  outputs.push(await renderSvgToPng(buildPromoSmallSvg(), path.join(OUT_DIR, 'promo-small-440x280.png')));
  outputs.push(await renderSvgToPng(buildPromoMarqueeSvg(), path.join(OUT_DIR, 'promo-marquee-1400x560.png')));

  outputs.push(
    await renderSvgToPng(
      buildScreenshotSvg({
        badge: 'ETSY 140-CHAR GUARD',
        headline: '3 SEO Titles + 13 Tags (≤20 chars) in 1 Click',
        subheadline: 'Real-time character validation directly beside your Etsy listing',
        leftTitle: 'https://www.etsy.com/your/shops/me/tools/listings',
        leftLines: [
          'Product Draft: Handmade Minimalist Leather Card Wallet',
          'Details: Full-grain vegetable-tanned leather, 6 card slots',
          'Personalization: Custom monogram initials, cotton gift pouch',
          '',
          '✓ Read Active Tab triggered manually by seller click',
          '✓ Anti-Hallucination Grounding: only uses seller specs',
          '✓ Output Language: Auto / English / ID / ES / DE / FR / PT'
        ],
        sideTabLabel: 'SEO Optimizer',
        platformPill: 'Etsy ≤140',
        cards: [
          {
            title: '#1 · High-Intent Search Title',
            meta: '126 / 140 chars',
            line1: 'Personalized Minimalist Leather Wallet, Slim Card Holder,',
            line2: 'Custom Monogram Gift for Him Anniversary Present'
          },
          {
            title: '#2 · Craft & Material Focus',
            meta: '119 / 140 chars',
            line1: 'Handmade Full Grain Leather Front Pocket Wallet, 6 Slots',
            line2: 'Minimalist EDC Holder with Cotton Gift Pouch'
          },
          {
            title: '13 Long-Tail Etsy Tags (≤20 chars)',
            meta: '13 / 13 valid',
            line1: 'leather card holder · minimalist wallet · slim pocket wallet',
            line2: 'personalized wallet · custom gift for him · + 8 more tags'
          }
        ]
      }),
      path.join(OUT_DIR, 'screenshot-1-etsy-seo-1280x800.png')
    )
  );

  outputs.push(
    await renderSvgToPng(
      buildScreenshotSvg({
        badge: 'SHOPEE SELLER CENTRE',
        headline: 'Judul SEO 100–255 Karakter & Kata Kunci Shopee',
        subheadline: 'Optimasi trafik organik tanpa bakar biaya iklan',
        leftTitle: 'https://seller.shopee.co.id/portal/product/new',
        leftLines: [
          'Nama Produk: Tas Selempang Wanita Kulit Sintetis Anti Air',
          'Deskripsi: Muat HP, dompet, kosmetik, tali adjustable nyaman',
          'Target Bahasa: Bahasa Indonesia (atau English untuk ekspor)',
          '',
          '✓ Baca tab Shopee Seller Centre saat Anda klik Read Tab',
          '✓ Tanpa tebak merek atau tahun yang tidak Anda tulis',
          '✓ Salin judul, 13 tag, dan deskripsi bullet dalam 1 klik'
        ],
        sideTabLabel: 'SEO Optimizer',
        platformPill: 'Shopee 100–255',
        cards: [
          {
            title: '#1 · Pencarian Organik Utama',
            meta: '108 / 255 chars',
            line1: 'Tas Selempang Wanita Kulit Sintetis Anti Air Sling Bag Minimalis',
            line2: 'Muat HP Dompet Kosmetik Tali Adjustable Nyaman'
          },
          {
            title: '#2 · Fokus Manfaat & Harian',
            meta: '104 / 255 chars',
            line1: 'Sling Bag Wanita Minimalis Bahan Kulit Sintetis Tahan Air',
            line2: 'Kompartemen Rapi Cocok Kerja Kuliah & Hangout'
          },
          {
            title: 'Deskripsi Terstruktur + 5 Bullet',
            meta: 'Ready to Paste',
            line1: 'Hook pembuka ringkas + poin keunggulan material & ukuran',
            line2: 'berdasarkan fakta produk asli toko Anda.'
          }
        ]
      }),
      path.join(OUT_DIR, 'screenshot-2-shopee-seo-1280x800.png')
    )
  );

  outputs.push(
    await renderSvgToPng(
      buildScreenshotSvg({
        badge: 'REPUTATION SHIELD',
        headline: 'De-Escalate 1–2★ Buyer Reviews Calmly (EN & ID)',
        subheadline: 'Protect your shop rating with empathetic, policy-safe responses',
        leftTitle: 'https://seller.shopee.co.id/portal/settings/shop/rating',
        leftLines: [
          'Buyer Rating: ★★☆☆☆ (2 Stars)',
          'Review: "Pengiriman agak lama dan kardus penyok saat sampai"',
          '',
          '✓ Auto-detects EN / ID / ES / DE / FR / PT buyer reviews',
          '✓ Automatically shifts to Empathetic De-escalation for 1–2★',
          '✓ Never fabricates unapproved refunds or voucher promises',
          '✓ Supports Pro Brand Voice Memory (shop name & return rules)'
        ],
        sideTabLabel: 'Review Reply',
        platformPill: '2★ Empathetic',
        cards: [
          {
            title: 'Option 1 · Empatik & Solutif (ID)',
            meta: 'Recommended',
            line1: 'Mohon maaf atas kendala kemasan saat pengiriman, Kak.',
            line2: 'Silakan chat admin kami agar bisa langsung kami bantu solusinya.'
          },
          {
            title: 'Option 2 · Profesional & Tenang',
            meta: 'Policy-Safe',
            line1: 'Terima kasih atas masukan Kakak. Masukan ini langsung kami',
            line2: 'teruskan ke tim packing agar keamanan paket makin terjaga.'
          },
          {
            title: 'Option 3 · Ramah & Menghargai',
            meta: '1-Click Copy',
            line1: 'Terima kasih sudah berbelanja di toko kami, Kak. Jangan ragu',
            line2: 'hubungi kami lewat fitur chat jika ada bagian yang perlu dicek.'
          }
        ]
      }),
      path.join(OUT_DIR, 'screenshot-3-review-reply-1280x800.png')
    )
  );

  outputs.push(
    await renderSvgToPng(
      buildScreenshotSvg({
        badge: 'TRANSPARENT PRICING',
        headline: '5 Free Actions Instantly · 20/mo Free · 1-Click Cancel',
        subheadline: 'Zero credit card required to start — zero hidden annual traps',
        leftTitle: 'https://sellpilot.ai/dashboard',
        leftLines: [
          '✓ 5 instant trial actions without creating an account',
          '✓ 20 free monthly actions after quick seller email sign-in',
          '✓ Indonesia UMKM Pro: Rp79.000/mo (QRIS, Virtual Account, GoPay)',
          '✓ Global Pro: $12/mo · Shop Plan: $24/mo via Dodo Payments',
          '',
          '✓ 1-Click Cancel Subscription directly inside Side Panel & Web',
          '✓ Pro access remains active through the end of your paid cycle'
        ],
        sideTabLabel: 'Plan & Brand Voice',
        platformPill: 'PRO · 1-Click Cancel',
        cards: [
          {
            title: 'Free Trial -> Free 20/mo',
            meta: '$0 Forever',
            line1: 'Test real listing optimization in < 60 seconds with zero',
            line2: 'card details or surprise auto-renewals.'
          },
          {
            title: 'Brand Voice Memory (Pro)',
            meta: 'Saved in D1',
            line1: 'Store shop name, return policy, and custom writing rules',
            line2: 'so every listing and reply stays 100% on-brand.'
          },
          {
            title: '1-Click Cancel Anytime',
            meta: 'Zero Lock-In',
            line1: 'Cancel directly from the Side Panel in one click without',
            line2: 'support tickets or hidden retention hoops.'
          }
        ]
      }),
      path.join(OUT_DIR, 'screenshot-4-pricing-brand-1280x800.png')
    )
  );

  console.log('Generated store assets:', JSON.stringify(outputs, null, 2));
}

void main();
