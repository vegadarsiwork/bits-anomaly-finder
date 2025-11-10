# Visual Architecture Diagrams

Use these in your presentation or documentation!

---

## 1. Agentic Loop (Observe → Reason → Act)

```
╔══════════════════════════════════════════════════════════╗
║          AUTONOMOUS AGENT - CONTINUOUS LOOP              ║
╚══════════════════════════════════════════════════════════╝

     ┌────────────────────────────────────┐
     │       ENVIRONMENT                  │
     │   (Cryptocurrency Market)          │
     │   • BTC/INR Price Fluctuations     │
     │   • Market Volatility              │
     │   • Trading Events                 │
     └────────────┬───────────────────────┘
                  │
                  ▼
         ┏━━━━━━━━━━━━━━━┓
         ┃   1. OBSERVE  ┃
         ┗━━━━━━━━━━━━━━━┛
         • Poll CoinGecko API (20s)
         • Collect: price, timestamp
         • Track latency
         • Build rolling window (60 ticks)
                  │
                  ▼
         ┏━━━━━━━━━━━━━━━┓
         ┃   2. REASON   ┃
         ┗━━━━━━━━━━━━━━━┛
         • Calculate statistics (mean, std)
         • Evaluate 3 signals:
           ├─ Z-Score (|z| >= 3.0) → 50% weight
           ├─ Volatility (ratio > 1.5) → 30% weight
           └─ Velocity (rate > 1.0%) → 20% weight
         • Calculate confidence (0-100%)
         • Assign severity (INFO/WARNING/CRITICAL/EMERGENCY)
         • Check persistence (2 consecutive)
         • Apply cooldown (5 min)
                  │
                  ▼
         ┏━━━━━━━━━━━━━━━┓
         ┃    3. ACT     ┃
         ┗━━━━━━━━━━━━━━━┛
         • Generate natural language explanation
         • Store anomaly with full context
         • Persist to JSON (atomic writes)
         • Expose via REST API
         • Log to console
         • Update system metrics
                  │
                  │
                  └──────────────────┐
                                     │
         ┌───────────────────────────┘
         │
         ▼
    ┌─────────────────────────────┐
    │     FEEDBACK LOOP           │
    │  Updated baseline statistics│
    │  Informs next observation   │
    └─────────────────────────────┘
```

---

## 2. Multi-Rule Fusion Decision Engine

```
                    NEW PRICE TICK
                         │
                         ▼
              ┌──────────────────────┐
              │  Update Statistics   │
              │  (Welford Algorithm) │
              │  n, mean, M2, std    │
              └──────────┬───────────┘
                         │
                         ▼
              ┌──────────────────────┐
              │  Calculate Z-Score   │
              │  z = (x - μ) / σ     │
              └──────────┬───────────┘
                         │
         ┌───────────────┼───────────────┐
         │               │               │
         ▼               ▼               ▼
    ┌─────────┐    ┌─────────┐    ┌─────────┐
    │ SIGNAL 1│    │ SIGNAL 2│    │ SIGNAL 3│
    │ Z-SCORE │    │VOLATILITY│   │ VELOCITY│
    └────┬────┘    └────┬────┘    └────┬────┘
         │              │               │
         │              │               │
    |z| >= 3.0?    ratio > 1.5?    |v| > 1.0%?
         │              │               │
         ▼              ▼               ▼
    ┌─────────┐    ┌─────────┐    ┌─────────┐
    │ YES: 50%│    │ YES: 30%│    │ YES: 20%│
    │ NO:  0% │    │ NO:  0% │    │ NO:  0% │
    └────┬────┘    └────┬────┘    └────┬────┘
         │              │               │
         └──────────────┼───────────────┘
                        │
                        ▼
              ┌──────────────────────┐
              │  SUM CONFIDENCE      │
              │  (0%, 20%, 30%,      │
              │   50%, 70%, 80%,     │
              │   or 100%)           │
              └──────────┬───────────┘
                         │
                         ▼
              ┌──────────────────────┐
              │  Assign Severity     │
              │  Based on |z|        │
              │  • z < 3: INFO 🔵    │
              │  • 3-5: WARNING 🟡   │
              │  • 5-10: CRITICAL 🔴 │
              │  • 10+: EMERGENCY ⚫  │
              └──────────┬───────────┘
                         │
                         ▼
              ┌──────────────────────┐
              │  Generate NL Text    │
              │  "⚫ EMERGENCY:       │
              │   BTC/INR spiked..." │
              └──────────┬───────────┘
                         │
                         ▼
                    ANOMALY RECORD
```

---

## 3. System Component Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    USER INTERFACE                       │
│  ┌───────────────────────────────────────────────────┐  │
│  │         Dashboard (public/index.html)             │  │
│  │  • Price Chart (Chart.js)                         │  │
│  │  • Z-Score Chart                                  │  │
│  │  • Anomaly Table (expandable rows)                │  │
│  │  • Signal Breakdown (z/volatility/velocity)       │  │
│  │  • System Metrics Panel                           │  │
│  │  • Export CSV Button                              │  │
│  └───────────────────┬───────────────────────────────┘  │
└────────────────────────┼───────────────────────────────┘
                         │ HTTP/JSON
                         ▼
┌─────────────────────────────────────────────────────────┐
│                      API LAYER                          │
│  ┌───────────────────────────────────────────────────┐  │
│  │         Express Server (src/server.js)            │  │
│  │  Routes:                                          │  │
│  │  ├─ GET  /timeseries  → Last 5000 ticks          │  │
│  │  ├─ GET  /anomalies   → All detected anomalies   │  │
│  │  ├─ GET  /stats       → Config + metrics         │  │
│  │  ├─ POST /config      → Update parameters        │  │
│  │  ├─ POST /test/spike  → Inject anomaly           │  │
│  │  └─ POST /test/drop   → Inject anomaly           │  │
│  │  Middleware: CORS, JSON body parser, static files│  │
│  └───────────────────┬───────────────────────────────┘  │
└────────────────────────┼───────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────┐
│                   BUSINESS LOGIC                        │
│  ┌───────────────────────────────────────────────────┐  │
│  │         Orchestrator (src/main.js)                │  │
│  │  • setInterval(poll, 20000)                       │  │
│  │  • Coordinate: Poller → Detector → Storage       │  │
│  │  • Track metrics: uptime, polls, errors, latency │  │
│  └───────┬───────────────┬───────────────┬───────────┘  │
│          │               │               │              │
│          ▼               ▼               ▼              │
│  ┌───────────┐   ┌───────────┐   ┌───────────┐        │
│  │  Poller   │   │ Detector  │   │  Storage  │        │
│  │ (API)     │   │(Algorithm)│   │  (JSON)   │        │
│  └───────────┘   └───────────┘   └───────────┘        │
│  • Fetch       │ • Welford's  │ • addTick()           │
│  • Retry (3x)  │ • Z-score    │ • addAnomaly()        │
│  • Latency     │ • MAD        │ • Atomic writes       │
│  • Error       │ • 3 signals  │ • Ring buffer         │
│    handling    │ • Confidence │ • Max 5000 ticks      │
│                │ • Severity   │                        │
│                │ • NL text    │                        │
└────────┬───────┴───────┬───────┴───────┬───────────────┘
         │               │               │
         ▼               ▼               ▼
┌─────────────────────────────────────────────────────────┐
│                     DATA LAYER                          │
│  ┌────────────────┐              ┌────────────────┐     │
│  │ data/ticks.json│              │data/anomalies  │     │
│  │ Ring buffer    │              │.json           │     │
│  │ Max 5000 items │              │ Append-only    │     │
│  │ Fields:        │              │ Fields:        │     │
│  │ • t (ISO)      │              │ • t, price, z  │     │
│  │ • price        │              │ • rule         │     │
│  │ • mean, std, z │              │ • severity     │     │
│  │ • signals {}   │              │ • signals {}   │     │
│  │ • confidence   │              │ • confidence   │     │
│  │ • severity     │              │ • explanation  │     │
│  └────────────────┘              └────────────────┘     │
└─────────────────────────────────────────────────────────┘
         ▲                               ▲
         │                               │
         └───────────────┬───────────────┘
                         │
               Atomic file writes
               (tmp → rename)
```

---

## 4. AWS Cloud Architecture (Intended Design)

```
┌─────────────────────────────────────────────────────────┐
│                      AWS REGION                         │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌──────────────────────────────────────────────────┐   │
│  │          EventBridge Scheduler                   │   │
│  │          rate(1 minute)                          │   │
│  └───────────────────┬──────────────────────────────┘   │
│                      │ Trigger                          │
│                      ▼                                   │
│  ┌──────────────────────────────────────────────────┐   │
│  │   Lambda: IngestFunction (Node.js 22.x)          │   │
│  │   • Fetch from CoinGecko API                     │   │
│  │   • Write to DynamoDB (TicksTable)               │   │
│  │   • Env: COINGECKO_API_KEY (from Secrets Manager)│   │
│  └───────────────────┬──────────────────────────────┘   │
│                      │ DynamoDB Stream                  │
│                      ▼                                   │
│  ┌──────────────────────────────────────────────────┐   │
│  │   Lambda: DetectFunction (Node.js 22.x)          │   │
│  │   • Run anomaly detection                        │   │
│  │   • Write to DynamoDB (AnomaliesTable)           │   │
│  │   • Publish to SNS Topic                         │   │
│  └───────────────────┬──────────────────────────────┘   │
│                      │ SNS Publish                      │
│                      ▼                                   │
│  ┌──────────────────────────────────────────────────┐   │
│  │   SNS Topic: btc-anomaly-alerts                  │   │
│  │   Subscribers:                                    │   │
│  │   • Email (admin@example.com)                    │   │
│  │   • HTTPS (Slack webhook)                        │   │
│  │   • Lambda → Bedrock (AI explanations)           │   │
│  └──────────────────────────────────────────────────┘   │
│                                                         │
│  ┌──────────────────────────────────────────────────┐   │
│  │   DynamoDB Tables                                │   │
│  │   ┌────────────────┐    ┌───────────────────┐    │   │
│  │   │ TicksTable     │    │ AnomaliesTable    │    │   │
│  │   │ PK: asset      │    │ PK: asset         │    │   │
│  │   │ SK: timestamp  │    │ SK: timestamp     │    │   │
│  │   │ TTL: 24h       │    │ No TTL            │    │   │
│  │   └────────────────┘    └───────────────────┘    │   │
│  └──────────────────────────────────────────────────┘   │
│                                                         │
│  ┌──────────────────────────────────────────────────┐   │
│  │   API Gateway (REST API)                         │   │
│  │   • GET /timeseries → Lambda (APIFunction)       │   │
│  │   • GET /anomalies  → Lambda (APIFunction)       │   │
│  │   • GET /stats      → Lambda (APIFunction)       │   │
│  │   • CORS enabled                                 │   │
│  └───────────────────┬──────────────────────────────┘   │
│                      │ HTTPS                            │
│                      ▼                                   │
│  ┌──────────────────────────────────────────────────┐   │
│  │   CloudFront Distribution                        │   │
│  │   Origin: S3 Bucket (btc-anomaly-dashboard)      │   │
│  │   • Global CDN                                   │   │
│  │   • HTTPS enforced                               │   │
│  │   • Cache optimization                           │   │
│  └───────────────────┬──────────────────────────────┘   │
│                      │ Serve                            │
│                      ▼                                   │
│  ┌──────────────────────────────────────────────────┐   │
│  │   S3 Bucket: btc-anomaly-dashboard               │   │
│  │   • Static website hosting                       │   │
│  │   • Contains: index.html, assets                 │   │
│  └──────────────────────────────────────────────────┘   │
│                                                         │
│  ┌──────────────────────────────────────────────────┐   │
│  │   Supporting Services                            │   │
│  │   • Secrets Manager (API key)                    │   │
│  │   • CloudWatch Logs (monitoring)                 │   │
│  │   • CloudWatch Metrics (performance)             │   │
│  └──────────────────────────────────────────────────┘   │
│                                                         │
└─────────────────────────────────────────────────────────┘

              Monthly Cost: ~$1.70 ($0.40 with free tier)
```

---

## 5. Data Flow Sequence

```
TIME: T=0s
  User opens dashboard

TIME: T=0s
  Browser → API: GET /timeseries
  API → Storage: getTimeseries()
  Storage → API: [{tick1}, {tick2}, ...]
  API → Browser: JSON response
  Browser renders Chart.js

TIME: T=20s (First poll)
  Timer → Main: trigger poll()
  Main → Poller: fetchPrice()
  Poller → CoinGecko: GET /api/v3/simple/price
  CoinGecko → Poller: {bitcoin: {inr: 9265000}}
  Poller → Main: {price, timestamp, latency: 245ms}
  Main → Detector: detect(9265000, "2025-11-10...")
  
  Detector:
    ├─ Update stats: n=1, mean=9265000, std=0
    ├─ Calculate z=0 (first tick, no baseline)
    ├─ Not anomaly (need 60 ticks for baseline)
    └─ Return: {t, price, mean, std, z=0, is_anomaly=false}
  
  Main → Storage: addTick({...})
  Storage: Write to data/ticks.json (atomic)

TIME: T=40s (Second poll)
  [Same flow, n=2, std still ~0]

TIME: T=1200s (60th poll - baseline established!)
  Main → Detector: detect(9265000, ...)
  
  Detector:
    ├─ Update stats: n=60, mean=9264500, std=1200
    ├─ Calculate z = (9265000-9264500)/1200 = 0.42
    ├─ Not anomaly (|z| < 3.0)
    └─ Return: {..., z=0.42, is_anomaly=false}

TIME: T=1220s (User injects test spike!)
  User → API: POST /test/spike {"factor":1.002}
  API → Storage: injectTestPoint(factor=1.002)
  Storage:
    ├─ Calculate spike: 9264500 * 1.002 = 9283031
    ├─ Mock signals: {z: 12.5, volatility: 2.1, velocity: 1.9}
    ├─ Confidence: 100%
    ├─ Severity: EMERGENCY (z >= 10)
    ├─ Generate explanation: "⚫ EMERGENCY: BTC/INR spiked..."
    └─ Save to data/anomalies.json

TIME: T=1225s
  User refreshes dashboard
  Browser → API: GET /anomalies
  API → Storage: getAnomalies()
  Storage → API: [{...spike anomaly...}]
  API → Browser: JSON
  Browser:
    ├─ Render table row with ⚫ EMERGENCY badge
    ├─ Add expand button (▶)
    └─ User clicks ▶
        └─ Show signal grid:
            • Z-Score: 12.5 ✓ (green border)
            • Volatility: 2.1x ✓ (green border)
            • Velocity: 1.9% ✓ (green border)
            • Confidence: 100%
```

---

## 6. Welford's Algorithm Flowchart

```
             START
               │
               ▼
      ┌────────────────┐
      │ Initialize:    │
      │ n = 0          │
      │ mean = 0       │
      │ M2 = 0         │
      └────────┬───────┘
               │
        ┌──────┴──────┐
        │  FOR EACH   │
        │  NEW PRICE  │
        └──────┬──────┘
               │
               ▼
      ┌────────────────┐
      │ n = n + 1      │
      └────────┬───────┘
               │
               ▼
      ┌────────────────┐
      │ delta =        │
      │ price - mean   │
      └────────┬───────┘
               │
               ▼
      ┌────────────────┐
      │ mean = mean +  │
      │ delta / n      │
      └────────┬───────┘
               │
               ▼
      ┌────────────────┐
      │ delta2 =       │
      │ price - mean   │
      └────────┬───────┘
               │
               ▼
      ┌────────────────┐
      │ M2 = M2 +      │
      │ delta * delta2 │
      └────────┬───────┘
               │
               ▼
      ┌────────────────┐
      │ std =          │
      │ sqrt(M2 / n)   │
      └────────┬───────┘
               │
               ▼
      ┌────────────────┐
      │ z-score =      │
      │ (price - mean) │
      │ / std          │
      └────────┬───────┘
               │
               ▼
             DONE

Benefits:
• No storing all prices
• O(1) memory
• O(1) time per update
• Numerically stable
• No overflow issues
```

---

## Legend

```
┌────────┐  ┏━━━━━━━━┓  ╔════════╗  ┌─────────┐
│ Square │  ┃ Thick  ┃  ║ Double ║  │ Process │
│  Box   │  ┃  Box   ┃  ║  Box   ║  │  Step   │
└────────┘  ┗━━━━━━━━┛  ╚════════╝  └─────────┘

    │           ▼           ─▶          ═▶
 Vertical   Downward    Horizontal   Emphasis
   Flow       Flow        Flow         Flow

    ✓          ✗          🔵          ⚫
Triggered  Not Trigger   INFO      EMERGENCY
```

---

Use these diagrams in:
- README.md (already included)
- Presentation slides
- Demo video overlays
- Architecture documentation
- Hackathon submission

Copy/paste directly - they're ASCII-safe! ✨
