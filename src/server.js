/**
 * Express REST API server
 * 
 * Endpoints:
 * - GET /timeseries?limit=500
 * - GET /anomalies?limit=50
 * - GET /stats
 * - POST /config
 * - POST /ingest
 * - POST /test/spike?pct=8
 * - POST /test/drop?pct=10
 */

import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// System metrics tracking
const startTime = Date.now();
let pollCount = 0;
let errorCount = 0;
let lastLatency = 0;

export function updateMetrics(type, value) {
  if (type === 'poll') pollCount++;
  if (type === 'error') errorCount++;
  if (type === 'latency') lastLatency = value;
}

function getSystemMetrics() {
  const uptimeMs = Date.now() - startTime;
  const uptimeMin = Math.floor(uptimeMs / 60000);
  const uptimeSec = Math.floor((uptimeMs % 60000) / 1000);
  
  return {
    uptime: `${uptimeMin}m ${uptimeSec}s`,
    uptimeMs,
    pollCount,
    errorCount,
    lastLatency
  };
}

export function createServer(storage, detector, poller) {
  const app = express();
  
  app.use(cors());
  app.use(express.json());
  
  // Serve static files from public directory
  app.use(express.static(path.join(__dirname, '../public')));

  // GET / - Health check
  app.get('/api', (req, res) => {
    res.json({ 
      status: 'ok', 
      message: 'BTC/INR Anomaly Detection API',
      endpoints: ['/timeseries', '/anomalies', '/stats', '/ingest', '/test/spike', '/test/drop']
    });
  });

  // GET /timeseries?limit=500
  app.get('/timeseries', (req, res) => {
    const limit = parseInt(req.query.limit) || 500;
    const series = storage.getTimeseries(limit);
    res.json(series);
  });

  // GET /anomalies?limit=50
  app.get('/anomalies', (req, res) => {
    const limit = parseInt(req.query.limit) || 50;
    const anomalies = storage.getAnomalies(limit);
    res.json(anomalies);
  });

  // GET /stats
  app.get('/stats', (req, res) => {
    const config = detector.getConfig();
    const lastTick = storage.getLastTick();
    const metrics = getSystemMetrics();
    
    res.json({
      // Detection config
      window: config.window,
      mean: lastTick?.mean || 0,
      std: lastTick?.std || 0,
      k: config.k,
      mad_k: config.mad_k,
      persistence: config.persistence,
      cooldown_min: config.cooldown_min,
      
      // Data counts
      total_ticks: storage.ticks.length,
      total_anomalies: storage.anomalies.length,
      
      // System metrics
      uptime: metrics.uptime,
      poll_count: metrics.pollCount,
      error_count: metrics.errorCount,
      last_latency_ms: metrics.lastLatency,
      poll_interval_sec: 20
    });
  });

  // POST /config - Update detection parameters
  app.post('/config', (req, res) => {
    try {
      const { window, k, mad_k, persistence, cooldown_min } = req.body;
      
      // Validate inputs
      const updates = {};
      if (window !== undefined && window > 0) updates.windowSize = window;
      if (k !== undefined && k > 0) updates.zThreshold = k;
      if (mad_k !== undefined && mad_k > 0) updates.madThreshold = mad_k;
      if (persistence !== undefined && persistence >= 1) updates.persistence = persistence;
      if (cooldown_min !== undefined && cooldown_min >= 0) updates.cooldownMinutes = cooldown_min;
      
      detector.updateConfig(updates);
      
      res.json({ 
        success: true, 
        message: 'Configuration updated',
        config: detector.getConfig() 
      });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // POST /ingest - Manual trigger
  app.post('/ingest', async (req, res) => {
    try {
      const tick = await poller.fetch();
      const point = detector.detect(tick.price, tick.timestamp);
      storage.addTick(point);
      
      res.json({
        success: true,
        point,
        latencyMs: tick.latencyMs
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // POST /test/spike?pct=8
  app.post('/test/spike', (req, res) => {
    const pct = parseFloat(req.query.pct) || 8;
    const lastTick = storage.getLastTick();
    
    if (!lastTick) {
      return res.status(400).json({ error: 'No baseline data yet' });
    }
    
    const basePrice = lastTick.price;
    const timestamp = new Date().toISOString();
    const testPoint = storage.injectTestPoint(basePrice, pct, timestamp);
    
    storage.addTick(testPoint);
    
    res.json({
      success: true,
      message: `Injected synthetic spike of +${pct}%`,
      point: testPoint
    });
  });

  // POST /test/drop?pct=10
  app.post('/test/drop', (req, res) => {
    const pct = parseFloat(req.query.pct) || 10;
    const lastTick = storage.getLastTick();
    
    if (!lastTick) {
      return res.status(400).json({ error: 'No baseline data yet' });
    }
    
    const basePrice = lastTick.price;
    const timestamp = new Date().toISOString();
    const testPoint = storage.injectTestPoint(basePrice, -pct, timestamp);
    
    storage.addTick(testPoint);
    
    res.json({
      success: true,
      message: `Injected synthetic drop of -${pct}%`,
      point: testPoint
    });
  });

  return app;
}
