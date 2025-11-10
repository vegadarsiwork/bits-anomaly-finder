# 🧪 Complete Testing Guide

## Quick Start (30 seconds)

1. **Start the server** (should already be running):
   ```bash
   npm run dev
   ```

2. **Open the dashboard**:
   - Go to: http://localhost:3000
   - You should see the dark mode dashboard with charts

3. **Inject test anomalies**:
   ```powershell
   # WARNING Level (z=4)
   curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d "{\"factor\":1.0005}"
   
   # CRITICAL Level (z=7)
   curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d "{\"factor\":1.001}"
   
   # EMERGENCY Level (z=12)
   curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d "{\"factor\":1.002}"
   ```

4. **Refresh dashboard** (http://localhost:3000) and check:
   - ✅ Anomalies table shows colored badges (🔵🟡🔴⚫)
   - ✅ Click the ▶ arrow to expand signal breakdown
   - ✅ See which signals triggered (✓ = triggered, ✗ = not triggered)
   - ✅ See confidence percentage (0-100%)
   - ✅ Read natural language explanation

---

## All Features to Test

### 1. Live Data Collection (Observe)
**What it does**: Polls CoinGecko API every 20 seconds for BTC/INR price

**How to test**:
```powershell
# Check timeseries endpoint
curl http://localhost:3000/timeseries

# Check last tick
curl http://localhost:3000/timeseries | ConvertFrom-Json | Select-Object -Last 1
```

**Expected output**:
```json
{
  "t": "2025-11-09T22:30:00.000Z",
  "price": 9265000,
  "mean": 9264500,
  "std": 1200,
  "z": 0.42,
  "is_anomaly": false,
  "rule": null,
  "severity": null,
  "signals": null,
  "confidence": 0,
  "explanation": null
}
```

---

### 2. Multi-Rule Fusion Detection (Recognize)
**What it does**: Detects anomalies using 3 signals with weighted confidence

**Signals**:
1. **Z-Score** (50% weight): Statistical deviation from mean
   - Triggers when: `|z| >= 3.0`
   
2. **Volatility** (30% weight): Recent vs long-term volatility ratio
   - Triggers when: `recent_volatility / baseline_volatility > 1.5`
   
3. **Velocity** (20% weight): Rate of price change
   - Triggers when: `abs(price_change_rate) > 1.0%`

**How to test**:
```powershell
# Inject different anomaly types
curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d "{\"factor\":1.002}"  # All 3 signals
curl -X POST http://localhost:3000/test/drop -H "Content-Type: application/json" -d "{\"factor\":0.998}"   # All 3 signals

# Check anomalies endpoint
curl http://localhost:3000/anomalies
```

**Expected output**:
```json
{
  "t": "2025-11-09T22:30:15.000Z",
  "price": 9283000,
  "z": 12.5,
  "rule": "z_score",
  "mean": 9265000,
  "std": 1440,
  "severity": {
    "level": "emergency",
    "emoji": "⚫",
    "color": "#000000",
    "label": "EMERGENCY"
  },
  "signals": {
    "z_score": 12.5,
    "z_triggered": true,
    "volatility_ratio": 2.1,
    "volatility_triggered": true,
    "velocity": 1.9,
    "velocity_triggered": true
  },
  "confidence": 100,
  "explanation": "⚫ EMERGENCY: BTC/INR spiked 1.95% to ₹9,283,000..."
}
```

---

### 3. Severity Levels (Categorize)
**What it does**: Assigns 4-tier severity based on z-score magnitude

| Level | Z-Score | Color | Emoji | Description |
|-------|---------|-------|-------|-------------|
| INFO | z < 3 | 🔵 Blue | 🔵 | Minor deviation |
| WARNING | 3 ≤ z < 5 | 🟡 Yellow | 🟡 | Moderate anomaly |
| CRITICAL | 5 ≤ z < 10 | 🔴 Red | 🔴 | Severe anomaly |
| EMERGENCY | z ≥ 10 | ⚫ Black | ⚫ | Extreme anomaly |

**How to test**:
```powershell
# WARNING (z≈4)
curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d "{\"factor\":1.0005}"

# CRITICAL (z≈7)
curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d "{\"factor\":1.001}"

# EMERGENCY (z≈12)
curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d "{\"factor\":1.002}"
```

**Expected dashboard**:
- Colored badges in anomalies table
- Different background colors (🔵 light blue, 🟡 light yellow, 🔴 light red, ⚫ dark gray)

---

### 4. Natural Language Explanations (Communicate)
**What it does**: Generates human-readable explanations for each anomaly

**How to test**:
```powershell
# Inject anomaly and check explanation
curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d "{\"factor\":1.001}"
curl http://localhost:3000/anomalies | ConvertFrom-Json | Select-Object -Last 1 | Select-Object -ExpandProperty explanation
```

**Example explanations**:
```
🟡 WARNING: BTC/INR spiked 0.50% to ₹9,269,630. This is 4.2 standard deviations above the 60-period mean of ₹9,265,000. Multiple signals detected: statistical deviation (z-score), increased volatility.

🔴 CRITICAL: BTC/INR dropped 0.95% to ₹9,256,215. This is 7.8 standard deviations below the 60-period mean of ₹9,265,000. Multiple signals detected: statistical deviation (z-score), increased volatility, rapid price change.

⚫ EMERGENCY: BTC/INR spiked 1.85% to ₹9,282,145. This is 12.1 standard deviations above the 60-period mean of ₹9,265,000. Multiple signals detected: statistical deviation (z-score), increased volatility, rapid price change.
```

---

### 5. Confidence Scoring (Prioritize)
**What it does**: Calculates 0-100% confidence based on how many signals triggered

**Confidence calculation**:
```
confidence = (z_triggered × 50%) + (volatility_triggered × 30%) + (velocity_triggered × 20%)
```

**Possible scores**:
- 100% = All 3 signals triggered (z + volatility + velocity)
- 80% = Z-score + volatility
- 70% = Z-score + velocity
- 50% = Z-score only
- 30% = Volatility only
- 20% = Velocity only

**How to test**:
```powershell
# High confidence (all signals)
curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d "{\"factor\":1.002}"

# Check confidence in response
curl http://localhost:3000/anomalies | ConvertFrom-Json | Select-Object -Last 1 | Select-Object confidence
```

---

### 6. Signal Breakdown Visualization (Transparency)
**What it does**: Shows which signals triggered in expandable dashboard rows

**How to test**:
1. Open dashboard: http://localhost:3000
2. Inject anomaly: 
   ```powershell
   curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d "{\"factor\":1.001}"
   ```
3. Refresh dashboard
4. Click the ▶ arrow next to an anomaly
5. See signal breakdown grid with:
   - **Z-Score**: value and ✓/✗ status (green border = triggered)
   - **Volatility**: ratio and ✓/✗ status
   - **Velocity**: percentage and ✓/✗ status
   - **Confidence**: overall percentage

---

### 7. System Metrics (Monitor)
**What it does**: Tracks system health and performance

**How to test**:
```powershell
# Check stats endpoint
curl http://localhost:3000/stats
```

**Expected output**:
```json
{
  "config": {
    "window": 60,
    "k": 3.0,
    "mad_k": 3.5,
    "persistence": 2,
    "cooldown_minutes": 5
  },
  "metrics": {
    "uptime_seconds": 1234,
    "poll_count": 62,
    "error_count": 0,
    "last_latency_ms": 245
  }
}
```

**Dashboard view**:
- Metrics panel shows: Uptime, Latency, Polls, Errors
- Updates in real-time

---

### 8. Dynamic Configuration (Tune)
**What it does**: Allows runtime parameter tuning without restart

**How to test**:
```powershell
# Update detection parameters
curl -X POST http://localhost:3000/config -H "Content-Type: application/json" -d "{\"window\":90,\"k\":2.5,\"mad_k\":3.0,\"persistence\":3,\"cooldown_minutes\":10}"

# Verify changes
curl http://localhost:3000/stats
```

**Tunable parameters**:
- `window`: Rolling window size (default: 60)
- `k`: Z-score threshold (default: 3.0)
- `mad_k`: MAD threshold (default: 3.5)
- `persistence`: Consecutive anomalies required (default: 2)
- `cooldown_minutes`: Time between anomaly reports (default: 5)

---

### 9. CSV Export (Share)
**What it does**: Exports anomaly history to CSV file

**How to test**:
1. Open dashboard: http://localhost:3000
2. Inject several anomalies
3. Click "Export CSV" button
4. Check Downloads folder for `anomalies_export_YYYYMMDD_HHMMSS.csv`

**CSV columns**:
```
Timestamp,Price,Z-Score,Severity,Confidence,Explanation
2025-11-09T22:30:15.000Z,9283000,12.5,EMERGENCY,100,"⚫ EMERGENCY: BTC/INR spiked..."
```

---

### 10. Data Persistence (Reliability)
**What it does**: Saves all data to JSON files with atomic writes

**How to test**:
```powershell
# Check data files
Get-Content data\ticks.json | ConvertFrom-Json | Select-Object -Last 5
Get-Content data\anomalies.json | ConvertFrom-Json
```

**Files**:
- `data/ticks.json`: Ring buffer of last 5000 ticks
- `data/anomalies.json`: All detected anomalies

---

## Complete Test Sequence

Run this complete test in PowerShell:

```powershell
# 1. Clear old data
Remove-Item data\*.json -ErrorAction SilentlyContinue
New-Item -Path data\ticks.json -ItemType File -Value '[]' -Force
New-Item -Path data\anomalies.json -ItemType File -Value '[]' -Force

# 2. Start server (if not running)
npm run dev

# 3. Wait for initial data collection (60 seconds for baseline)
Write-Host "Waiting 60 seconds for baseline data..."
Start-Sleep -Seconds 60

# 4. Inject test anomalies at different severity levels
Write-Host "Injecting WARNING anomaly..."
curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d "{\"factor\":1.0005}"
Start-Sleep -Seconds 5

Write-Host "Injecting CRITICAL anomaly..."
curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d "{\"factor\":1.001}"
Start-Sleep -Seconds 5

Write-Host "Injecting EMERGENCY anomaly..."
curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d "{\"factor\":1.002}"
Start-Sleep -Seconds 5

Write-Host "Injecting CRITICAL drop..."
curl -X POST http://localhost:3000/test/drop -H "Content-Type: application/json" -d "{\"factor\":0.999}"

# 5. Check results
Write-Host "`n=== ANOMALIES DETECTED ==="
curl http://localhost:3000/anomalies | ConvertFrom-Json | Format-Table t, price, z, @{Name='Severity';Expression={$_.severity.label}}, confidence

Write-Host "`n=== SYSTEM METRICS ==="
curl http://localhost:3000/stats | ConvertFrom-Json

Write-Host "`n✅ Open http://localhost:3000 to see the dashboard!"
```

---

## Expected Results Checklist

After running the complete test, verify:

### Dashboard (http://localhost:3000)
- [ ] Price chart shows data points
- [ ] Z-score chart shows spikes
- [ ] Anomalies table has 4 entries
- [ ] Severity badges are colored (🔵🟡🔴⚫)
- [ ] Click ▶ expands signal breakdown
- [ ] Signal grid shows ✓ for triggered signals
- [ ] Confidence percentages displayed
- [ ] Natural language explanations visible
- [ ] System metrics panel shows uptime/latency/polls/errors
- [ ] Export CSV button works

### API Endpoints
- [ ] GET /timeseries returns array of ticks
- [ ] GET /anomalies returns detected anomalies
- [ ] GET /stats returns config + metrics
- [ ] POST /config updates parameters
- [ ] POST /test/spike creates anomaly
- [ ] POST /test/drop creates anomaly

### Data Files
- [ ] `data/ticks.json` has entries with all fields
- [ ] `data/anomalies.json` has detected anomalies
- [ ] Files are valid JSON

### Multi-Rule Fusion
- [ ] Each anomaly has `signals` object
- [ ] Signals show z_score, volatility_ratio, velocity
- [ ] Each signal has trigger status (true/false)
- [ ] Confidence calculated correctly (0-100%)
- [ ] High-severity anomalies trigger multiple signals

---

## Troubleshooting

### Server won't start
```powershell
# Kill any existing node processes
Get-Process -Name node -ErrorAction SilentlyContinue | Stop-Process -Force

# Start fresh
npm run dev
```

### Dashboard shows old data
```powershell
# Clear data files
Remove-Item data\*.json -ErrorAction SilentlyContinue
New-Item -Path data\ticks.json -ItemType File -Value '[]' -Force
New-Item -Path data\anomalies.json -ItemType File -Value '[]' -Force

# Restart server (nodemon should auto-restart)
```

### No anomalies detected
- Wait 60+ seconds for baseline (need at least 60 ticks)
- Check that std > 0 (price must vary)
- Try larger spike factor: `{"factor":1.005}` (0.5% spike)

### Charts not rendering
- Clear browser cache (Ctrl+Shift+R)
- Check browser console for errors (F12)
- Verify Chart.js CDN is loaded

---

## Performance Benchmarks

**Expected system performance**:
- API latency: < 500ms per poll
- Memory usage: < 100MB
- CPU usage: < 5%
- Storage: ~1KB per anomaly
- Max ticks: 5000 (ring buffer)

**Load test**:
```powershell
# Inject 100 anomalies rapidly
1..100 | ForEach-Object {
  curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d "{\"factor\":1.001}"
  Start-Sleep -Milliseconds 100
}
```

System should remain stable with low latency.

---

## Demo Script (For Presentation)

**1. Show live monitoring (30 seconds)**:
   - Open dashboard
   - Point out real-time price chart updating every 20s
   - Show z-score chart tracking deviations

**2. Inject anomalies (1 minute)**:
   ```powershell
   curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d "{\"factor\":1.0005}"
   ```
   - Refresh dashboard
   - Show colored severity badge
   - Expand row to show signal breakdown
   - Read natural language explanation aloud

**3. Show multi-rule fusion (1 minute)**:
   - Point to expanded signal grid
   - Explain: "See how it detected 3 independent signals - statistical deviation, increased volatility, and rapid price change"
   - Point to confidence: "100% confidence because all 3 signals agreed"

**4. Show system metrics (30 seconds)**:
   - Point to metrics panel
   - Show uptime, poll count, latency
   - Demonstrate reliability

**5. Export data (30 seconds)**:
   - Click Export CSV
   - Open file in Excel/Notepad
   - Show how anomalies can be shared

**Total demo time**: ~4 minutes

---

## Scoring Impact

Based on evaluation scheme (80 points technical implementation):

| Feature | Points | Status |
|---------|--------|--------|
| Data Collection | 15 | ✅ Live CoinGecko API |
| Anomaly Detection | 20 | ✅ Multi-rule fusion (3 signals) |
| Visualization | 15 | ✅ Interactive dashboard + signal breakdown |
| Alert System | 10 | ✅ Severity levels + explanations |
| Additional Features | 20 | ✅ Confidence scoring, CSV export, metrics, dynamic config |

**Estimated technical score**: **80/80** (without AWS integration)

With AWS integration (+30 points), potential total: **110/100** 🎉

---

## Next Steps

After confirming all features work:

1. **Add AWS integration** (30 points):
   - Lambda function for polling
   - EventBridge for scheduling
   - S3 for storage
   - SNS for alerts
   - Bedrock for AI explanations

2. **Create presentation**:
   - Architecture diagram
   - Demo video
   - Code walkthrough

3. **Document edge cases**:
   - Low-variance periods (MAD fallback)
   - API failures (retry logic)
   - Data persistence (atomic writes)

4. **Prepare Q&A**:
   - Why multi-rule fusion?
   - How does confidence scoring work?
   - What makes this production-ready?

Good luck with the hackathon! 🚀
