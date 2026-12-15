import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const wranglerBin = require.resolve('wrangler/bin/wrangler.js');

const xdgConfigHome = path.resolve('.wrangler/xdg_config');
const logDir = path.resolve('.wrangler/logs');
fs.mkdirSync(path.join(xdgConfigHome, '.wrangler', 'registry'), { recursive: true });
fs.mkdirSync(logDir, { recursive: true });

const result = spawnSync(process.execPath, [wranglerBin, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: {
    ...process.env,
    XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME || xdgConfigHome,
    WRANGLER_LOG_PATH: process.env.WRANGLER_LOG_PATH || logDir
  }
});

process.exit(result.status ?? 1);
