import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const EXT_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(EXT_ROOT, 'dist');
const OUT_DIR = path.join(EXT_ROOT, 'dist-packages');

const EXPECTED_PERMISSIONS = ['activeTab', 'sidePanel', 'storage'];

function walkFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc ^= buffer[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createZipFromDirectory(sourceDir, outZipPath) {
  const files = walkFiles(sourceDir).sort();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const fullPath of files) {
    const relName = path.relative(sourceDir, fullPath).replace(/\\/g, '/');
    const nameBuf = Buffer.from(relName, 'utf8');
    const rawData = fs.readFileSync(fullPath);
    const compressed = zlib.deflateRawSync(rawData);
    const crc = crc32(rawData);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 flag
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(rawData.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(rawData.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirBuffer = Buffer.concat(centralParts);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(files.length, 8);
  endRecord.writeUInt16LE(files.length, 10);
  endRecord.writeUInt32LE(centralDirBuffer.length, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  fs.mkdirSync(path.dirname(outZipPath), { recursive: true });
  fs.writeFileSync(outZipPath, Buffer.concat([...localParts, centralDirBuffer, endRecord]));
}

function auditDistBundle() {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error(`Missing build directory at ${DIST_DIR}. Run npm run build first.`);
  }

  const manifestPath = path.join(DIST_DIR, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  if (manifest.manifest_version !== 3) {
    throw new Error(`Expected manifest_version 3, got ${manifest.manifest_version}`);
  }
  if (JSON.stringify(manifest.permissions) !== JSON.stringify(EXPECTED_PERMISSIONS)) {
    throw new Error(`Unexpected manifest permissions: ${JSON.stringify(manifest.permissions)}`);
  }
  if (JSON.stringify(manifest.host_permissions || []).includes('<all_urls>')) {
    throw new Error('Forbidden <all_urls> detected in manifest host_permissions.');
  }

  const files = walkFiles(DIST_DIR).filter((f) => f.endsWith('.js') || f.endsWith('.html'));
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    if (/\beval\s*\(/.test(content)) {
      throw new Error(`Forbidden eval() detected in ${path.relative(DIST_DIR, file)}`);
    }
    if (/<script[^>]+src=["']https?:\/\//i.test(content)) {
      throw new Error(`Forbidden remote script tag detected in ${path.relative(DIST_DIR, file)}`);
    }
  }

  return manifest;
}

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function main() {
  auditDistBundle();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const chromeZip = path.join(OUT_DIR, 'sellpilot-chrome-v1.0.0.zip');
  createZipFromDirectory(DIST_DIR, chromeZip);

  const edgeStageDir = path.join(OUT_DIR, '_edge_stage');
  fs.rmSync(edgeStageDir, { recursive: true, force: true });
  copyDirRecursive(DIST_DIR, edgeStageDir);

  const edgeManifestPath = path.join(edgeStageDir, 'manifest.json');
  const edgeManifest = JSON.parse(fs.readFileSync(edgeManifestPath, 'utf8'));
  // Ensure Edge Add-ons manifest metadata contains zero references to "Chrome"
  for (const key of ['name', 'short_name', 'description']) {
    if (typeof edgeManifest[key] === 'string') {
      edgeManifest[key] = edgeManifest[key].replace(/\bChrome\b/gi, 'Edge');
    }
  }
  if (edgeManifest.action?.default_title) {
    edgeManifest.action.default_title = edgeManifest.action.default_title.replace(/\bChrome\b/gi, 'Edge');
  }
  const edgeManifestText = JSON.stringify(edgeManifest, null, 2);
  if (/\bchrome\b/i.test(edgeManifestText)) {
    throw new Error('Edge manifest.json still contains the word "Chrome".');
  }
  fs.writeFileSync(edgeManifestPath, edgeManifestText, 'utf8');

  const edgeZip = path.join(OUT_DIR, 'sellpilot-edge-v1.0.0.zip');
  createZipFromDirectory(edgeStageDir, edgeZip);
  fs.rmSync(edgeStageDir, { recursive: true, force: true });

  console.log(`Packaged Chrome Web Store zip: ${chromeZip} (${fs.statSync(chromeZip).size} bytes)`);
  console.log(`Packaged Microsoft Edge Add-ons zip: ${edgeZip} (${fs.statSync(edgeZip).size} bytes)`);
}

main();
