export function applyEasing(easing: string, t: number): number {
  const c = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'linear':
      return c;
    case 'ease':
      return c < 0.5 ? 2 * c * c : -1 + (4 - 2 * c) * c;
    case 'ease-in':
      return c * c;
    case 'ease-out':
      return c * (2 - c);
    case 'ease-in-out':
      return c < 0.5 ? 2 * c * c : -1 + (4 - 2 * c) * c;
    case 'ease-in-expo':
      return c === 0 ? 0 : Math.pow(2, 10 * c - 10);
    case 'ease-out-expo':
      return c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
    case 'ease-in-back': {
      const k = 1.70158;
      return k * c * c * c - k * c * c;
    }
    case 'ease-out-back': {
      const k = 1.70158;
      const k3 = k + 1;
      return 1 + k3 * Math.pow(c - 1, 3) + k * Math.pow(c - 1, 2);
    }
    case 'spring':
      return Math.sin(-13 * (Math.PI / 2) * (c + 1)) * Math.pow(2, -10 * c) + 1;
    default:
      return c;
  }
}

interface KfPoint {
  time: number;
  [key: string]: unknown;
}

export function evaluateKeyframes(
  keyframes: KfPoint[],
  currentPercent: number,
  property: string,
  easing: string = 'linear',
): number {
  if (!keyframes.length) return 0;

  const sorted = [...keyframes].sort((a, b) => a.time - b.time);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];

  if (currentPercent <= first.time) {
    return typeof first[property] === 'number' ? (first[property] as number) : 0;
  }
  if (currentPercent >= last.time) {
    return typeof last[property] === 'number' ? (last[property] as number) : 0;
  }

  let before = first;
  let after = last;
  for (let i = 0; i < sorted.length - 1; i++) {
    if (sorted[i].time <= currentPercent && sorted[i + 1].time >= currentPercent) {
      before = sorted[i];
      after = sorted[i + 1];
      break;
    }
  }

  const bv = typeof before[property] === 'number' ? (before[property] as number) : 0;
  const av = typeof after[property] === 'number' ? (after[property] as number) : 0;

  if (before.time === after.time) return bv;

  const t = (currentPercent - before.time) / (after.time - before.time);
  return bv + (av - bv) * applyEasing(easing, t);
}
