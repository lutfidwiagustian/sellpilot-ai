import {
  ALLOWED_MANIFEST_HOST_PERMISSIONS,
  ALLOWED_MANIFEST_PERMISSIONS
} from '@sellpilot/shared';

export function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 text-slate-800">
      <span className="inline-block rounded border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
        100% Synchronized with Extension manifest.json · Chrome Web Store &amp; UU PDP Compliant
      </span>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
        Privacy Policy — SellPilot AI
      </h1>
      <p className="mt-2 text-xs text-slate-500">Effective Date: December 15, 2026 (v1.0)</p>

      <div className="mt-8 space-y-8 text-sm leading-relaxed">
        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            1. Core Privacy Commitment (User-Initiated Only)
          </h2>
          <p className="mt-2">
            SellPilot AI is a human-in-the-loop browser Side Panel copilot for e-commerce sellers.{' '}
            <strong>
              The extension ONLY reads product title, description, tags, or buyer review text on
              your active marketplace tab when you explicitly click an action button inside the
              SellPilot AI Side Panel.
            </strong>{' '}
            SellPilot AI never scans tabs in the background, never collects your general web
            browsing history, and never sells user data to third parties.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            2. Exact Browser Permissions Disclosure (Synced with manifest.json)
          </h2>
          <p className="mt-2">
            In strict compliance with Chrome Web Store &amp; Microsoft Edge Add-ons Least Privilege
            policies, our Manifest V3 declaration requests only the following permissions:
          </p>

          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Manifest Key</th>
                  <th className="px-3 py-2.5 font-semibold">Exact Value</th>
                  <th className="px-3 py-2.5 font-semibold">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {ALLOWED_MANIFEST_PERMISSIONS.map((perm) => (
                  <tr key={perm}>
                    <td className="px-3 py-2 font-mono text-slate-700">permissions</td>
                    <td className="px-3 py-2 font-mono font-semibold text-slate-900">{perm}</td>
                    <td className="px-3 py-2 text-slate-600">
                      {perm === 'activeTab' &&
                        'Allows reading listing/review text from the currently open tab only after an explicit user click.'}
                      {perm === 'sidePanel' &&
                        'Renders the SellPilot AI copilot workspace inside the browser Side Panel.'}
                      {perm === 'storage' &&
                        'Stores anonymous trial device identifier, session token, and quota counter locally via chrome.storage.local.'}
                    </td>
                  </tr>
                ))}
                {ALLOWED_MANIFEST_HOST_PERMISSIONS.map((host) => (
                  <tr key={host}>
                    <td className="px-3 py-2 font-mono text-slate-700">host_permissions</td>
                    <td className="px-3 py-2 font-mono font-semibold text-slate-900">{host}</td>
                    <td className="px-3 py-2 text-slate-600">
                      Restricts content-script availability exclusively to supported seller
                      marketplaces (no &lt;all_urls&gt; access).
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            3. Data We Process &amp; Encryption
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              <strong>User-Submitted Listing &amp; Review Context:</strong> Sanitized product text
              or buyer review text transmitted over encrypted <strong>HTTPS (TLS 1.2+)</strong> to
              our Cloudflare Workers API solely to generate your requested SEO or reply output.
            </li>
            <li>
              <strong>Paid Tier-1 AI Inference (Zero Model Training):</strong> Production AI
              requests are processed via paid Google Gemini API Tier 1 endpoints, where submitted
              merchant and review prompts are not used to train public foundation models.
            </li>
            <li>
              <strong>Quota &amp; Billing Metadata:</strong> Anonymous trial usage uses a salted
              SHA-256 hash (<code>device_hash</code>) stored in Cloudflare D1. Registered accounts
              store email address, subscription plan status, and token counts—never raw credit card
              numbers (payments are handled directly by Midtrans for IDR and Dodo Payments MoR for
              USD).
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            4. Chrome Web Store Limited Use &amp; Indonesia UU PDP (PP 33/2026) Compliance
          </h2>
          <p className="mt-2">
            The use of information received from Google and browser APIs adheres strictly to the
            Chrome Web Store User Data Policy, including the <strong>Limited Use</strong>{' '}
            requirements. In accordance with Indonesia&apos;s Personal Data Protection Law (
            <em>UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi &amp; PP 33/2026</em>), you
            have the right to access, correct, export, or request permanent deletion of your
            account and Brand Voice profile at any time by contacting{' '}
            <span className="font-mono text-slate-900">privacy@sellpilot.ai</span>.
          </p>
        </section>
      </div>
    </article>
  );
}
