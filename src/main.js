/**
 * Main entry point
 * 
 * Orchestrates: Poll → Detect → Store
 */

import dotenv from 'dotenv';
import { AnomalyDetector } from './detector.js';
import { Storage } from './storage.js';
import { Poller } from './poller.js';
import { createServer, updateMetrics } from './server.js';

dotenv.config();

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.COINGECKO_API_KEY || 'CG-Br5vrkiqHz9RLUNjXeG2KFjc';
const POLL_INTERVAL_MS = parseInt(process.env.POLL_INTERVAL_MS) || 20000; // 20 seconds

// Initialize components
const detector = new AnomalyDetector({
  windowSize: 60,
  zThreshold: 3.0,
  madThreshold: 3.5,
  persistence: 2,
  cooldownMinutes: 5
});

const storage = new Storage(5000);
const poller = new Poller(API_KEY);

// Create and start Express server
const app = createServer(storage, detector, poller);
const server = app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════╗
║  BTC/INR Anomaly Detection Agent                     ║
╚═══════════════════════════════════════════════════════╝

  🚀 Server running on http://localhost:${PORT}
  📊 Dashboard: http://localhost:${PORT}
  🔔 Polling every ${POLL_INTERVAL_MS / 1000}s
  
  Endpoints:
    GET  /timeseries?limit=500
    GET  /anomalies?limit=50
    GET  /stats
    POST /config          ⭐ NEW
    POST /ingest
    POST /test/spike?pct=8
    POST /test/drop?pct=10
  `);
});

// Polling loop
let isPolling = false;

async function poll() {
  if (isPolling) return;
  
  isPolling = true;
  try {
    updateMetrics('poll');
    const tick = await poller.fetch();
    updateMetrics('latency', tick.latencyMs);
    
    const point = detector.detect(tick.price, tick.timestamp);
    storage.addTick(point);
    
    const anomalyFlag = point.is_anomaly ? '🚨 ANOMALY' : '✓';
    console.log(`[${new Date().toISOString()}] ${anomalyFlag} Price: ₹${point.price.toLocaleString()} | Z: ${point.z.toFixed(2)} | Latency: ${tick.latencyMs}ms`);
    
    if (point.is_anomaly) {
      console.log(`  ⚠️  Anomaly detected via ${point.rule}: Z=${point.z.toFixed(2)}, Mean=${point.mean.toFixed(2)}, Std=${point.std.toFixed(2)}`);
    }
  } catch (error) {
    updateMetrics('error');
    console.error(`[${new Date().toISOString()}] Poll error:`, error.message);
  } finally {
    isPolling = false;
  }
}

// Start polling
setInterval(poll, POLL_INTERVAL_MS);
poll(); // Initial poll

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n🛑 Shutting down gracefully...');
  server.close(() => {
    console.log('✓ Server closed');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  console.log('\n\n🛑 Shutting down gracefully...');
  server.close(() => {
    console.log('✓ Server closed');
    process.exit(0);
  });
});
