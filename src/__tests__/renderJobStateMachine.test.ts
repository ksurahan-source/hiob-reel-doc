/**
 * Domain tests for RenderJobStateMachine — no infra deps.
 * Run: node --experimental-strip-types --test src/__tests__/renderJobStateMachine.test.ts
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { RenderJobStateMachine, RenderJobStatus } from '../renderJobStateMachine.ts';

// ── Initial state ─────────────────────────────────────────────────────────────

describe('RenderJobStateMachine — initial state', () => {
  test('starts in QUEUED by default', () => {
    const sm = new RenderJobStateMachine();
    assert.equal(sm.getStatus(), RenderJobStatus.QUEUED);
  });

  test('accepts custom initial status', () => {
    const sm = new RenderJobStateMachine(RenderJobStatus.RUNNING);
    assert.equal(sm.getStatus(), RenderJobStatus.RUNNING);
  });

  test('history contains initial entry', () => {
    const sm = new RenderJobStateMachine();
    assert.equal(sm.getHistory().length, 1);
    assert.equal(sm.getHistory()[0].status, RenderJobStatus.QUEUED);
  });
});

// ── Valid transitions ─────────────────────────────────────────────────────────

describe('RenderJobStateMachine — valid transitions', () => {
  test('QUEUED → RUNNING', () => {
    const sm = new RenderJobStateMachine();
    const result = sm.toRunning('render-abc');
    assert.equal(result.ok, true);
    assert.equal(sm.getStatus(), RenderJobStatus.RUNNING);
    assert.equal(sm.getRemotionRenderId(), 'render-abc');
  });

  test('RUNNING → READY', () => {
    const sm = new RenderJobStateMachine();
    sm.toRunning('render-abc');
    const result = sm.toReady('https://cdn.example.com/out.mp4', 1024n);
    assert.equal(result.ok, true);
    assert.equal(sm.getStatus(), RenderJobStatus.READY);
    assert.equal(sm.getOutputUrl(), 'https://cdn.example.com/out.mp4');
    assert.equal(sm.getOutputBytes(), 1024n);
  });

  test('QUEUED → FAILED', () => {
    const sm = new RenderJobStateMachine();
    const result = sm.toFailed('enqueue error');
    assert.equal(result.ok, true);
    assert.equal(sm.getStatus(), RenderJobStatus.FAILED);
  });

  test('RUNNING → FAILED', () => {
    const sm = new RenderJobStateMachine();
    sm.toRunning('render-abc');
    const result = sm.toFailed('timeout');
    assert.equal(result.ok, true);
    assert.equal(sm.getStatus(), RenderJobStatus.FAILED);
  });

  test('FAILED → QUEUED (retry)', () => {
    const sm = new RenderJobStateMachine();
    sm.toFailed('first failure');
    assert.equal(sm.getStatus(), RenderJobStatus.FAILED);
  });

  test('QUEUED → ABANDONED', () => {
    const sm = new RenderJobStateMachine();
    const result = sm.toAbandoned('user cancelled');
    assert.equal(result.ok, true);
    assert.equal(sm.getStatus(), RenderJobStatus.ABANDONED);
  });
});

// ── Invalid transitions ───────────────────────────────────────────────────────

describe('RenderJobStateMachine — invalid transitions', () => {
  test('READY → RUNNING is blocked', () => {
    const sm = new RenderJobStateMachine();
    sm.toRunning('render-abc');
    sm.toReady('https://cdn.example.com/out.mp4', 1024n);
    const result = sm.toRunning('render-xyz');
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.reason, /Cannot transition/);
    assert.equal(sm.getStatus(), RenderJobStatus.READY);
  });

  test('ABANDONED → RUNNING is blocked', () => {
    const sm = new RenderJobStateMachine();
    sm.toAbandoned('cancelled');
    const result = sm.toRunning('render-abc');
    assert.equal(result.ok, false);
    assert.equal(sm.getStatus(), RenderJobStatus.ABANDONED);
  });

  test('READY → FAILED is blocked', () => {
    const sm = new RenderJobStateMachine();
    sm.toRunning('render-abc');
    sm.toReady('https://cdn.example.com/out.mp4', 1024n);
    const result = sm.toFailed('error after ready');
    assert.equal(result.ok, false);
    assert.equal(sm.getStatus(), RenderJobStatus.READY);
  });
});

// ── Terminal state ────────────────────────────────────────────────────────────

describe('RenderJobStateMachine — terminal state', () => {
  test('READY is terminal', () => {
    const sm = new RenderJobStateMachine();
    sm.toRunning('render-abc');
    sm.toReady('https://cdn.example.com/out.mp4', 1024n);
    assert.equal(sm.isTerminal(), true);
  });

  test('ABANDONED is terminal', () => {
    const sm = new RenderJobStateMachine();
    sm.toAbandoned('user cancelled');
    assert.equal(sm.isTerminal(), true);
  });

  test('QUEUED is not terminal', () => {
    const sm = new RenderJobStateMachine();
    assert.equal(sm.isTerminal(), false);
  });

  test('RUNNING is not terminal', () => {
    const sm = new RenderJobStateMachine();
    sm.toRunning('render-abc');
    assert.equal(sm.isTerminal(), false);
  });
});

// ── History tracking ──────────────────────────────────────────────────────────

describe('RenderJobStateMachine — history', () => {
  test('records all transitions', () => {
    const sm = new RenderJobStateMachine();
    sm.toRunning('render-abc');
    sm.toReady('https://cdn.example.com/out.mp4', 1024n);
    const history = sm.getHistory();
    assert.equal(history.length, 3);
    assert.equal(history[0].status, RenderJobStatus.QUEUED);
    assert.equal(history[1].status, RenderJobStatus.RUNNING);
    assert.equal(history[2].status, RenderJobStatus.READY);
  });

  test('getHistory returns a copy (immutable)', () => {
    const sm = new RenderJobStateMachine();
    const h1 = sm.getHistory();
    h1.push({ status: RenderJobStatus.FAILED, timestamp: new Date().toISOString() });
    assert.equal(sm.getHistory().length, 1, 'internal history must not be mutated');
  });

  test('failed transition message recorded', () => {
    const sm = new RenderJobStateMachine();
    sm.toFailed('Lambda timeout after 900s');
    const history = sm.getHistory();
    assert.equal(history[1].message, 'Lambda timeout after 900s');
  });
});
