import { Tick, Anomaly, AnomalyType } from './types';

const DEFAULT_WINDOW_SIZE = 120;

let window: Tick[] = [];
let prevVolatility: number | null = null;
let prevEma: number | null = null;
let prevEmaSlope: number | null = null;
let lastTickTs: string | null = null;

function update_window(tick: Tick, windowSize: number = DEFAULT_WINDOW_SIZE): Tick[] {
  window.push(tick);
  if (window.length > windowSize) window.shift();
  return window;
}

function compute_features(window: Tick[]) {
  if (window.length === 0) return null;
  const prices = window.map(t => t.price);
  const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
  const std = Math.sqrt(prices.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / prices.length);
  // EMA
  const alpha = 2 / (window.length + 1);
  let ema = prices[0];
  for (let i = 1; i < prices.length; i++) {
    ema = alpha * prices[i] + (1 - alpha) * ema;
  }
  // Volatility
  const volatility = std;
  // EMA slope
  const emaSlope = window.length > 1 ? ema - prevEma! : 0;
  prevEma = ema;
  return { mean, std, ema, volatility, emaSlope };
}

function detect_anomalies(tick: Tick, features: any, window: Tick[]): Anomaly[] {
  const anomalies: Anomaly[] = [];
  if (!features) return anomalies;
  const { mean, std, ema, volatility, emaSlope } = features;
  // 1. Spike/drop
  const z = std > 0 ? (tick.price - mean) / std : 0;
  if (Math.abs(z) >= 3) {
    anomalies.push({
      timestamp: tick.timestamp,
      type: 'spike',
      details: { z_score: z, mean, std },
      tick,
    });
  }
  // 2. Volatility shift
  if (prevVolatility !== null && volatility >= 2 * prevVolatility) {
    anomalies.push({
      timestamp: tick.timestamp,
      type: 'volatility_shift',
      details: { volatility, prevVolatility },
      tick,
    });
  }
  prevVolatility = volatility;
  // 3. Trend break
  if (
    prevEmaSlope !== null &&
    Math.sign(emaSlope) !== Math.sign(prevEmaSlope) &&
    Math.abs(emaSlope) >= 0.5 * std
  ) {
    anomalies.push({
      timestamp: tick.timestamp,
      type: 'trend_break',
      details: { emaSlope, prevEmaSlope, std },
      tick,
    });
  }
  prevEmaSlope = emaSlope;
  // 4. Stale feed
  if (lastTickTs) {
    const lastTs = new Date(lastTickTs).getTime();
    const currTs = new Date(tick.timestamp).getTime();
    const gapSec = (currTs - lastTs) / 1000;
    if (gapSec > 120) {
      anomalies.push({
        timestamp: tick.timestamp,
        type: 'stale_feed',
        details: { gapSec },
        tick,
      });
    }
  }
  lastTickTs = tick.timestamp;
  return anomalies;
}

export { update_window, compute_features, detect_anomalies };
