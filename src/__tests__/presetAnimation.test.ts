/**
 * MOTION-TEMPLATES F2 — ReelDoc preset-animation + per-keyframe easing contract.
 * Locks the schema half of "a ReelDoc can name an Envato-grade motion preset".
 * Run via reel-doc `npm test` (node --experimental-strip-types --test).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { validateReelDoc } from '../../../timeline/src/schema/reelDocSchema.ts';

const NOW = '2026-06-28T00:00:00.000Z';

function docWithAnimations(animations: unknown): unknown {
  return {
    id: '550e8400-e29b-41d4-a716-446655440000',
    version: '1.0',
    schemaHash: 'abc123',
    created: NOW,
    updated: NOW,
    title: 'Motion preset test',
    outputFormat: { aspectRatio: '9:16', width: 1080, height: 1920, fps: '30' },
    elements: [
      {
        type: 'video',
        id: 'video-1',
        src: 'https://example.com/v.mp4',
        duration: 3000,
        x: 0, y: 0, width: 100, height: 100,
        opacity: 1, scale: 1, rotation: 0, zIndex: 0,
        animations,
      },
    ],
  };
}

test('preset animation reference validates + defaults intensity', () => {
  const res = validateReelDoc(docWithAnimations([
    { type: 'preset', presetId: 'snap-zoom-in', startTime: 0, duration: 600 },
  ]));
  assert.equal(res.ok, true);
  if (res.ok) {
    const anim = (res.doc.elements[0] as { animations: Array<{ type: string; intensity?: string }> }).animations[0];
    assert.equal(anim.type, 'preset');
    assert.equal(anim.intensity, 'medium'); // schema default
  }
});

test('preset animation accepts explicit intensity', () => {
  const res = validateReelDoc(docWithAnimations([
    { type: 'preset', presetId: 'overshoot-pop', duration: 800, intensity: 'strong' },
  ]));
  assert.equal(res.ok, true);
});

test('preset animation without presetId is rejected', () => {
  const res = validateReelDoc(docWithAnimations([
    { type: 'preset', duration: 600 },
  ]));
  assert.equal(res.ok, false);
});

test('property animation supports per-keyframe easing (손맛 overshoot)', () => {
  const res = validateReelDoc(docWithAnimations([
    {
      type: 'property',
      startTime: 0,
      duration: 700,
      easing: 'ease-out',
      keyframes: [
        { time: 0, scale: 0, easing: 'ease-out-back' },
        { time: 100, scale: 1 },
      ],
    },
  ]));
  assert.equal(res.ok, true);
});

test('unknown animation type is rejected by the discriminated union', () => {
  const res = validateReelDoc(docWithAnimations([
    { type: 'wobble', duration: 600 },
  ]));
  assert.equal(res.ok, false);
});
