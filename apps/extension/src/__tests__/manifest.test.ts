import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALLOWED_MANIFEST_HOST_PERMISSIONS,
  ALLOWED_MANIFEST_PERMISSIONS
} from '@sellpilot/shared';

describe('Chrome & Edge Manifest V3 strict compliance', () => {
  const manifestPath = resolve(__dirname, '../../manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8')) as {
    manifest_version: number;
    name: string;
    permissions: string[];
    host_permissions: string[];
    content_security_policy?: { extension_pages?: string };
    side_panel?: { default_path?: string };
  };

  it('uses Manifest V3, chrome.sidePanel, and avoids the word Official in store name', () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.side_panel?.default_path).toBe('sidepanel.html');
    expect(manifest.name.toLowerCase()).not.toContain('official');
  });

  it('enforces strict least-privilege permissions and marketplace-only host_permissions', () => {
    expect(manifest.permissions).toEqual([...ALLOWED_MANIFEST_PERMISSIONS]);
    expect(manifest.permissions).not.toContain('tabs');
    expect(manifest.permissions).not.toContain('cookies');
    expect(manifest.permissions).not.toContain('webRequest');
    expect(manifest.host_permissions).toEqual([...ALLOWED_MANIFEST_HOST_PERMISSIONS]);
    expect(manifest.host_permissions).not.toContain('<all_urls>');
  });

  it('enforces self-only CSP with zero remote code or unsafe-eval', () => {
    const csp = manifest.content_security_policy?.extension_pages ?? '';
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).not.toContain('http://');
    expect(csp).not.toContain('https://');
  });
});
