import { QWILL_PRODUCTS_META, getProductMetaByIndex } from '../data/qwillProductsMeta';

export const HS_HEIGHT_FACTOR = 0.84;

export interface ArcSlot {
  dx: number;
  dy: number;
  h: number;
  rz: number;
  ry: number;
  z: number;
  op: number;
}

export interface PackScreenState {
  x: number;
  y: number;
  h: number;
  rz: number;
  ry: number;
  rx: number;
  z: number;
  op: number;
  sx: number;
  sy: number;
  shadow: number;
}

export interface CartSingleItem {
  productIndex: number;
  variantId: number;
  quantity: number;
}

export interface CartBoxItem {
  id: string;
  productIndices: [number, number, number];
  variantIds: [number, number, number];
  quantity: number;
}

const ARC_TABLE: readonly [number, number, number, number, number][] = [
  [0, 0, 430, 0, 0],
  [245, 24, 330, 4, 16],
  [452, 44, 312, 8, 26],
  [660, 80, 296, 12, 34],
  [860, 118, 280, 15, 40],
];

export function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function sineEaseInOut(t: number): number {
  const c = clamp(t, 0, 1);
  if (c === 0) return 0;
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

/**
 * Solves a CSS-style cubic-bezier(x1, y1, x2, y2) for a normalized time t in [0, 1].
 */
export function solveCubicBezier(
  t: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;

  const sampleX = (u: number) =>
    3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
  const sampleDX = (u: number) =>
    3 * (1 - u) * (1 - u) * x1 +
    6 * (1 - u) * u * (x2 - x1) +
    3 * u * u * (1 - x2);
  const sampleY = (u: number) =>
    3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;

  let u = t;
  for (let i = 0; i < 6; i++) {
    const err = sampleX(u) - t;
    const dx = sampleDX(u);
    if (Math.abs(err) < 1e-5) break;
    if (Math.abs(dx) < 1e-6) break;
    u = clamp(u - err / dx, 0, 1);
  }
  // Bisection safeguard
  let lo = 0;
  let hi = 1;
  if (Math.abs(sampleX(u) - t) > 1e-4) {
    u = t;
    for (let i = 0; i < 12; i++) {
      const x = sampleX(u);
      if (Math.abs(x - t) < 1e-5) break;
      if (t > x) lo = u;
      else hi = u;
      u = (lo + hi) * 0.5;
    }
  }
  return sampleY(u);
}

/**
 * §6 Hero arc slot interpolation for offset k from center.
 */
export function getArcSlot(k: number, u: number, xSpread = 1): ArcSlot {
  const sgn = k < 0 ? -1 : 1;
  const ak = Math.min(4, Math.abs(k));
  const i0 = Math.min(3, Math.floor(ak));
  const f = ak - i0;
  const a = ARC_TABLE[i0];
  const b = ARC_TABLE[i0 + 1];

  const dx = lerp(a[0], b[0], f) * sgn * u * xSpread;
  const dy = lerp(a[1], b[1], f) * u;
  const h = lerp(a[2], b[2], f) * u * HS_HEIGHT_FACTOR;
  const rz = lerp(a[3], b[3], f) * sgn;
  const ry = lerp(a[4], b[4], f) * sgn;
  const z = -ak * 34 * u;
  const op = ak <= 3.3 ? 1 : clamp(1 - (ak - 3.3) / 0.6, 0, 1);

  return { dx, dy, h, rz, ry, z, op };
}

/**
 * §8 Section 2 scroll mapping: 4 discrete steps across p in [0, 0.76) + storm q in [0.76, 1].
 */
export function mapInsideScroll(
  sectionTop: number,
  sectionHeight: number,
  vh: number
): { p: number; step: number; q: number } {
  const denom = Math.max(1, sectionHeight - vh);
  const p = clamp(-sectionTop / denom, 0, 1);
  const step = Math.floor(Math.min(p, 0.759) / 0.19);
  const q = clamp((p - 0.76) / 0.24, 0, 1);
  return { p, step, q };
}

export function getStepTargetAngle(step: number): number {
  const angles = [0, 180, 360, 720];
  return angles[clamp(Math.round(step), 0, 3)] ?? 0;
}

export function getFlipDurationMs(deltaDeg: number): number {
  const halfTurns = clamp(Math.abs(deltaDeg) / 180, 0.4, 2);
  return 720 * halfTurns;
}

export function computeTravellerState(
  A: PackScreenState,
  B: PackScreenState,
  C: PackScreenState,
  p1: number,
  p3: number
): PackScreenState {
  const t1 = sineEaseInOut(clamp(p1, 0, 1));
  const t3 = sineEaseInOut(clamp(p3, 0, 1));

  const lerpState = (s0: PackScreenState, s1: PackScreenState, t: number): PackScreenState => ({
    x: lerp(s0.x, s1.x, t),
    y: lerp(s0.y, s1.y, t),
    h: lerp(s0.h, s1.h, t),
    rz: lerp(s0.rz, s1.rz, t),
    ry: lerp(s0.ry, s1.ry, t),
    rx: lerp(s0.rx, s1.rx, t),
    z: lerp(s0.z, s1.z, t),
    op: lerp(s0.op, s1.op, t),
    sx: lerp(s0.sx, s1.sx, t),
    sy: lerp(s0.sy, s1.sy, t),
    shadow: lerp(s0.shadow, s1.shadow, t),
  });

  let state = A;
  if (t1 > 0) state = lerpState(state, B, t1);
  if (t3 > 0) state = lerpState(state, C, t3);
  return state;
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(minorUnits: number): string {
  return inrFormatter.format(minorUnits / 100);
}

export function computeBoxTotalMinor(productIndices: readonly (number | null)[]): number {
  return productIndices.reduce<number>((sum, idx) => {
    if (idx === null || idx === undefined) return sum;
    const p = getProductMetaByIndex(idx);
    const v = p.variants[0];
    return sum + (v ? v.priceMinor : 0);
  }, 0);
}

export function computeBasketTotals(
  singleItems: readonly CartSingleItem[],
  boxes: readonly CartBoxItem[]
): { badgeCount: number; subtotalMinor: number } {
  let badgeCount = 0;
  let subtotalMinor = 0;

  for (const item of singleItems) {
    const p = getProductMetaByIndex(item.productIndex);
    const variant = p.variants.find((v) => v.id === item.variantId) ?? p.variants[0];
    if (!variant) continue;
    badgeCount += item.quantity;
    subtotalMinor += variant.priceMinor * item.quantity;
  }

  for (const box of boxes) {
    badgeCount += box.quantity;
    let boxUnitMinor = 0;
    for (let i = 0; i < 3; i++) {
      const p = getProductMetaByIndex(box.productIndices[i]);
      const variant = p.variants.find((v) => v.id === box.variantIds[i]) ?? p.variants[0];
      if (variant) boxUnitMinor += variant.priceMinor;
    }
    subtotalMinor += boxUnitMinor * box.quantity;
  }

  return { badgeCount, subtotalMinor };
}

/**
 * Combines every quantity by verified Shopify variant ID for Qwill's live cart permalink.
 */
export function buildShopifyCartPermalink(
  singleItems: readonly CartSingleItem[],
  boxes: readonly CartBoxItem[]
): string | null {
  const qtyByVariant = new Map<number, number>();

  for (const item of singleItems) {
    if (item.variantId > 0 && item.quantity > 0) {
      qtyByVariant.set(item.variantId, (qtyByVariant.get(item.variantId) ?? 0) + item.quantity);
    }
  }

  for (const box of boxes) {
    if (box.quantity <= 0) continue;
    for (const vid of box.variantIds) {
      if (vid > 0) {
        qtyByVariant.set(vid, (qtyByVariant.get(vid) ?? 0) + box.quantity);
      }
    }
  }

  if (qtyByVariant.size === 0) return null;
  const pairs = Array.from(qtyByVariant.entries()).map(([vid, qty]) => `${vid}:${qty}`);
  return `https://qwill.co.in/cart/${pairs.join(',')}`;
}

export function sanitizeCartSingleItems(raw: unknown): CartSingleItem[] {
  if (!Array.isArray(raw)) return [];
  const valid: CartSingleItem[] = [];
  for (const entry of raw.slice(0, 20)) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const productIndex = Number(rec.productIndex);
    const variantId = Number(rec.variantId);
    const quantity = Number(rec.quantity);
    if (
      Number.isInteger(productIndex) &&
      productIndex >= 0 &&
      productIndex < QWILL_PRODUCTS_META.length &&
      Number.isInteger(variantId) &&
      variantId > 0 &&
      Number.isInteger(quantity) &&
      quantity >= 1 &&
      quantity <= 99
    ) {
      valid.push({ productIndex, variantId, quantity });
    }
  }
  return valid;
}

export function sanitizeCartBoxes(raw: unknown): CartBoxItem[] {
  if (!Array.isArray(raw)) return [];
  const valid: CartBoxItem[] = [];
  for (const entry of raw.slice(0, 20)) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.slice(0, 64) : '';
    const quantity = Number(rec.quantity);
    const pIdx = Array.isArray(rec.productIndices) ? rec.productIndices.map(Number) : [];
    const vIds = Array.isArray(rec.variantIds) ? rec.variantIds.map(Number) : [];
    if (
      id.length > 0 &&
      pIdx.length === 3 &&
      vIds.length === 3 &&
      pIdx.every((i) => Number.isInteger(i) && i >= 0 && i < QWILL_PRODUCTS_META.length) &&
      vIds.every((v) => Number.isInteger(v) && v > 0) &&
      Number.isInteger(quantity) &&
      quantity >= 1 &&
      quantity <= 99
    ) {
      valid.push({
        id,
        productIndices: [pIdx[0], pIdx[1], pIdx[2]],
        variantIds: [vIds[0], vIds[1], vIds[2]],
        quantity,
      });
    }
  }
  return valid;
}

export function sanitizeBoxLabel(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 80);
}
