import { Tick, Anomaly, AnomalyType } from '../src/engine/types';

describe('Type interfaces', () => {
  it('Tick should have correct fields', () => {
    const tick: Tick = {
      timestamp: '2025-11-09T12:34:56Z',
      price: 4950000.25,
      source: 'coingecko',
    };
    expect(tick.price).toBeGreaterThan(0);
  });

  it('Anomaly should have correct fields', () => {
    const anomaly: Anomaly = {
      timestamp: '2025-11-09T12:35:00Z',
      type: 'spike',
      details: { z_score: 3.5 },
      tick: {
        timestamp: '2025-11-09T12:34:56Z',
        price: 4950000.25,
        source: 'coingecko',
      },
    };
    expect(anomaly.type).toBe('spike');
  });
});
