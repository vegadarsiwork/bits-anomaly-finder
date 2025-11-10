/**
 * In-memory storage with JSON persistence
 * 
 * Stores enriched price points and anomalies
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '../data');
const TICKS_PATH = path.join(DATA_DIR, 'ticks.json');
const ANOMALIES_PATH = path.join(DATA_DIR, 'anomalies.json');

export class Storage {
  constructor(maxTicks = 5000) {
    this.maxTicks = maxTicks;
    this.ticks = [];
    this.anomalies = [];
    
    // Ensure data directory exists
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    
    // Load existing data
    this._load();
  }

  /**
   * Add enriched tick point
   */
  addTick(point) {
    this.ticks.push(point);
    
    // Cap at maxTicks (ring buffer behavior)
    if (this.ticks.length > this.maxTicks) {
      this.ticks.shift();
    }
    
    // If it's an anomaly, add to anomalies list
    if (point.is_anomaly) {
      this.anomalies.push({
        t: point.t,
        price: point.price,
        z: point.z,
        rule: point.rule,
        mean: point.mean,
        std: point.std,
        severity: point.severity, // Save severity
        signals: point.signals, // Save signals
        confidence: point.confidence, // Save confidence
        explanation: point.explanation // Save explanation
      });
    }
    
    // Persist to disk
    this._save();
  }

  /**
   * Get recent ticks
   */
  getTimeseries(limit = 500) {
    return this.ticks.slice(-limit);
  }

  /**
   * Get recent anomalies
   */
  getAnomalies(limit = 50) {
    return this.anomalies.slice(-limit);
  }

  /**
   * Get the last tick
   */
  getLastTick() {
    return this.ticks[this.ticks.length - 1] || null;
  }

  /**
   * Inject a synthetic spike or drop for testing
   */
  injectTestPoint(basePrice, percentChange, timestamp) {
    const price = basePrice * (1 + percentChange / 100);
    const direction = percentChange > 0 ? 'spiked' : 'dropped';
    const priceFormatted = `₹${price.toLocaleString('en-IN')}`;
    const meanFormatted = `₹${basePrice.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    
    // Calculate severity for test
    const z = percentChange / 1.0;
    const absZ = Math.abs(z);
    let severity;
    if (absZ >= 10) {
      severity = { level: 'emergency', emoji: '⚫', color: '#9c27b0', label: 'EMERGENCY' };
    } else if (absZ >= 5) {
      severity = { level: 'critical', emoji: '🔴', color: '#f44336', label: 'CRITICAL' };
    } else {
      severity = { level: 'warning', emoji: '🟡', color: '#ff9800', label: 'WARNING' };
    }
    
    // Mock signals for test
    const signals = {
      z_score: z,
      z_triggered: Math.abs(z) >= 3,
      volatility_ratio: 1.2,
      volatility_triggered: false,
      velocity: Math.abs(percentChange),
      velocity_triggered: Math.abs(percentChange) > 1.0
    };
    
    const confidence = (signals.z_triggered ? 50 : 0) + (signals.velocity_triggered ? 20 : 0);
    
    const explanation = `${severity.emoji} Test ${severity.label}: BTC/INR ${direction} ${Math.abs(percentChange).toFixed(1)}% to ${priceFormatted}. ` +
      `This is a synthetic test injection. Baseline was ${meanFormatted}. ` +
      `Use this to verify detection and alerting systems are working correctly.`;
    
    return {
      t: timestamp,
      price,
      mean: basePrice,
      std: basePrice * 0.01,
      z: z,
      is_anomaly: Math.abs(percentChange) >= 5,
      rule: 'synthetic',
      severity,
      signals,
      confidence,
      explanation
    };
  }

  /**
   * Load data from JSON files
   */
  _load() {
    try {
      if (fs.existsSync(TICKS_PATH)) {
        const data = JSON.parse(fs.readFileSync(TICKS_PATH, 'utf-8'));
        this.ticks = Array.isArray(data) ? data : [];
      }
    } catch (err) {
      console.warn('Could not load ticks:', err.message);
      this.ticks = [];
    }

    try {
      if (fs.existsSync(ANOMALIES_PATH)) {
        const data = JSON.parse(fs.readFileSync(ANOMALIES_PATH, 'utf-8'));
        this.anomalies = Array.isArray(data) ? data : [];
      }
    } catch (err) {
      console.warn('Could not load anomalies:', err.message);
      this.anomalies = [];
    }
  }

  /**
   * Save data to JSON files (atomic write)
   */
  _save() {
    try {
      // Write to temp file first
      const ticksTmp = TICKS_PATH + '.tmp';
      fs.writeFileSync(ticksTmp, JSON.stringify(this.ticks, null, 2));
      fs.renameSync(ticksTmp, TICKS_PATH);

      const anomaliesTmp = ANOMALIES_PATH + '.tmp';
      fs.writeFileSync(anomaliesTmp, JSON.stringify(this.anomalies, null, 2));
      fs.renameSync(anomaliesTmp, ANOMALIES_PATH);
    } catch (err) {
      console.error('Error saving data:', err.message);
    }
  }
}
