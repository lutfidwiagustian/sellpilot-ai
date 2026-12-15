import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

function assert(cond, msg) {
  if (!cond) throw new Error(`STORE AUDIT FAILED: ${msg}`);
}

async function main() {
  const extDist = path.join(ROOT, 'apps/extension/dist');
  const webDist = path.join(ROOT, 'apps/web/dist');
  const pkgDir = path.join(ROOT, 'apps/extension/dist-packages');
  const assetsDir = path.join(ROOT, 'apps/extension/store-assets');

  assert(fs.existsSync(extDist), 'apps/extension/dist is missing');
  assert(fs.existsSync(webDist), 'apps/web/dist is missing');

  // 1. Manifest V3 strict audit (Purple Potassium / Blue Argon / Trademark)
  const manifest = JSON.parse(fs.readFileSync(path.join(extDist, 'manifest.json'), 'utf8'));
  assert(manifest.manifest_version === 3, 'manifest_version must be 3');
  assert(
    JSON.stringify(manifest.permissions) === JSON.stringify(['activeTab', 'sidePanel', 'storage']),
    `Least privilege permissions mismatch: ${JSON.stringify(manifest.permissions)}`
  );
  assert(
    !JSON.stringify(manifest.host_permissions || []).includes('<all_urls>'),
    'Forbidden <all_urls> in host_permissions'
  );
  assert(!/official/i.test(manifest.name || ''), 'Extension name must not contain "Official"');

  const csp = manifest.content_security_policy?.extension_pages || '';
  assert(csp.includes("script-src 'self'") && !csp.includes('unsafe-eval'), 'Invalid MV3 CSP');

  // 2. Zero eval / remote script / leaked secrets across extension & web bundles
  const secretMarkers = [
    'SB-Mid-server-',
    'MIDTRANS_SERVER_KEY',
    'GEMINI_API_KEY',
    'DODO_API_KEY',
    'DODO_WEBHOOK_SECRET',
    'whsec_'
  ];
  for (const distRoot of [extDist, webDist]) {
    const files = walkFiles(distRoot).filter((f) => f.endsWith('.js') || f.endsWith('.html'));
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      assert(!/\beval\s*\(/.test(content), `eval() found in ${path.relative(ROOT, file)}`);
      assert(
        !/<script[^>]+src=["']https?:\/\//i.test(content),
        `Remote script URL found in ${path.relative(ROOT, file)}`
      );
      for (const marker of secretMarkers) {
        assert(!content.includes(marker), `Secret marker "${marker}" leaked in ${path.relative(ROOT, file)}`);
      }
    }
  }

  // 3. Store ZIP packages
  const chromeZip = path.join(pkgDir, 'sellpilot-chrome-v1.0.0.zip');
  const edgeZip = path.join(pkgDir, 'sellpilot-edge-v1.0.0.zip');
  assert(fs.existsSync(chromeZip) && fs.statSync(chromeZip).size > 10000, 'Chrome zip missing/empty');
  assert(fs.existsSync(edgeZip) && fs.statSync(edgeZip).size > 10000, 'Edge zip missing/empty');

  // 4. Store visual asset pixel dimensions
  const expectedAssets = [
    ['icon-128.png', 128, 128],
    ['promo-small-440x280.png', 440, 280],
    ['promo-marquee-1400x560.png', 1400, 560],
    ['screenshot-1-etsy-seo-1280x800.png', 1280, 800],
    ['screenshot-2-shopee-seo-1280x800.png', 1280, 800],
    ['screenshot-3-review-reply-1280x800.png', 1280, 800],
    ['screenshot-4-pricing-brand-1280x800.png', 1280, 800]
  ];
  for (const [name, w, h] of expectedAssets) {
    const p = path.join(assetsDir, name);
    assert(fs.existsSync(p), `Missing store asset ${name}`);
    const meta = await sharp(p).metadata();
    assert(meta.width === w && meta.height === h, `${name} must be ${w}x${h}, got ${meta.width}x${meta.height}`);
  }

  // 5. Privacy Policy sync check (Purple Lithium prevention)
  const privacySrc = fs.readFileSync(path.join(ROOT, 'apps/web/src/pages/PrivacyPage.tsx'), 'utf8');
  assert(
    privacySrc.includes('ALLOWED_MANIFEST_PERMISSIONS') &&
      privacySrc.includes('ALLOWED_MANIFEST_HOST_PERMISSIONS'),
    'PrivacyPage.tsx must import shared manifest permission constants'
  );

  console.log('STORE AUDIT PASSED: MV3 manifest, zero secrets/remote code, dual-store ZIPs, 7 store assets, and Privacy Policy sync verified.');
}

void main();
