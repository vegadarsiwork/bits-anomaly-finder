/**
 * Anomaly Detector using Rolling Window Z-score with MAD fallback
 * 
 * Features:
 * - Welford's algorithm for mean and std calculation
 * - MAD (Median Absolute Deviation) fallback when std ≈ 0
 * - Persistence: require N consecutive flags to confirm anomaly
 * - Cooldown: suppress duplicates for X minutes after trigger
 */

export class AnomalyDetector {
  constructor(config = {}) {
    this.windowSize = config.windowSize || 60;
    this.zThreshold = config.zThreshold || 3.0;
    this.madThreshold = config.madThreshold || 3.5;
    this.persistence = config.persistence || 2;
    this.cooldownMinutes = config.cooldownMinutes || 5;

    // Rolling window
    this.window = [];
    
    // Welford's running stats
    this.count = 0;
    this.mean = 0;
    this.m2 = 0;
    
    // Persistence tracking
    this.consecutiveFlags = 0;
    
    // Cooldown tracking
    this.lastAnomalyTime = null;
  }

  /**
   * Add a new price point and detect anomaly
   * @param {number} price - Current price
   * @param {string} timestamp - ISO timestamp
   * @returns {Object} Enriched point with detection metadata
   */
  detect(price, timestamp) {
    // Add to window
    this.window.push(price);
    if (this.window.length > this.windowSize) {
      const removed = this.window.shift();
      // For simplicity, recalculate stats (Welford removal is complex)
      this._recalculateStats();
    } else {
      // Welford update
      this.count++;
      const delta = price - this.mean;
      this.mean += delta / this.count;
      const delta2 = price - this.mean;
      this.m2 += delta * delta2;
    }

    const std = this._getStd();
    let z = 0;
    let rule = null;

    // Not enough data yet
    if (this.window.length < Math.min(10, this.windowSize)) {
      return {
        t: timestamp,
        price,
        mean: this.mean,
        std,
        z: 0,
        is_anomaly: false,
        rule: null,
        signals: null,
        confidence: 0
      };
    }

    // Multi-Rule Fusion: Calculate all signals
    const signals = this._calculateSignals(price, std);
    z = signals.z_score; // Use z from signals

    // Z-score calculation
    if (std > 0.01) {
      // Already calculated in signals
      rule = 'z-score';
    } else {
      // MAD fallback
      z = this._calculateMADScore(price);
      rule = 'MAD';
    }

    // Check if anomaly
    const threshold = rule === 'z-score' ? this.zThreshold : this.madThreshold;
    const isOutlier = Math.abs(z) >= threshold;

    // Persistence check
    if (isOutlier) {
      this.consecutiveFlags++;
    } else {
      this.consecutiveFlags = 0;
    }

    const isPersistent = this.consecutiveFlags >= this.persistence;

    // Cooldown check
    const now = new Date(timestamp);
    let inCooldown = false;
    if (this.lastAnomalyTime) {
      const minutesSince = (now - this.lastAnomalyTime) / 1000 / 60;
      inCooldown = minutesSince < this.cooldownMinutes;
    }

    const isAnomaly = isPersistent && !inCooldown;

    if (isAnomaly) {
      this.lastAnomalyTime = now;
      this.consecutiveFlags = 0; // Reset after triggering
    }

    // Calculate severity
    const severity = isAnomaly ? this._calculateSeverity(z) : null;

    // Calculate confidence from signals
    const confidence = this._calculateConfidence(signals);

    // Generate explanation
    const explanation = isAnomaly ? this._generateExplanation(price, z, rule, std, severity, signals) : null;

    return {
      t: timestamp,
      price,
      mean: this.mean,
      std,
      z,
      is_anomaly: isAnomaly,
      rule: isAnomaly ? rule : null,
      severity,
      signals: isAnomaly ? signals : null,
      confidence: isAnomaly ? confidence : 0,
      explanation
    };
  }

  /**
   * Calculate multiple detection signals for fusion
   */
  _calculateSignals(price, std) {
    // Signal 1: Z-score (statistical deviation)
    let z_score = 0;
    if (std > 0.01) {
      z_score = (price - this.mean) / std;
    } else {
      z_score = this._calculateMADScore(price);
    }
    const z_triggered = Math.abs(z_score) >= this.zThreshold;

    // Signal 2: Volatility spike (recent std vs long-term)
    const recentWindow = this.window.slice(-Math.min(10, this.window.length));
    const recentMean = recentWindow.reduce((a, b) => a + b, 0) / recentWindow.length;
    const recentVariance = recentWindow.reduce((sum, p) => sum + Math.pow(p - recentMean, 2), 0) / recentWindow.length;
    const recentStd = Math.sqrt(recentVariance);
    const volatility_ratio = std > 0 ? recentStd / std : 0;
    const volatility_triggered = volatility_ratio > 1.5; // 50% increase in volatility

    // Signal 3: Price velocity (rate of change)
    const velocity = this.window.length >= 2 
      ? Math.abs((this.window[this.window.length - 1] - this.window[this.window.length - 2]) / this.window[this.window.length - 2]) * 100
      : 0;
    const velocity_triggered = velocity > 1.0; // >1% per tick

    return {
      z_score,
      z_triggered,
      volatility_ratio,
      volatility_triggered,
      velocity,
      velocity_triggered
    };
  }

  /**
   * Calculate overall confidence from multiple signals
   */
  _calculateConfidence(signals) {
    const weights = {
      z_score: 0.5,        // 50% - Primary indicator
      volatility: 0.3,     // 30% - Market condition
      velocity: 0.2        // 20% - Rate of change
    };

    let confidence = 0;
    if (signals.z_triggered) confidence += weights.z_score;
    if (signals.volatility_triggered) confidence += weights.volatility;
    if (signals.velocity_triggered) confidence += weights.velocity;

    return Math.round(confidence * 100); // 0-100%
  }

  /**
   * Get current configuration
   */
  getConfig() {
    return {
      window: this.windowSize,
      k: this.zThreshold,
      mad_k: this.madThreshold,
      persistence: this.persistence,
      cooldown_minutes: this.cooldownMinutes
    };
  }

  /**
   * Calculate severity level based on z-score
   * @returns {Object} { level: 'info'|'warning'|'critical'|'emergency', emoji: '🔵'|'🟡'|'🔴'|'⚫', color: '#...' }
   */
  _calculateSeverity(z) {
    const absZ = Math.abs(z);
    
    if (absZ >= 10) {
      return { 
        level: 'emergency', 
        emoji: '⚫', 
        color: '#9c27b0', 
        label: 'EMERGENCY',
        description: 'Extreme market event - possible crash, flash spike, or data error'
      };
    } else if (absZ >= 5) {
      return { 
        level: 'critical', 
        emoji: '🔴', 
        color: '#f44336', 
        label: 'CRITICAL',
        description: 'Major deviation - likely significant market news or whale activity'
      };
    } else if (absZ >= 3) {
      return { 
        level: 'warning', 
        emoji: '🟡', 
        color: '#ff9800', 
        label: 'WARNING',
        description: 'Moderate anomaly - increased volatility or emerging trend'
      };
    } else {
      return { 
        level: 'info', 
        emoji: '🔵', 
        color: '#2196f3', 
        label: 'INFO',
        description: 'Minor deviation - normal market fluctuation'
      };
    }
  }

  /**
   * Generate natural language explanation for anomaly
   */
  _generateExplanation(price, z, rule, std, severity, signals) {
    const direction = z > 0 ? 'spiked' : 'dropped';
    const percentChange = Math.abs(((price - this.mean) / this.mean) * 100).toFixed(2);
    const sigma = Math.abs(z).toFixed(1);
    const priceFormatted = `₹${price.toLocaleString('en-IN')}`;
    const meanFormatted = `₹${this.mean.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    
    // Start with severity indicator
    let explanation = `${severity.emoji} ${severity.label}: BTC/INR ${direction} ${percentChange}% to ${priceFormatted}. `;
    explanation += `This is ${sigma} standard deviations ${z > 0 ? 'above' : 'below'} `;
    explanation += `the ${this.windowSize}-tick rolling average (${meanFormatted}). `;
    
    // Add multi-signal context
    const triggeredSignals = [];
    if (signals.z_triggered) triggeredSignals.push('Statistical deviation');
    if (signals.volatility_triggered) triggeredSignals.push(`Volatility spike (${signals.volatility_ratio.toFixed(1)}x)`);
    if (signals.velocity_triggered) triggeredSignals.push(`High velocity (${signals.velocity.toFixed(2)}% per tick)`);
    
    if (triggeredSignals.length > 1) {
      explanation += `Multiple signals detected: ${triggeredSignals.join(', ')}. `;
    }
    
    // Add context based on detection method
    if (rule === 'z_score') {
      explanation += `Detected via statistical Z-score analysis (threshold: ${this.zThreshold}). `;
    } else if (rule === 'mad_fallback') {
      explanation += `Detected via MAD (Median Absolute Deviation) due to low variance period. `;
    } else if (rule === 'synthetic') {
      explanation += `This is a synthetic test anomaly. `;
    }
    
    // Add severity-based context
    explanation += severity.description;
    
    return explanation;
  }

  /**
   * Get current configuration
   */
  getConfig() {
    return {
      window: this.windowSize,
      k: this.zThreshold,
      mad_k: this.madThreshold,
      persistence: this.persistence,
      cooldown_min: this.cooldownMinutes
    };
  }

  /**
   * Calculate standard deviation
   */
  _getStd() {
    if (this.count < 2) return 0;
    return Math.sqrt(this.m2 / this.count);
  }

  /**
   * Recalculate stats from scratch (when removing from window)
   */
  _recalculateStats() {
    this.count = this.window.length;
    this.mean = this.window.reduce((sum, p) => sum + p, 0) / this.count;
    this.m2 = this.window.reduce((sum, p) => sum + Math.pow(p - this.mean, 2), 0);
  }

  /**
   * Calculate MAD-based Z-score
   * MAD = median(|x_i - median(x)|)
   * z_mad = |x - median(x)| / MAD
   */
  _calculateMADScore(price) {
    if (this.window.length < 3) return 0;

    const sorted = [...this.window].sort((a, b) => a - b);
    const median = this._median(sorted);
    const deviations = sorted.map(p => Math.abs(p - median));
    const mad = this._median(deviations);

    if (mad < 0.01) return 0;
    return Math.abs(price - median) / mad;
  }

  /**
   * Calculate median
   */
  _median(sortedArray) {
    const mid = Math.floor(sortedArray.length / 2);
    if (sortedArray.length % 2 === 0) {
      return (sortedArray[mid - 1] + sortedArray[mid]) / 2;
    }
    return sortedArray[mid];
  }

  /**
   * Update configuration dynamically
   */
  updateConfig(updates) {
    if (updates.windowSize !== undefined) this.windowSize = updates.windowSize;
    if (updates.zThreshold !== undefined) this.zThreshold = updates.zThreshold;
    if (updates.madThreshold !== undefined) this.madThreshold = updates.madThreshold;
    if (updates.persistence !== undefined) this.persistence = updates.persistence;
    if (updates.cooldownMinutes !== undefined) this.cooldownMinutes = updates.cooldownMinutes;
  }
}
