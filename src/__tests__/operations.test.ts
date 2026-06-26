/**
 * Domain tests for ReelDoc operations — no infra deps.
 * Run: node --experimental-strip-types --test src/__tests__/operations.test.ts
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { addElement, updateElement, deleteElement } from '../operations.ts';
import { validateReelDoc } from '../types.ts';
import type { ReelDoc, Element } from '../types.ts';

const NOW = '2026-06-18T00:00:00.000Z';

function makeDoc(overrides: Partial<ReelDoc> = {}): ReelDoc {
  return {
    id: '550e8400-e29b-41d4-a716-446655440001',
    version: '1.0',
    schemaHash: 'test-hash',
    created: NOW,
    updated: NOW,
    title: 'Test Reel',
    outputFormat: { aspectRatio: '9:16', width: 1080, height: 1920, fps: '30' },
    elements: [],
    ...overrides,
  } as ReelDoc;
}

function makeVideoElement(id: string): Element {
  return {
    type: 'video',
    id,
    src: 'https://storage.googleapis.com/hiob-test/test.mp4',
    duration: 3000,
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    opacity: 1,
    zIndex: 0,
  } as Element;
}

// ── validateReelDoc ───────────────────────────────────────────────────────────

describe('validateReelDoc', () => {
  test('accepts a valid minimal doc', () => {
    const result = validateReelDoc(makeDoc());
    assert.equal(result.ok, true);
  });

  test('rejects missing required fields', () => {
    const result = validateReelDoc({ id: '550e8400-e29b-41d4-a716-446655440001' });
    assert.equal(result.ok, false);
    if (!result.ok) assert.ok(result.errors.length > 0);
  });

  test('rejects invalid uuid', () => {
    const result = validateReelDoc({ ...makeDoc(), id: 'not-a-uuid' });
    assert.equal(result.ok, false);
  });

  test('rejects unknown element type', () => {
    const result = validateReelDoc({
      ...makeDoc(),
      elements: [{ type: 'unknown', id: 'el-1', x: 0, y: 0 }],
    });
    assert.equal(result.ok, false);
  });
});

// ── addElement ────────────────────────────────────────────────────────────────

describe('addElement', () => {
  test('adds element to empty doc', () => {
    const doc = makeDoc();
    const el = makeVideoElement('el-001');
    const result = addElement(doc, el);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.doc.elements.length, 1);
      assert.equal(result.doc.elements[0].id, 'el-001');
    }
  });

  test('returns new doc (original unchanged)', () => {
    const doc = makeDoc();
    const el = makeVideoElement('el-001');
    const result = addElement(doc, el);
    assert.equal(result.ok, true);
    assert.equal(doc.elements.length, 0, 'original doc must be immutable');
  });

  test('rejects duplicate element id', () => {
    const el = makeVideoElement('el-001');
    const doc = makeDoc({ elements: [el] } as Partial<ReelDoc>);
    const result = addElement(doc, el);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /already exists/);
  });

  test('updated timestamp changes on add', () => {
    const doc = makeDoc({ updated: '2026-01-01T00:00:00.000Z' } as Partial<ReelDoc>);
    const el = makeVideoElement('el-001');
    const result = addElement(doc, el);
    assert.equal(result.ok, true);
    if (result.ok) assert.notEqual(result.doc.updated, doc.updated);
  });
});

// ── updateElement ─────────────────────────────────────────────────────────────

describe('updateElement', () => {
  test('patches element properties', () => {
    const el = makeVideoElement('el-001');
    const doc = makeDoc({ elements: [el] } as Partial<ReelDoc>);
    const result = updateElement(doc, 'el-001', { opacity: 0.5 } as Partial<Element>);
    assert.equal(result.ok, true);
    if (result.ok) {
      const updated = result.doc.elements[0];
      assert.equal(updated.opacity, 0.5);
    }
  });

  test('returns new doc (original unchanged)', () => {
    const el = makeVideoElement('el-001');
    const doc = makeDoc({ elements: [el] } as Partial<ReelDoc>);
    updateElement(doc, 'el-001', { opacity: 0.5 } as Partial<Element>);
    assert.equal(doc.elements[0].opacity, 1, 'original element must be immutable');
  });

  test('rejects update for missing element id', () => {
    const doc = makeDoc();
    const result = updateElement(doc, 'no-such-id', { opacity: 0.5 } as Partial<Element>);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /not found/);
  });

  test('updated timestamp changes on update', () => {
    const el = makeVideoElement('el-001');
    const doc = makeDoc({ elements: [el], updated: '2026-01-01T00:00:00.000Z' } as Partial<ReelDoc>);
    const result = updateElement(doc, 'el-001', { opacity: 0.5 } as Partial<Element>);
    assert.equal(result.ok, true);
    if (result.ok) assert.notEqual(result.doc.updated, doc.updated);
  });
});

// ── deleteElement ─────────────────────────────────────────────────────────────

describe('deleteElement', () => {
  test('removes element from doc', () => {
    const el = makeVideoElement('el-001');
    const doc = makeDoc({ elements: [el] } as Partial<ReelDoc>);
    const result = deleteElement(doc, 'el-001');
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.doc.elements.length, 0);
  });

  test('returns new doc (original unchanged)', () => {
    const el = makeVideoElement('el-001');
    const doc = makeDoc({ elements: [el] } as Partial<ReelDoc>);
    deleteElement(doc, 'el-001');
    assert.equal(doc.elements.length, 1, 'original doc must be immutable');
  });

  test('rejects deletion of missing element', () => {
    const doc = makeDoc();
    const result = deleteElement(doc, 'no-such-id');
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /not found/);
  });

  test('only deletes the specified element', () => {
    const el1 = makeVideoElement('el-001');
    const el2 = makeVideoElement('el-002');
    const doc = makeDoc({ elements: [el1, el2] } as Partial<ReelDoc>);
    const result = deleteElement(doc, 'el-001');
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.doc.elements.length, 1);
      assert.equal(result.doc.elements[0].id, 'el-002');
    }
  });
});
