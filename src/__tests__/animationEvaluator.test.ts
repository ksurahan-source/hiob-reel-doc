/**
 * Domain tests for AnimationEvaluator — no infra deps.
 * Run: node --experimental-strip-types --test src/__tests__/animationEvaluator.test.ts
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { applyEasing, evaluateKeyframes } from '../animationEvaluator.ts';

function approx(actual: number, expected: number, tolerance = 0.001): boolean {
  return Math.abs(actual - expected) <= tolerance;
}

// ── applyEasing ───────────────────────────────────────────────────────────────

describe('applyEasing', () => {
  test('linear returns t unchanged', () => {
    assert.equal(applyEasing('linear', 0), 0);
    assert.equal(applyEasing('linear', 0.5), 0.5);
    assert.equal(applyEasing('linear', 1), 1);
  });

  test('ease-in accelerates (midpoint < 0.5)', () => {
    const mid = applyEasing('ease-in', 0.5);
    assert.ok(mid < 0.5, `ease-in midpoint should be <0.5, got ${mid}`);
  });

  test('ease-out decelerates (midpoint > 0.5)', () => {
    const mid = applyEasing('ease-out', 0.5);
    assert.ok(mid > 0.5, `ease-out midpoint should be >0.5, got ${mid}`);
  });

  test('ease-in-out is symmetric around 0.5', () => {
    const a = applyEasing('ease-in-out', 0.25);
    const b = applyEasing('ease-in-out', 0.75);
    assert.ok(approx(a + b, 1), `ease-in-out should be symmetric: ${a} + ${b} ≈ 1`);
  });

  test('all easings clamp t=0 to 0', () => {
    for (const e of ['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'ease-out-expo', 'ease-in-expo']) {
      assert.ok(approx(applyEasing(e, 0), 0, 0.01), `${e} at t=0 should be ~0`);
    }
  });

  test('all easings clamp t=1 to 1', () => {
    for (const e of ['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'ease-out-expo', 'ease-in-expo']) {
      assert.ok(approx(applyEasing(e, 1), 1, 0.01), `${e} at t=1 should be ~1`);
    }
  });

  test('clamps t below 0', () => {
    assert.equal(applyEasing('linear', -0.5), 0);
  });

  test('clamps t above 1', () => {
    assert.equal(applyEasing('linear', 1.5), 1);
  });

  test('unknown easing falls back to linear', () => {
    assert.equal(applyEasing('unknown-easing', 0.5), 0.5);
  });

  test('ease-out-expo value at t=0.5', () => {
    const v = applyEasing('ease-out-expo', 0.5);
    assert.ok(v > 0.9, `ease-out-expo at 0.5 should be fast (>0.9), got ${v}`);
  });
});

// ── evaluateKeyframes ─────────────────────────────────────────────────────────

describe('evaluateKeyframes', () => {
  test('linear interpolation at midpoint', () => {
    const kfs = [
      { time: 0, opacity: 0 },
      { time: 100, opacity: 1 },
    ];
    const v = evaluateKeyframes(kfs, 50, 'opacity', 'linear');
    assert.ok(approx(v, 0.5), `linear midpoint should be 0.5, got ${v}`);
  });

  test('returns start value before first keyframe', () => {
    const kfs = [
      { time: 20, opacity: 0.5 },
      { time: 80, opacity: 1 },
    ];
    const v = evaluateKeyframes(kfs, 0, 'opacity');
    assert.equal(v, 0.5);
  });

  test('returns end value after last keyframe', () => {
    const kfs = [
      { time: 20, opacity: 0 },
      { time: 80, opacity: 0.8 },
    ];
    const v = evaluateKeyframes(kfs, 100, 'opacity');
    assert.equal(v, 0.8);
  });

  test('returns 0 for empty keyframes', () => {
    const v = evaluateKeyframes([], 50, 'opacity');
    assert.equal(v, 0);
  });

  test('returns 0 for missing property in keyframe', () => {
    const kfs = [{ time: 0, x: 10 }, { time: 100, x: 50 }];
    const v = evaluateKeyframes(kfs, 50, 'opacity');
    assert.equal(v, 0);
  });

  test('x position interpolation', () => {
    const kfs = [
      { time: 0, x: 10 },
      { time: 100, x: 90 },
    ];
    const v = evaluateKeyframes(kfs, 25, 'x', 'linear');
    assert.ok(approx(v, 30), `x at 25% should be ~30, got ${v}`);
  });

  test('multi-segment keyframes', () => {
    const kfs = [
      { time: 0, opacity: 0 },
      { time: 50, opacity: 1 },
      { time: 100, opacity: 0.5 },
    ];
    const v = evaluateKeyframes(kfs, 75, 'opacity', 'linear');
    assert.ok(approx(v, 0.75), `opacity at 75% should be ~0.75, got ${v}`);
  });

  test('ease-in easing produces smaller midpoint than linear', () => {
    const kfs = [{ time: 0, opacity: 0 }, { time: 100, opacity: 1 }];
    const linear = evaluateKeyframes(kfs, 50, 'opacity', 'linear');
    const easeIn = evaluateKeyframes(kfs, 50, 'opacity', 'ease-in');
    assert.ok(easeIn < linear, `ease-in at 50% should be less than linear (${linear}), got ${easeIn}`);
  });

  test('handles unsorted keyframes', () => {
    const kfs = [
      { time: 100, opacity: 1 },
      { time: 0, opacity: 0 },
    ];
    const v = evaluateKeyframes(kfs, 50, 'opacity', 'linear');
    assert.ok(approx(v, 0.5), `unsorted kfs midpoint should be 0.5, got ${v}`);
  });
});
