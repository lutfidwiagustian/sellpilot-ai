export function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 text-slate-800">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">
        Terms of Service — SellPilot AI
      </h1>
      <p className="mt-2 text-xs text-slate-500">Effective Date: December 15, 2026 (v1.0)</p>

      <div className="mt-8 space-y-7 text-sm leading-relaxed">
        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            1. Human-in-the-Loop Copilot Scope
          </h2>
          <p className="mt-2">
            SellPilot AI provides AI-assisted drafting for e-commerce product titles, tags,
            descriptions, and customer review replies. You remain in full editorial control:
            SellPilot AI never clicks publish, never auto-submits forms on your marketplace account,
            and never performs automated mass scraping. You are responsible for reviewing generated
            drafts for accuracy and compliance with Etsy, Shopee, or applicable marketplace policies
            before pasting them into your store.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            2. Free Quota, Paid Plans &amp; 1-Click Cancellation
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              <strong>Frictionless Trial &amp; Free Plan:</strong> New users receive 5 trial actions
              without registration, and up to 20 free actions per monthly cycle after signing in.
            </li>
            <li>
              <strong>Paid Subscriptions:</strong> Pro Indonesia (Rp79.000/month via Midtrans) and
              Pro Global ($12/month) / Shop ($24/month via Dodo Payments) unlock higher monthly
              action allowances and Gemini 3.1 Flash-Lite Pro mode.
            </li>
            <li>
              <strong>Transparent 1-Click Cancellation:</strong> You may cancel your plan at any
              time in 1 click without hidden retention hurdles or surprise annual renewals. Active
              access continues until the end of your current paid 30-day billing period.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            3. Acceptable Use &amp; Abuse Prevention
          </h2>
          <p className="mt-2">
            You agree not to reverse-engineer, automated-script, bypass device quota protections, or
            use SellPilot AI to generate deceptive, counterfeit, or unlawful product listings.
            Abusive automated burst traffic may be rate-limited or suspended to protect service
            reliability.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            4. Independent Product Disclaimer
          </h2>
          <p className="mt-2">
            SellPilot AI is an independent software product and is not affiliated with, endorsed by,
            or sponsored by Etsy, Inc., Shopee, Shopify, or Tokopedia. All trademarks belong to
            their respective owners.
          </p>
        </section>
      </div>
    </article>
  );
}
