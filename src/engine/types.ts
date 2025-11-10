export interface Tick {
  timestamp: string; // ISO8601
  price: number;
  source: string;
}

export type AnomalyType = 'spike' | 'drop' | 'volatility_shift' | 'trend_break' | 'stale_feed';

export interface Anomaly {
  timestamp: string;
  type: AnomalyType;
  details: Record<string, unknown>;
  tick: Tick;
}
