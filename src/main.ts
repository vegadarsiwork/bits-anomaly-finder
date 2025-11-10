import './api/server';
import { get_latest_price } from './ingest/coingecko';
import { insert_tick, insert_anomaly } from './storage/jsonStorage';
import { update_window, compute_features, detect_anomalies } from './engine/anomalyEngine';
import { alert_on_anomaly } from './engine/alerts';

const INGEST_INTERVAL_MS = 60000;
let running = true;
let window: any[] = [];

function gracefulShutdown() {
  console.log('Shutting down gracefully...');
  running = false;
  setTimeout(() => process.exit(0), 1000);
}

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);

async function ingestLoop() {
  while (running) {
    try {
      const apiKey = process.env.COINGECKO_API_KEY || '';
      const tick = await get_latest_price(apiKey);
      insert_tick(tick);
      window = update_window(tick);
      const features = compute_features(window);
      const anomalies = detect_anomalies(tick, features, window);
      if (anomalies.length > 0) {
        anomalies.forEach(a => {
          insert_anomaly(a);
          alert_on_anomaly(a);
        });
      }
    } catch (err) {
      console.error('Ingest error:', err instanceof Error ? err.message : String(err));
    }
    await new Promise(res => setTimeout(res, INGEST_INTERVAL_MS));
  }
}

ingestLoop();
