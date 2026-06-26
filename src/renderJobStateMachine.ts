export const RenderJobStatus = {
  QUEUED: 'queued',
  RUNNING: 'running',
  READY: 'ready',
  FAILED: 'failed',
  ABANDONED: 'abandoned',
} as const;

export type RenderJobStatus = (typeof RenderJobStatus)[keyof typeof RenderJobStatus];

type TransitionResult = { ok: true } | { ok: false; reason: string };

const VALID_TRANSITIONS: Partial<Record<RenderJobStatus, RenderJobStatus[]>> = {
  [RenderJobStatus.QUEUED]: [RenderJobStatus.RUNNING, RenderJobStatus.FAILED, RenderJobStatus.ABANDONED],
  [RenderJobStatus.RUNNING]: [RenderJobStatus.READY, RenderJobStatus.FAILED, RenderJobStatus.ABANDONED],
  [RenderJobStatus.READY]: [],
  [RenderJobStatus.FAILED]: [RenderJobStatus.QUEUED],
  [RenderJobStatus.ABANDONED]: [],
};

interface HistoryEntry {
  status: RenderJobStatus;
  timestamp: string;
  message?: string;
}

export class RenderJobStateMachine {
  private status: RenderJobStatus;
  private history: HistoryEntry[];
  private remotionRenderId?: string;
  private outputUrl?: string;
  private outputBytes?: bigint;

  constructor(initialStatus: RenderJobStatus = RenderJobStatus.QUEUED) {
    this.status = initialStatus;
    this.history = [{ status: initialStatus, timestamp: new Date().toISOString() }];
  }

  private transition(to: RenderJobStatus, message?: string): TransitionResult {
    const allowed = VALID_TRANSITIONS[this.status] ?? [];
    if (!allowed.includes(to)) {
      return { ok: false, reason: `Cannot transition from ${this.status} to ${to}` };
    }
    this.status = to;
    this.history.push({ status: to, timestamp: new Date().toISOString(), message });
    return { ok: true };
  }

  toRunning(remotionRenderId: string): TransitionResult {
    const result = this.transition(RenderJobStatus.RUNNING);
    if (result.ok) this.remotionRenderId = remotionRenderId;
    return result;
  }

  toReady(outputUrl: string, outputBytes: bigint): TransitionResult {
    const result = this.transition(RenderJobStatus.READY);
    if (result.ok) {
      this.outputUrl = outputUrl;
      this.outputBytes = outputBytes;
    }
    return result;
  }

  toFailed(error: string): TransitionResult {
    return this.transition(RenderJobStatus.FAILED, error);
  }

  toAbandoned(reason: string): TransitionResult {
    return this.transition(RenderJobStatus.ABANDONED, reason);
  }

  getStatus(): RenderJobStatus {
    return this.status;
  }

  getHistory(): HistoryEntry[] {
    return [...this.history];
  }

  getRemotionRenderId(): string | undefined {
    return this.remotionRenderId;
  }

  getOutputUrl(): string | undefined {
    return this.outputUrl;
  }

  getOutputBytes(): bigint | undefined {
    return this.outputBytes;
  }

  isTerminal(): boolean {
    return this.status === RenderJobStatus.READY || this.status === RenderJobStatus.ABANDONED;
  }
}
