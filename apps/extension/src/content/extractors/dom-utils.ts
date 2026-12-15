import { sanitizeDomText } from '@sellpilot/shared';

/**
 * Minimal duck-typed DOM interfaces so extractors run identically against
 * real browser `Document`/`Element` nodes and lightweight unit-test mock trees
 * without relying on `instanceof HTMLInputElement` globals.
 */
export interface QueryableNode {
  querySelector(selector: string): ElementLike | null;
  querySelectorAll(selector: string): ArrayLike<ElementLike>;
}

export interface ElementLike extends QueryableNode {
  readonly tagName: string;
  readonly id?: string;
  readonly textContent: string | null;
  readonly parentElement: ElementLike | null;
  getAttribute(name: string): string | null;
}

const NON_TEXT_INPUT_TYPES = new Set([
  'hidden',
  'checkbox',
  'radio',
  'submit',
  'button',
  'reset',
  'file',
  'image',
  'password',
  'range',
  'color'
]);

const BOUNDARY_ANCESTOR_TAGS = new Set(['FORM', 'MAIN', 'BODY', 'HTML']);

export type FieldControlMode = 'singleline' | 'multiline' | 'any';

const MODE_CONTROL_SELECTORS: Record<FieldControlMode, readonly string[]> = {
  singleline: [
    'input.eds-input__inner',
    'input.shopee-input__inner',
    '.eds-input__inner',
    '.shopee-input__inner',
    'input',
    'textarea',
    '[contenteditable="true"]',
    '[role="textbox"]'
  ],
  multiline: [
    'textarea.eds-input__inner',
    'textarea.shopee-input__inner',
    'textarea',
    '.ProseMirror',
    '.ql-editor',
    '[contenteditable="true"]',
    '[role="textbox"]',
    '.eds-input__inner',
    '.shopee-input__inner',
    'input'
  ],
  any: [
    '.eds-input__inner',
    '.shopee-input__inner',
    'textarea',
    'input',
    '.ProseMirror',
    '.ql-editor',
    '[contenteditable="true"]',
    '[role="textbox"]'
  ]
};

export function toArray<T>(list: ArrayLike<T>): T[] {
  const out: T[] = [];
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    if (item !== undefined) {
      out.push(item);
    }
  }
  return out;
}

export function isEligibleTextControl(el: ElementLike): boolean {
  const tag = el.tagName.toUpperCase();
  if (tag === 'INPUT') {
    const inputType = (el.getAttribute('type') ?? 'text').toLowerCase().trim();
    return !NON_TEXT_INPUT_TYPES.has(inputType);
  }
  return true;
}

export function readElementValue(el: ElementLike, maxChars: number): string {
  if (!isEligibleTextControl(el)) {
    return '';
  }

  const tag = el.tagName.toUpperCase();
  const maybeValue = (el as { value?: unknown }).value;

  if (tag === 'INPUT') {
    const raw = typeof maybeValue === 'string' ? maybeValue : (el.getAttribute('value') ?? '');
    return sanitizeDomText(raw, maxChars);
  }

  if (tag === 'TEXTAREA') {
    const raw = typeof maybeValue === 'string' ? maybeValue : (el.textContent ?? '');
    return sanitizeDomText(raw, maxChars);
  }

  if (typeof maybeValue === 'string' && maybeValue.trim().length > 0) {
    return sanitizeDomText(maybeValue, maxChars);
  }

  return sanitizeDomText(el.textContent ?? '', maxChars);
}

export function readFirstValue(
  root: QueryableNode,
  selectors: readonly string[],
  maxChars: number
): string {
  for (const sel of selectors) {
    const matches = toArray(root.querySelectorAll(sel));
    for (const el of matches) {
      const val = readElementValue(el, maxChars);
      if (val) return val;
    }
  }
  return '';
}

export function normalizeLabelText(raw: string): string {
  return sanitizeDomText(raw, 200)
    .replace(/\*/g, ' ')
    .replace(/\((required|wajib|optional|opsional)\)/gi, ' ')
    .replace(/[:：]+$/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function matchesAnyPattern(text: string, patterns: readonly RegExp[]): boolean {
  if (!text) return false;
  return patterns.some((pattern) => pattern.test(text));
}

export function findElementById(root: QueryableNode, targetId: string): ElementLike | null {
  const trimmed = targetId.trim();
  if (!trimmed) return null;

  const maybeDoc = root as { getElementById?: (id: string) => ElementLike | null };
  if (typeof maybeDoc.getElementById === 'function') {
    const found = maybeDoc.getElementById(trimmed);
    if (found) return found;
  }

  const escaped = trimmed.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return root.querySelector(`[id="${escaped}"]`);
}

function pickControlFromContainer(
  container: QueryableNode,
  mode: FieldControlMode,
  excludeEl?: ElementLike
): ElementLike | null {
  const selectors = MODE_CONTROL_SELECTORS[mode];
  let firstFallback: ElementLike | null = null;

  for (const sel of selectors) {
    const candidates = toArray(container.querySelectorAll(sel));
    for (const candidate of candidates) {
      if (candidate === excludeEl || !isEligibleTextControl(candidate)) continue;
      if (!firstFallback) {
        firstFallback = candidate;
      }
      if (readElementValue(candidate, 200).length > 0) {
        return candidate;
      }
    }
  }

  return firstFallback;
}

/**
 * Discovers a form control associated with a human-visible `<label>` (or marketplace
 * form-item label element / `aria-label` / `aria-labelledby`) matching `labelPatterns`.
 */
export function findControlByLabel(
  root: QueryableNode,
  labelPatterns: readonly RegExp[],
  mode: FieldControlMode = 'any'
): ElementLike | null {
  const labelSelectors = [
    'label',
    '.eds-form-item__label',
    '.shopee-form-item__label',
    '.product-edit-form-item-label',
    '.wt-label',
    '[data-testid*="label"]'
  ];

  for (const labelSel of labelSelectors) {
    const labels = toArray(root.querySelectorAll(labelSel));
    for (const labelEl of labels) {
      const normalized = normalizeLabelText(labelEl.textContent ?? '');
      if (!matchesAnyPattern(normalized, labelPatterns)) continue;

      // 1. Explicit `for="input-id"` association
      const forId = labelEl.getAttribute('for');
      if (forId) {
        const linked = findElementById(root, forId);
        if (linked) {
          if (
            linked.tagName.toUpperCase() === 'INPUT' ||
            linked.tagName.toUpperCase() === 'TEXTAREA' ||
            linked.getAttribute('contenteditable') === 'true'
          ) {
            return linked;
          }
          const nestedInLinked = pickControlFromContainer(linked, mode);
          if (nestedInLinked) return nestedInLinked;
        }
      }

      // 2. Control nested directly inside `<label>`
      const nested = pickControlFromContainer(labelEl, mode, labelEl);
      if (nested) return nested;

      // 3. Walk up field wrapper ancestors (e.g. `.eds-form-item`, `.wt-form__field`)
      let ancestor = labelEl.parentElement;
      for (let depth = 0; depth < 4 && ancestor; depth += 1) {
        const ancestorTag = ancestor.tagName.toUpperCase();
        if (BOUNDARY_ANCESTOR_TAGS.has(ancestorTag)) break;

        // Avoid climbing into a wide multi-field section with many unrelated labels
        const siblingLabels = toArray(ancestor.querySelectorAll('label, .eds-form-item__label, .shopee-form-item__label'));
        if (siblingLabels.length > 2) break;

        const control = pickControlFromContainer(ancestor, mode, labelEl);
        if (control) return control;

        ancestor = ancestor.parentElement;
      }
    }
  }

  // 4. Fallback: check `aria-label` and `aria-labelledby` directly on controls
  for (const sel of MODE_CONTROL_SELECTORS[mode]) {
    const controls = toArray(root.querySelectorAll(sel));
    for (const ctrl of controls) {
      if (!isEligibleTextControl(ctrl)) continue;

      const ariaLabel = normalizeLabelText(ctrl.getAttribute('aria-label') ?? '');
      if (matchesAnyPattern(ariaLabel, labelPatterns)) {
        return ctrl;
      }

      const labelledBy = ctrl.getAttribute('aria-labelledby');
      if (labelledBy) {
        for (const idPart of labelledBy.split(/\s+/)) {
          const refEl = findElementById(root, idPart);
          if (refEl && matchesAnyPattern(normalizeLabelText(refEl.textContent ?? ''), labelPatterns)) {
            return ctrl;
          }
        }
      }
    }
  }

  return null;
}

export function readValueByLabel(
  root: QueryableNode,
  labelPatterns: readonly RegExp[],
  maxChars: number,
  mode: FieldControlMode = 'any'
): string {
  const control = findControlByLabel(root, labelPatterns, mode);
  if (!control) return '';
  return readElementValue(control, maxChars);
}

export function findFieldContainerByLabel(
  root: QueryableNode,
  labelPatterns: readonly RegExp[]
): ElementLike | null {
  const labels = toArray(
    root.querySelectorAll('label, .eds-form-item__label, .shopee-form-item__label, .wt-label')
  );
  for (const labelEl of labels) {
    const normalized = normalizeLabelText(labelEl.textContent ?? '');
    if (!matchesAnyPattern(normalized, labelPatterns)) continue;

    let ancestor = labelEl.parentElement;
    for (let depth = 0; depth < 3 && ancestor; depth += 1) {
      if (BOUNDARY_ANCESTOR_TAGS.has(ancestor.tagName.toUpperCase())) break;
      const siblingLabels = toArray(ancestor.querySelectorAll('label'));
      if (siblingLabels.length <= 2) {
        return ancestor;
      }
      ancestor = ancestor.parentElement;
    }
  }
  return null;
}

export function readTagList(
  root: QueryableNode,
  selectors: readonly string[],
  maxTagChars = 35,
  maxCount = 15
): string[] {
  const collected: string[] = [];
  const seen = new Set<string>();

  const pushTag = (raw: string) => {
    const clean = sanitizeDomText(raw, maxTagChars + 5)
      .replace(/[×✕]$/g, '')
      .replace(/\n/g, ' ')
      .trim();
    if (clean && clean.length <= maxTagChars && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      collected.push(clean);
    }
  };

  for (const sel of selectors) {
    const nodes = toArray(root.querySelectorAll(sel));
    for (const node of nodes) {
      const raw =
        node.tagName.toUpperCase() === 'INPUT'
          ? readElementValue(node, maxTagChars + 5)
          : (node.textContent ?? '');
      pushTag(raw);
    }
    if (collected.length > 0) break;
  }

  return collected.slice(0, maxCount);
}

export function findFirstScopedContainer(
  root: QueryableNode,
  containerSelectors: readonly string[]
): QueryableNode {
  for (const sel of containerSelectors) {
    const match = root.querySelector(sel);
    if (match) return match;
  }
  return root;
}

export function parseStarRating(
  scope: QueryableNode,
  options: {
    valueSelectors: readonly string[];
    filledStarSelectors: readonly string[];
    defaultRating?: number;
  }
): number {
  const fallback = options.defaultRating ?? 5;

  for (const sel of options.valueSelectors) {
    const nodes = toArray(scope.querySelectorAll(sel));
    for (const node of nodes) {
      if (node.tagName.toUpperCase() === 'INPUT') {
        const val = readElementValue(node, 10);
        const parsed = Number.parseInt(val, 10);
        if (parsed >= 1 && parsed <= 5) return parsed;
      }

      const attrCandidates = [
        node.getAttribute('data-stars'),
        node.getAttribute('data-rating'),
        node.getAttribute('aria-label'),
        node.getAttribute('title')
      ];
      for (const candidate of attrCandidates) {
        if (!candidate) continue;
        const match = /\b([1-5])(?:\.\d+)?\b/.exec(candidate);
        if (match?.[1]) {
          const parsed = Number.parseInt(match[1], 10);
          if (parsed >= 1 && parsed <= 5) return parsed;
        }
      }
    }
  }

  for (const starSel of options.filledStarSelectors) {
    const stars = toArray(scope.querySelectorAll(starSel));
    if (stars.length >= 1 && stars.length <= 5) {
      return stars.length;
    }
  }

  return fallback;
}
