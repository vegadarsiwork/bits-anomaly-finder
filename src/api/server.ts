import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { get_latest_price } from '../ingest/coingecko';
import { insert_tick, insert_anomaly, get_recent_ticks, get_recent_anomalies } from '../storage/jsonStorage';
import { update_window, compute_features, detect_anomalies } from '../engine/anomalyEngine';

dotenv.config();

const app = express();
app.use(cors());
const port = process.env.PORT || 3000;

let serverStart = Date.now();
let lastTickTs: string | null = null;
let lastAnomalyTs: string | null = null;
let window: any[] = [];

app.get('/', (_req, res) => {
  res.send('Anomaly Analyst Agent API is running.');
});

app.post('/ingest', async (req, res) => {
  try {
    const apiKey = process.env.COINGECKO_API_KEY || '';
    const tick = await get_latest_price(apiKey);
    insert_tick(tick);
    window = update_window(tick);
    const features = compute_features(window);
    const anomalies = detect_anomalies(tick, features, window);
    if (anomalies.length > 0) {
      anomalies.forEach(insert_anomaly);
      lastAnomalyTs = anomalies[anomalies.length - 1].timestamp;
    }
    lastTickTs = tick.timestamp;
    res.json({ tick, anomalies });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/metrics', (_req, res) => {
  const ticks = get_recent_ticks(100).reverse();
  res.json({ ticks });
});

app.get('/anomalies', (_req, res) => {
  const anomalies = get_recent_anomalies(100).reverse();
  res.json({ anomalies });
});

app.get('/status', (_req, res) => {
  const uptime = Math.floor((Date.now() - serverStart) / 1000);
  res.json({ uptime, last_tick_ts: lastTickTs, last_anomaly_ts: lastAnomalyTs });
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
