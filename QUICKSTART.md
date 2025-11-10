# Quick Setup Guide

## 🚀 Get Started in 2 Minutes

### 1. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/bits-anomaly-analyser.git
cd bits-anomaly-analyser
npm install
```

### 2. Configure API Key

```bash
# Windows PowerShell
"COINGECKO_API_KEY=CG-Br5vrkiqHz9RLUNjXeG2KFjc" | Out-File -FilePath .env -Encoding ASCII

# Linux/Mac
echo "COINGECKO_API_KEY=CG-Br5vrkiqHz9RLUNjXeG2KFjc" > .env
```

### 3. Start the Agent

```bash
npm run dev
```

### 4. Open Dashboard

Navigate to: **http://localhost:3000**

### 5. Test Anomaly Detection

Wait 60 seconds for baseline data, then:

```bash
# Windows PowerShell
curl.exe -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d '{\"factor\":1.002}'

# Linux/Mac
curl -X POST http://localhost:3000/test/spike -H "Content-Type: application/json" -d '{"factor":1.002}'
```

Refresh dashboard to see the anomaly!

---

## 📊 What You'll See

- **Real-time price chart** updating every 20 seconds
- **Z-score visualization** showing statistical deviations
- **Anomaly table** with colored severity badges (🔵🟡🔴⚫)
- **Expandable signal breakdown** showing why each anomaly was detected
- **System metrics** (uptime, latency, polls, errors)

---

## 🧪 Testing Features

### Inject Different Severity Levels

```bash
# WARNING (z ≈ 4)
curl -X POST http://localhost:3000/test/spike -d '{"factor":1.0005}'

# CRITICAL (z ≈ 7)
curl -X POST http://localhost:3000/test/spike -d '{"factor":1.001}'

# EMERGENCY (z ≈ 12)
curl -X POST http://localhost:3000/test/spike -d '{"factor":1.002}'
```

### Check API Endpoints

```bash
# Recent price history
curl http://localhost:3000/timeseries

# Detected anomalies
curl http://localhost:3000/anomalies

# System metrics
curl http://localhost:3000/stats
```

### Export Data

Click "Export CSV" button in dashboard to download anomaly history.

---

## 🐛 Troubleshooting

### Port 3000 Already in Use

```bash
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Linux/Mac
lsof -ti:3000 | xargs kill
```

### No Anomalies Detected

- Wait 60+ seconds for baseline (need 60 ticks minimum)
- Price must vary (std > 0)
- Try larger spike: `{"factor":1.005}` (0.5% increase)

### Dashboard Shows No Data

- Check server is running: `http://localhost:3000/stats`
- Check browser console (F12) for errors
- Clear browser cache (Ctrl+Shift+R)

---

## 📚 Next Steps

- Read [`TESTING_GUIDE.md`](TESTING_GUIDE.md) for comprehensive testing
- Review [`ARCHITECTURE.md`](ARCHITECTURE.md) for system design
- Check [`AWS_ROADMAP.md`](AWS_ROADMAP.md) for cloud deployment

---

## 🎓 Understanding the Agent

### Observe → Reason → Act Loop

1. **OBSERVE**: Polls CoinGecko API every 20s
2. **REASON**: Evaluates 3 signals (z-score, volatility, velocity)
3. **ACT**: Generates alerts with severity and explanations

### Multi-Rule Fusion

Each price tick is evaluated against 3 independent signals:

- **Z-Score** (50% weight): Statistical deviation from mean
- **Volatility Ratio** (30% weight): Recent vs baseline volatility
- **Velocity** (20% weight): Rate of price change

**Confidence** = Sum of triggered signal weights (0-100%)

### Severity Levels

| Level | Z-Score | Meaning |
|-------|---------|---------|
| 🔵 INFO | z < 3 | Normal fluctuation |
| 🟡 WARNING | 3 ≤ z < 5 | Emerging trend |
| 🔴 CRITICAL | 5 ≤ z < 10 | Severe anomaly |
| ⚫ EMERGENCY | z ≥ 10 | Market event |

---

## 💡 Tips

- Let the system run for 5+ minutes to build solid baseline
- Higher `factor` values create stronger anomalies
- Use `POST /config` to tune detection sensitivity
- Check system metrics to monitor performance
- Export CSV for offline analysis in Excel/Python

---

**Built for BITS Pilani Hackathon 2025 - Track 3** 🚀
