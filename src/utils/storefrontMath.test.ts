import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShopifyCartPermalink,
  computeBasketTotals,
  computeBoxTotalMinor,
  computeTravellerState,
  formatINR,
  getArcSlot,
  getFlipDurationMs,
  getStepTargetAngle,
  mapInsideScroll,
  sanitizeBoxLabel,
  sanitizeCartBoxes,
  sanitizeCartSingleItems,
  sineEaseInOut,
  solveCubicBezier,
} from './storefrontMath';

test('getArcSlot interpolates center and symmetric slots accurately', () => {
  const center = getArcSlot(0, 1, 1);
  assert.equal(center.dx, 0);
  assert.equal(center.dy, 0);
  assert.equal(Math.round(center.h), Math.round(430 * 0.84));
  assert.equal(center.op, 1);

  const right1 = getArcSlot(1, 1, 1);
  const left1 = getArcSlot(-1, 1, 1);
  assert.equal(right1.dx, 245);
  assert.equal(left1.dx, -245);
  assert.equal(right1.rz, 4);
  assert.equal(left1.rz, -4);
  assert.equal(right1.ry, 16);
  assert.equal(left1.ry, -16);
  assert.equal(right1.z, -34);

  const far = getArcSlot(4, 1, 1);
  assert.equal(far.op, 0);
});

test('mapInsideScroll maps 4 steps and storm phase cleanly', () => {
  assert.deepEqual(mapInsideScroll(0, 4500, 900), { p: 0, step: 0, q: 0 });
  const midStep2 = mapInsideScroll(-1800, 4500, 900); // p = 0.5
  assert.equal(midStep2.step, 2);
  assert.equal(midStep2.q, 0);

  const end = mapInsideScroll(-3600, 4500, 900); // p = 1.0
  assert.equal(end.step, 3);
  assert.equal(end.q, 1);

  assert.equal(getStepTargetAngle(0), 0);
  assert.equal(getStepTargetAngle(1), 180);
  assert.equal(getStepTargetAngle(2), 360);
  assert.equal(getStepTargetAngle(3), 720);
  assert.equal(getFlipDurationMs(180), 720);
  assert.equal(getFlipDurationMs(360), 1440);
});

test('solveCubicBezier and sineEaseInOut obey boundary and glide constraints', () => {
  assert.equal(sineEaseInOut(0), 0);
  assert.ok(Math.abs(sineEaseInOut(0.5) - 0.5) < 1e-12);
  assert.equal(sineEaseInOut(1), 1);

  const glideHalf = solveCubicBezier(0.2, 0.25, 0.75, 0.2, 1);
  assert.ok(glideHalf > 0.45, 'glide curve covers nearly half distance in first 20%');
});

test('computeTravellerState blends A -> B -> C across p1 and p3', () => {
  const A = { x: 100, y: 200, h: 300, rz: 0, ry: 0, rx: 0, z: 0, op: 1, sx: 1, sy: 1, shadow: 1 };
  const B = { x: 700, y: 400, h: 500, rz: 14, ry: 180, rx: 0, z: 0, op: 1, sx: 1, sy: 1, shadow: 1 };
  const C = { x: 500, y: 600, h: 200, rz: 0, ry: 360, rx: 6, z: 30, op: 1, sx: 1, sy: 1, shadow: 0.7 };

  assert.deepEqual(computeTravellerState(A, B, C, 0, 0), A);
  assert.deepEqual(computeTravellerState(A, B, C, 1, 0), B);
  assert.deepEqual(computeTravellerState(A, B, C, 1, 1), C);
});

test('INR pricing, 3-pack totals, and Shopify cart permalink aggregation', () => {
  assert.equal(formatINR(43000), '₹430.00');
  // WW180 Cashews (43000) + Irani Pistachios (70000) + Silver Raisins (24000) = 137000
  assert.equal(computeBoxTotalMinor([1, 2, 3]), 137000);

  const singles = [{ productIndex: 1, variantId: 44754529157204, quantity: 1 }];
  const boxes = [
    {
      id: 'b1',
      productIndices: [1, 2, 3] as [number, number, number],
      variantIds: [44754529157204, 44754339889236, 44756111720532] as [number, number, number],
      quantity: 2,
    },
  ];
  const totals = computeBasketTotals(singles, boxes);
  assert.equal(totals.badgeCount, 3); // 1 single + 2 boxes
  assert.equal(totals.subtotalMinor, 43000 + 2 * 137000);

  const permalink = buildShopifyCartPermalink(singles, boxes);
  assert.equal(
    permalink,
    'https://qwill.co.in/cart/44754529157204:3,44754339889236:2,44756111720532:2'
  );
});

test('sanitizers enforce blueprint bounds and reject malformed inputs', () => {
  const huge = Array.from({ length: 30 }, (_, i) => ({
    productIndex: 1,
    variantId: 44754529157204 + i,
    quantity: 1,
  }));
  assert.equal(sanitizeCartSingleItems(huge).length, 20);
  assert.equal(
    sanitizeCartSingleItems([{ productIndex: 99, variantId: 1, quantity: 1 }]).length,
    0
  );
  assert.equal(
    sanitizeCartBoxes([
      { id: 'box1', productIndices: [0, 1], variantIds: [1, 2], quantity: 1 },
    ]).length,
    0
  );
  assert.equal(sanitizeBoxLabel('  Festive   Cashew   Box  ').length, 18);
});
