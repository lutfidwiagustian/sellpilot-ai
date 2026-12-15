import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ElementLike, QueryableNode } from '../content/extractors/dom-utils.js';
import { extractEtsyListing, extractEtsyReview } from '../content/extractors/etsy.js';
import { extractShopeeListing, extractShopeeReview } from '../content/extractors/shopee.js';

const VOID_TAGS = new Set(['INPUT', 'IMG', 'BR', 'HR', 'META', 'LINK']);

interface AttrFilter {
  name: string;
  op: 'exists' | '=' | '*=' | '^=';
  val: string;
  caseInsensitive: boolean;
}

interface CompoundSelector {
  tag: string | null;
  id: string | null;
  classes: string[];
  attrs: AttrFilter[];
}

function parseCompoundSelector(token: string): CompoundSelector {
  let rest = token.trim();
  const attrs: AttrFilter[] = [];

  rest = rest.replace(/\[([^\]]+)\]/g, (_full, inner: string) => {
    const trimmed = inner.trim();
    const match = /^([a-zA-Z0-9_:-]+)(?:\s*(\*=|\^=|=)\s*(?:"([^"]*)"|'([^']*)'|([^\s\]]+))(?:\s+([iI]))?)?$/.exec(
      trimmed
    );
    if (match) {
      const name = (match[1] ?? '').toLowerCase();
      const rawOp = match[2];
      const val = match[3] ?? match[4] ?? match[5] ?? '';
      const ci = Boolean(match[6]);
      attrs.push({
        name,
        op: rawOp === '*=' ? '*=' : rawOp === '^=' ? '^=' : rawOp === '=' ? '=' : 'exists',
        val,
        caseInsensitive: ci
      });
    }
    return '';
  });

  let id: string | null = null;
  rest = rest.replace(/#([a-zA-Z0-9_-]+)/g, (_f, captured: string) => {
    id = captured;
    return '';
  });

  const classes: string[] = [];
  rest = rest.replace(/\.([a-zA-Z0-9_-]+)/g, (_f, captured: string) => {
    classes.push(captured);
    return '';
  });

  const tag = rest.trim() ? rest.trim().toUpperCase() : null;
  return { tag, id, classes, attrs };
}

class MockElement implements ElementLike {
  public readonly tagName: string;
  public parentElement: MockElement | null = null;
  public readonly children: MockElement[] = [];
  public value?: string;
  private readonly attributes = new Map<string, string>();
  private readonly textSegments: Array<string | MockElement> = [];

  constructor(tagName: string, attrs: Record<string, string> = {}) {
    this.tagName = tagName.toUpperCase();
    for (const [k, v] of Object.entries(attrs)) {
      this.attributes.set(k.toLowerCase(), v);
    }
    if (this.tagName === 'INPUT' && attrs.value !== undefined) {
      this.value = attrs.value;
    }
  }

  get id(): string {
    return this.attributes.get('id') ?? '';
  }

  get classListSet(): Set<string> {
    const raw = this.attributes.get('class') ?? '';
    return new Set(raw.split(/\s+/).filter(Boolean));
  }

  get textContent(): string {
    return this.textSegments
      .map((seg) => (typeof seg === 'string' ? seg : seg.textContent))
      .join('');
  }

  appendText(text: string): void {
    this.textSegments.push(text);
    if (this.tagName === 'TEXTAREA') {
      this.value = this.textContent;
    }
  }

  appendChild(child: MockElement): void {
    child.parentElement = this;
    this.children.push(child);
    this.textSegments.push(child);
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name.toLowerCase()) ?? null;
  }

  matchesCompound(sel: CompoundSelector): boolean {
    if (sel.tag && this.tagName !== sel.tag) return false;
    if (sel.id && this.id !== sel.id) return false;

    if (sel.classes.length > 0) {
      const cls = this.classListSet;
      for (const c of sel.classes) {
        if (!cls.has(c)) return false;
      }
    }

    for (const attr of sel.attrs) {
      const actual = this.getAttribute(attr.name);
      if (actual === null) return false;
      if (attr.op === 'exists') continue;

      const lhs = attr.caseInsensitive ? actual.toLowerCase() : actual;
      const rhs = attr.caseInsensitive ? attr.val.toLowerCase() : attr.val;

      if (attr.op === '=' && lhs !== rhs) return false;
      if (attr.op === '*=' && !lhs.includes(rhs)) return false;
      if (attr.op === '^=' && !lhs.startsWith(rhs)) return false;
    }

    return true;
  }

  matchesChain(chain: CompoundSelector[], boundaryRoot: MockElement): boolean {
    const last = chain[chain.length - 1];
    if (!last || !this.matchesCompound(last)) return false;

    let current: MockElement | null = this.parentElement;
    for (let idx = chain.length - 2; idx >= 0; idx -= 1) {
      const target = chain[idx];
      if (!target) return false;
      let matchedAncestor: MockElement | null = null;
      while (current) {
        if (current.matchesCompound(target)) {
          matchedAncestor = current;
          break;
        }
        if (current === boundaryRoot) break;
        current = current.parentElement;
      }
      if (!matchedAncestor) return false;
      current = matchedAncestor === boundaryRoot ? null : matchedAncestor.parentElement;
    }

    return true;
  }

  private collectDescendants(acc: MockElement[]): void {
    for (const child of this.children) {
      acc.push(child);
      child.collectDescendants(acc);
    }
  }

  querySelectorAll(selectorGroup: string): MockElement[] {
    const branches = splitSelectorBranches(selectorGroup).map((branch) =>
      splitCombinatorTokens(branch).map(parseCompoundSelector)
    );
    const descendants: MockElement[] = [];
    this.collectDescendants(descendants);

    return descendants.filter((el) =>
      branches.some((chain) => chain.length > 0 && el.matchesChain(chain, this))
    );
  }

  querySelector(selectorGroup: string): MockElement | null {
    return this.querySelectorAll(selectorGroup)[0] ?? null;
  }
}

function splitSelectorBranches(selectorGroup: string): string[] {
  const branches: string[] = [];
  let current = '';
  let bracketDepth = 0;

  for (const ch of selectorGroup) {
    if (ch === '[') bracketDepth += 1;
    if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    if (ch === ',' && bracketDepth === 0) {
      if (current.trim()) branches.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) branches.push(current.trim());
  return branches;
}

function splitCombinatorTokens(branch: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let bracketDepth = 0;

  for (const ch of branch) {
    if (ch === '[') bracketDepth += 1;
    if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    if (/\s/.test(ch) && bracketDepth === 0) {
      if (current.trim()) {
        tokens.push(current.trim());
        current = '';
      }
    } else {
      current += ch;
    }
  }
  if (current.trim()) tokens.push(current.trim());
  return tokens;
}

function parseAttributes(rawAttrs: string): Record<string, string> {
  const out: Record<string, string> = {};
  const attrRegex = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const key = match[1];
    if (!key) continue;
    const val = match[2] ?? match[3] ?? match[4] ?? '';
    out[key] = val;
  }
  return out;
}

function createDomFixture(html: string): QueryableNode {
  const root = new MockElement('BODY');
  const stack: MockElement[] = [root];
  const tagRegex = /<\/?([a-zA-Z0-9-]+)([^>]*)>/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(html)) !== null) {
    const textBefore = html.slice(lastIndex, match.index);
    if (textBefore) {
      stack[stack.length - 1]?.appendText(textBefore);
    }

    const fullMatch = match[0];
    const tagName = (match[1] ?? '').toUpperCase();
    const attrPart = match[2] ?? '';
    const isClosing = fullMatch.startsWith('</');
    const isSelfClosing = fullMatch.endsWith('/>') || VOID_TAGS.has(tagName);

    if (isClosing) {
      if (stack.length > 1) {
        stack.pop();
      }
    } else {
      const cleanedAttrs = attrPart.replace(/\/\s*$/, '');
      const el = new MockElement(tagName, parseAttributes(cleanedAttrs));
      stack[stack.length - 1]?.appendChild(el);
      if (!isSelfClosing) {
        stack.push(el);
      }
    }

    lastIndex = tagRegex.lastIndex;
  }

  const trailing = html.slice(lastIndex);
  if (trailing) {
    stack[stack.length - 1]?.appendText(trailing);
  }

  return root;
}

describe('User-initiated content script & resilient 2026 DOM extractors', () => {
  it('keeps src/content/index.ts 100% user-initiated with zero background scanning or MutationObservers', () => {
    const contentEntryPath = resolve(__dirname, '../content/index.ts');
    const rawSource = readFileSync(contentEntryPath, 'utf-8');
    const executableCode = rawSource
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');

    expect(executableCode).toContain('SELLPILOT_EXTRACT_PAGE_CONTEXT');
    expect(executableCode).not.toContain('new MutationObserver');
    expect(executableCode).not.toContain('setInterval(');
    expect(executableCode).not.toContain('fetch(');
    expect(executableCode).not.toContain('XMLHttpRequest');
  });

  it('extracts Etsy listing fields via standard selectors and strips control/HTML noise', () => {
    const dom = createDomFixture(`
      <main>
        <input name="title" value="Personalized Leather Wallet for Men - Custom Engraved Gift" />
        <textarea name="description">Full-grain vegetable tanned leather.
Hand-stitched saddle seam with 6 card slots.</textarea>
        <div data-field="tags">
          <span class="wt-tag">leather wallet ×</span>
          <span class="wt-tag">mens gift</span>
          <span class="wt-tag">custom engraved</span>
        </div>
        <div data-field="taxonomy_id">
          <span class="wt-text-body-01">Accessories &gt; Wallets &amp; Money Clips</span>
        </div>
      </main>
    `);

    const listing = extractEtsyListing(dom);
    expect(listing).not.toBeNull();
    expect(listing?.platform).toBe('etsy');
    expect(listing?.title).toBe('Personalized Leather Wallet for Men - Custom Engraved Gift');
    expect(listing?.description).toContain('Full-grain vegetable tanned leather.');
    expect(listing?.tags).toEqual(['leather wallet', 'mens gift', 'custom engraved']);
    expect(listing?.categoryHint).toContain('Wallets');
  });

  it('discovers Etsy 2026 listing fields via <label> associations when static selectors change', () => {
    const dom = createDomFixture(`
      <form>
        <div class="wt-form__field">
          <label for="dyn-etsy-title-2026">Listing title *</label>
          <input id="dyn-etsy-title-2026" type="text" value="Minimalist Ceramic Matcha Bowl with Spout" />
        </div>
        <div class="wt-form__field">
          <label>Description (Required)</label>
          <div contenteditable="true" role="textbox">Wheel-thrown stoneware matcha chawan with lead-free glaze.</div>
        </div>
        <div class="wt-form__field">
          <label>Tags</label>
          <ul>
            <li data-tag-chip="true">matcha bowl</li>
            <li data-tag-chip="true">ceramic chawan</li>
          </ul>
        </div>
      </form>
    `);

    const listing = extractEtsyListing(dom);
    expect(listing).not.toBeNull();
    expect(listing?.title).toBe('Minimalist Ceramic Matcha Bowl with Spout');
    expect(listing?.description).toBe(
      'Wheel-thrown stoneware matcha chawan with lead-free glaze.'
    );
    expect(listing?.tags).toEqual(['matcha bowl', 'ceramic chawan']);
  });

  it('extracts Etsy buyer review card including star rating, reviewer name, and listing title', () => {
    const dom = createDomFixture(`
      <section data-review-region="true">
        <div aria-label="2 out of 5 stars"></div>
        <span data-reviewer-name="true">Claire M.</span>
        <span data-listing-title="true">Linen Apron Cross Back</span>
        <p data-review-text="true">Fabric is soft, but shipping took 10 days longer than promised.</p>
      </section>
    `);

    const review = extractEtsyReview(dom);
    expect(review).toEqual({
      platform: 'etsy',
      rating: 2,
      reviewText: 'Fabric is soft, but shipping took 10 days longer than promised.',
      buyerName: 'Claire M.',
      productTitle: 'Linen Apron Cross Back'
    });
  });

  it('discovers Shopee Seller Centre Nama Produk & Deskripsi Produk via label + eds-input__inner / contenteditable', () => {
    const dom = createDomFixture(`
      <div class="shopee-product-editor">
        <div class="eds-form-item">
          <label class="eds-form-item__label">Nama Produk *</label>
          <div class="eds-input">
            <input type="text" class="eds-input__inner" value="Kemeja Flanel Pria Lengan Panjang Cotton Premium" />
          </div>
        </div>
        <div class="eds-form-item">
          <label class="eds-form-item__label">Kategori</label>
          <span class="eds-cascader__label">Pakaian Pria &gt; Atasan &gt; Kemeja</span>
        </div>
        <div class="eds-form-item">
          <label class="eds-form-item__label">Deskripsi Produk (Wajib)</label>
          <div class="eds-rich-editor">
            <div contenteditable="true">Bahan cotton flanel tebal adem, jahitan rapi ukuran M L XL XXL.</div>
          </div>
        </div>
      </div>
    `);

    const listing = extractShopeeListing(dom);
    expect(listing).not.toBeNull();
    expect(listing?.platform).toBe('shopee');
    expect(listing?.title).toBe('Kemeja Flanel Pria Lengan Panjang Cotton Premium');
    expect(listing?.description).toBe(
      'Bahan cotton flanel tebal adem, jahitan rapi ukuran M L XL XXL.'
    );
    expect(listing?.categoryHint).toContain('Kemeja');
  });

  it('scopes Shopee review extraction to the first review card so multi-card pages report exact star count', () => {
    const dom = createDomFixture(`
      <div class="review-list">
        <div class="rating-reply-item">
          <div class="stars">
            <i class="eds-icon--star-filled"></i>
            <i class="eds-icon--star-filled"></i>
          </div>
          <span class="rating-reply-item__buyer-name">budi_santoso99</span>
          <span class="rating-reply-item__product-name">Botol Tumbler Stainless 750ml</span>
          <div class="rating-reply-item__comment">Kardus agak penyok saat sampai, tolong packing bubble wrap ditambah kak.</div>
        </div>
        <div class="rating-reply-item">
          <div class="stars">
            <i class="eds-icon--star-filled"></i>
            <i class="eds-icon--star-filled"></i>
            <i class="eds-icon--star-filled"></i>
            <i class="eds-icon--star-filled"></i>
            <i class="eds-icon--star-filled"></i>
          </div>
          <span class="rating-reply-item__buyer-name">siti_aisyah</span>
          <div class="rating-reply-item__comment">Mantap cepat sampai!</div>
        </div>
      </div>
    `);

    const review = extractShopeeReview(dom);
    expect(review).toEqual({
      platform: 'shopee',
      rating: 2,
      reviewText: 'Kardus agak penyok saat sampai, tolong packing bubble wrap ditambah kak.',
      buyerName: 'budi_santoso99',
      productTitle: 'Botol Tumbler Stainless 750ml'
    });
  });

  it('returns null gracefully when active tab has no listing or review fields', () => {
    const emptyDom = createDomFixture('<div class="dashboard-overview"><h1>Welcome Seller</h1></div>');
    expect(extractEtsyListing(emptyDom)).toBeNull();
    expect(extractEtsyReview(emptyDom)).toBeNull();
    expect(extractShopeeListing(emptyDom)).toBeNull();
    expect(extractShopeeReview(emptyDom)).toBeNull();
  });
});
