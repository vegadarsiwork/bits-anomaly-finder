# 🏗️ System Architecture Documentation

## Table of Contents
1. [High-Level Architecture](#high-level-architecture)
2. [Component Design](#component-design)
3. [Data Flow](#data-flow)
4. [Algorithm Deep Dive](#algorithm-deep-dive)
5. [AWS Cloud Architecture](#aws-cloud-architecture)
6. [Scalability & Performance](#scalability--performance)

---

## High-Level Architecture

### Agentic Loop: Observe → Reason → Act

```
╔═══════════════════════════════════════════════════════════════╗
║                    AUTONOMOUS AGENT LOOP                       ║
╚═══════════════════════════════════════════════════════════════╝

     ┌─────────────────────────────────────────────┐
     │              ENVIRONMENT                    │
     │         (Cryptocurrency Market)             │
     └─────────────────┬───────────────────────────┘
                       │
                       ▼
              ┌────────────────┐
              │    OBSERVE     │──────────┐
              │                │          │
              │ • Poll API     │          │
              │ • Collect Data │          │
              │ • Compute Stats│          │
              └────────┬───────┘          │
                       │                  │
                       ▼                  │
              ┌────────────────┐          │
              │     REASON     │          │
              │                │          │
              │ • Multi-Signal │          │
              │ • Confidence   │          │
              │ • Severity     │          │
              └────────┬───────┘          │
                       │                  │
                       ▼                  │
              ┌────────────────┐          │
              │      ACT       │          │
              │                │          │
              │ • Store Data   │          │
              │ • Generate NL  │          │
              │ • Expose API   │          │
              └────────┬───────┘          │
                       │                  │
                       └──────────────────┘
                       (Loop every 20s)
```

### System Components

```
┌─────────────────────────────────────────────────────────────┐
│                     LOCAL DEPLOYMENT                        │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌───────────────────────────────────────────────────┐     │
│  │                 PRESENTATION LAYER                │     │
│  │  ┌──────────────────────────────────────────┐     │     │
│  │  │      Dashboard (public/index.html)       │     │     │
│  │  │  • Chart.js visualizations               │     │     │
│  │  │  • Anomaly table with signal breakdown   │     │     │
│  │  │  • System metrics panel                  │     │     │
│  │  │  • CSV export functionality              │     │     │
│  │  └──────────────────────────────────────────┘     │     │
│  └───────────────────────────────────────────────────┘     │
│                           ▲                                 │
│                           │ HTTP/JSON                       │
│                           │                                 │
│  ┌───────────────────────────────────────────────────┐     │
│  │                   API LAYER                       │     │
│  │  ┌──────────────────────────────────────────┐     │     │
│  │  │       Express Server (src/server.js)     │     │     │
│  │  │  • GET /timeseries                       │     │     │
│  │  │  • GET /anomalies                        │     │     │
│  │  │  • GET /stats                            │     │     │
│  │  │  • POST /config                          │     │     │
│  │  │  • POST /test/spike                      │     │     │
│  │  │  • POST /test/drop                       │     │     │
│  │  │  • CORS middleware                       │     │     │
│  │  │  • Static file serving                   │     │     │
│  │  └──────────────────────────────────────────┘     │     │
│  └───────────────────────────────────────────────────┘     │
│                           ▲                                 │
│                           │                                 │
│  ┌───────────────────────────────────────────────────┐     │
│  │                 BUSINESS LOGIC LAYER              │     │
│  │  ┌──────────────────────────────────────────┐     │     │
│  │  │    Orchestrator (src/main.js)            │     │     │
│  │  │  • Poll every 20 seconds                 │     │     │
│  │  │  • Coordinate components                 │     │     │
│  │  │  • Track system metrics                  │     │     │
│  │  └──────────────────────────────────────────┘     │     │
│  │              │              │              │       │     │
│  │              ▼              ▼              ▼       │     │
│  │  ┌─────────────┐  ┌─────────────┐  ┌───────────┐ │     │
│  │  │   Poller    │  │  Detector   │  │  Storage  │ │     │
│  │  │ CoinGecko   │  │  Algorithm  │  │   JSON    │ │     │
│  │  │             │  │             │  │           │ │     │
│  │  │ • Fetch     │  │ • Z-score   │  │ • Ticks   │ │     │
│  │  │ • Retry     │  │ • Volatility│  │ • Anomaly │ │     │
│  │  │ • Latency   │  │ • Velocity  │  │ • Atomic  │ │     │
│  │  └─────────────┘  └─────────────┘  └───────────┘ │     │
│  └───────────────────────────────────────────────────┘     │
│                           ▲                                 │
│                           │                                 │
│  ┌───────────────────────────────────────────────────┐     │
│  │                    DATA LAYER                     │     │
│  │  ┌──────────────────────────────────────────┐     │     │
│  │  │        File System Storage               │     │     │
│  │  │  • data/ticks.json (ring buffer)         │     │     │
│  │  │  • data/anomalies.json (append-only)     │     │     │
│  │  │  • Atomic writes (tmp → rename)          │     │     │
│  │  └──────────────────────────────────────────┘     │     │
│  └───────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────┘
```

---

## Component Design

### 1. Poller (src/poller.js)

**Purpose:** Fetch live BTC/INR prices from CoinGecko API

```javascript
┌─────────────────────────────────────────┐
│           Poller Component              │
├─────────────────────────────────────────┤
│                                         │
│  fetchPrice()                           │
│    │                                    │
│    ├─► Build request URL               │
│    ├─► Add API key header              │
│    ├─► Execute HTTP GET                │
│    │                                    │
│    ├─► Retry on failure (3 attempts)   │
│    │   └─► Exponential backoff         │
│    │                                    │
│    └─► Return {price, timestamp, ms}   │
│                                         │
└─────────────────────────────────────────┘
```

**Features:**
- Retry logic with exponential backoff
- Latency tracking
- Error handling
- Timeout management

### 2. Detector (src/detector.js)

**Purpose:** Core anomaly detection engine

```javascript
┌──────────────────────────────────────────────────────────┐
│              Detector Component                          │
├──────────────────────────────────────────────────────────┤
│                                                          │
│  detect(price, timestamp)                                │
│    │                                                     │
│    ├─► Update running statistics (Welford)              │
│    │   └─► n, mean, M2, std                             │
│    │                                                     │
│    ├─► Calculate z-score                                │
│    │   └─► z = (price - mean) / std                     │
│    │                                                     │
│    ├─► If std ≈ 0: Use MAD fallback                     │
│    │                                                     │
│    ├─► Calculate 3 signals                              │
│    │   ├─► Z-score trigger (|z| >= 3.0)                 │
│    │   ├─► Volatility trigger (ratio > 1.5)             │
│    │   └─► Velocity trigger (|rate| > 1.0%)             │
│    │                                                     │
│    ├─► Calculate confidence (0-100%)                    │
│    │   └─► Weighted sum: 50% + 30% + 20%               │
│    │                                                     │
│    ├─► Assign severity (INFO/WARNING/CRITICAL/EMERGENCY)│
│    │                                                     │
│    ├─► Check persistence (2 consecutive)                │
│    │                                                     │
│    ├─► Check cooldown (5 minutes)                       │
│    │                                                     │
│    └─► Generate natural language explanation            │
│                                                          │
│  Return: {                                               │
│    t, price, mean, std, z,                              │
│    is_anomaly, rule, severity,                          │
│    signals, confidence, explanation                      │
│  }                                                       │
│                                                          │
└──────────────────────────────────────────────────────────┘
```

**Key Algorithms:**

#### Welford's Algorithm (Stable Mean/Std)
```javascript
n = n + 1
delta = price - mean
mean = mean + delta / n
delta2 = price - mean
M2 = M2 + delta * delta2
std = sqrt(M2 / n)
```

**Why Welford's?**
- Numerically stable (no overflow)
- Single-pass computation
- Constant memory O(1)

#### MAD Fallback (Low Variance)
```
If std < 1e-6:
  deviations = |price - mean| for all recent prices
  MAD = median(deviations)
  z_mad = (|price - mean|) / (MAD * 1.4826)
  Use z_mad instead of z-score
```

#### Multi-Rule Fusion
```javascript
signals = {
  z_score: |z|,
  z_triggered: |z| >= 3.0,
  
  volatility_ratio: recent_std / baseline_std,
  volatility_triggered: ratio > 1.5,
  
  velocity: |(price - prev_price) / prev_price| * 100,
  velocity_triggered: velocity > 1.0%
}

confidence = 
  (z_triggered ? 50 : 0) +
  (volatility_triggered ? 30 : 0) +
  (velocity_triggered ? 20 : 0)
```

### 3. Storage (src/storage.js)

**Purpose:** Persist data to JSON files

```javascript
┌─────────────────────────────────────────┐
│          Storage Component              │
├─────────────────────────────────────────┤
│                                         │
│  addTick(point)                         │
│    │                                    │
│    ├─► Add to ticks array              │
│    ├─► If size > 5000: Remove oldest   │
│    └─► Save to file (atomic)           │
│                                         │
│  addAnomaly(point)                      │
│    │                                    │
│    ├─► Add to anomalies array          │
│    └─► Save to file (atomic)           │
│                                         │
│  _save(filename, data)                  │
│    │                                    │
│    ├─► Write to temp file              │
│    ├─► Rename temp → actual            │
│    └─► (Atomic operation)              │
│                                         │
└─────────────────────────────────────────┘
```

**Atomic Writes:**
```
1. Write to data/ticks.json.tmp
2. fs.renameSync(tmp, actual)
3. Guaranteed atomic at OS level
```

### 4. Server (src/server.js)

**Purpose:** REST API for data access

```javascript
┌─────────────────────────────────────────┐
│           Server Component              │
├─────────────────────────────────────────┤
│                                         │
│  Endpoints:                             │
│                                         │
│  GET /timeseries                        │
│    └─► Return last 5000 ticks          │
│                                         │
│  GET /anomalies                         │
│    └─► Return all anomalies            │
│                                         │
│  GET /stats                             │
│    └─► Config + metrics                │
│                                         │
│  POST /config                           │
│    └─► Update detector params          │
│                                         │
│  POST /test/spike                       │
│    └─► Inject synthetic anomaly        │
│                                         │
│  POST /test/drop                        │
│    └─► Inject synthetic anomaly        │
│                                         │
│  Middleware:                            │
│  ├─► CORS (allow all origins)          │
│  ├─► JSON body parser                  │
│  └─► Static files (public/)            │
│                                         │
└─────────────────────────────────────────┘
```

---

## Data Flow

### Sequence Diagram: Normal Operation

```mermaid
sequenceDiagram
    participant Timer as Interval Timer
    participant Main as Main Orchestrator
    participant Poller as Poller
    participant CoinGecko as CoinGecko API
    participant Detector as Detector
    participant Storage as Storage
    participant API as API Server
    participant Client as Dashboard

    loop Every 20 seconds
        Timer->>Main: Trigger poll()
        Main->>Poller: fetchPrice()
        Poller->>CoinGecko: GET /simple/price
        CoinGecko-->>Poller: {bitcoin: {inr: 9265000}}
        Poller-->>Main: {price, timestamp, latencyMs}
        
        Main->>Detector: detect(price, timestamp)
        Detector->>Detector: Update statistics (Welford)
        Detector->>Detector: Calculate z-score
        Detector->>Detector: Calculate 3 signals
        Detector->>Detector: Calculate confidence
        Detector->>Detector: Assign severity
        Detector->>Detector: Generate explanation
        Detector-->>Main: {tick_data, anomaly_status}
        
        alt Anomaly Detected
            Main->>Storage: addAnomaly(point)
            Storage->>Storage: Write to anomalies.json (atomic)
        end
        
        Main->>Storage: addTick(point)
        Storage->>Storage: Write to ticks.json (atomic)
        
        Main->>Main: updateMetrics(poll_count++)
    end
    
    Client->>API: GET /anomalies
    API->>Storage: getAnomalies()
    Storage-->>API: [{anomaly1}, {anomaly2}, ...]
    API-->>Client: JSON response
    Client->>Client: Render charts and table
```

### Data Transformation Pipeline

```
RAW PRICE
  9,265,000 INR
       │
       ▼
   ┌──────────────┐
   │   OBSERVE    │
   │  (Poller)    │
   └──────┬───────┘
          │
          ▼
   {
     price: 9265000,
     timestamp: "2025-11-10T08:00:00Z",
     latencyMs: 245
   }
       │
       ▼
   ┌──────────────┐
   │   REASON     │
   │ (Detector)   │
   └──────┬───────┘
          │
          ▼
   {
     t: "2025-11-10T08:00:00Z",
     price: 9265000,
     mean: 9264500,
     std: 1200,
     z: 0.42,
     is_anomaly: false,
     signals: {
       z_score: 0.42,
       z_triggered: false,
       volatility_ratio: 1.0,
       volatility_triggered: false,
       velocity: 0.005,
       velocity_triggered: false
     },
     confidence: 0,
     severity: null,
     explanation: null
   }
       │
       ▼
   ┌──────────────┐
   │     ACT      │
   │  (Storage)   │
   └──────┬───────┘
          │
          ▼
   data/ticks.json (ring buffer, max 5000)
   data/anomalies.json (append-only)
       │
       ▼
   ┌──────────────┐
   │   PRESENT    │
   │ (API/UI)     │
   └──────────────┘
```

---

## Algorithm Deep Dive

### Multi-Rule Fusion Decision Tree

```
NEW PRICE ARRIVES
      │
      ▼
Calculate Z-Score
      │
      ├─► If std < 1e-6
      │   └─► Use MAD fallback
      │
      ▼
Check Signal 1: Z-Score
|z| >= 3.0?
      │
      ├─► YES: z_triggered = true (50% confidence)
      ├─► NO:  z_triggered = false
      │
      ▼
Check Signal 2: Volatility
recent_std / baseline_std > 1.5?
      │
      ├─► YES: volatility_triggered = true (+30% confidence)
      ├─► NO:  volatility_triggered = false
      │
      ▼
Check Signal 3: Velocity
|(price - prev) / prev| > 1.0%?
      │
      ├─► YES: velocity_triggered = true (+20% confidence)
      ├─► NO:  velocity_triggered = false
      │
      ▼
Calculate Total Confidence
= (z_triggered × 50%) + (volatility × 30%) + (velocity × 20%)
      │
      ▼
Assign Severity Based on Z-Score
      │
      ├─► |z| < 3:     INFO (🔵)
      ├─► 3 ≤ |z| < 5:  WARNING (🟡)
      ├─► 5 ≤ |z| < 10: CRITICAL (🔴)
      └─► |z| >= 10:    EMERGENCY (⚫)
      │
      ▼
Check Persistence
Count consecutive anomalies
      │
      ├─► If count < 2: Don't trigger yet
      └─► If count >= 2: Proceed
      │
      ▼
Check Cooldown
Time since last anomaly < 5 min?
      │
      ├─► YES: Suppress (return is_anomaly=false)
      └─► NO:  Trigger anomaly
      │
      ▼
Generate Natural Language Explanation
      │
      └─► "⚫ EMERGENCY: BTC/INR spiked 1.95% to ₹9,283,000..."
```

### Confidence Score Distribution

```
Confidence Level   │ Signals Triggered        │ Interpretation
───────────────────┼─────────────────────────┼──────────────────────
      100%         │ Z + Volatility + Velocity│ Very high certainty
       80%         │ Z + Volatility           │ High certainty
       70%         │ Z + Velocity             │ High certainty
       50%         │ Z only                   │ Moderate certainty
       30%         │ Volatility only          │ Low certainty (unusual)
       20%         │ Velocity only            │ Low certainty (unusual)
        0%         │ None                     │ Not anomalous
```

---

## AWS Cloud Architecture

### Serverless Deployment (Intended)

```
┌─────────────────────────────────────────────────────────────┐
│                       AWS REGION                            │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────────────────────────────────────────────┐  │
│  │              SCHEDULING LAYER                        │  │
│  │  ┌────────────────────────────────────────────┐      │  │
│  │  │  EventBridge Rule: rate(1 minute)          │      │  │
│  │  └────────────────┬───────────────────────────┘      │  │
│  └─────────────────────┼──────────────────────────────────┘
│                        │
│  ┌─────────────────────┼──────────────────────────────────┐
│  │              COMPUTE LAYER                       │      │
│  │                     ▼                                  │  │
│  │  ┌──────────────────────────────────────────────┐    │  │
│  │  │  Lambda: IngestFunction                      │    │  │
│  │  │  • Runtime: Node.js 22.x                     │    │  │
│  │  │  • Memory: 256MB                             │    │  │
│  │  │  • Timeout: 60s                              │    │  │
│  │  │  • Code: src/poller.js                       │    │  │
│  │  └──────────────┬───────────────────────────────┘    │  │
│  │                 │                                     │  │
│  │                 ▼                                     │  │
│  │  ┌──────────────────────────────────────────────┐    │  │
│  │  │  Lambda: DetectFunction                      │    │  │
│  │  │  • Runtime: Node.js 22.x                     │    │  │
│  │  │  • Memory: 512MB                             │    │  │
│  │  │  • Timeout: 30s                              │    │  │
│  │  │  • Code: src/detector.js                     │    │  │
│  │  └──────────────┬───────────────────────────────┘    │  │
│  │                 │                                     │  │
│  │                 ▼                                     │  │
│  │  ┌──────────────────────────────────────────────┐    │  │
│  │  │  Lambda: APIFunction                         │    │  │
│  │  │  • Runtime: Node.js 22.x                     │    │  │
│  │  │  • Memory: 256MB                             │    │  │
│  │  │  • Timeout: 10s                              │    │  │
│  │  │  • Code: src/server.js                       │    │  │
│  │  └──────────────┬───────────────────────────────┘    │  │
│  └─────────────────────────────────────────────────────────┘
│                        │
│  ┌─────────────────────┼──────────────────────────────────┐
│  │              STORAGE LAYER                            │  │
│  │                     ▼                                  │  │
│  │  ┌──────────────────────────────────────────────┐    │  │
│  │  │  DynamoDB: TicksTable                        │    │  │
│  │  │  • Partition Key: asset (String)             │    │  │
│  │  │  • Sort Key: timestamp (Number)              │    │  │
│  │  │  • TTL: 24 hours                             │    │  │
│  │  │  • Billing: PAY_PER_REQUEST                  │    │  │
│  │  └──────────────────────────────────────────────┘    │  │
│  │                                                       │  │
│  │  ┌──────────────────────────────────────────────┐    │  │
│  │  │  DynamoDB: AnomaliesTable                    │    │  │
│  │  │  • Partition Key: asset (String)             │    │  │
│  │  │  • Sort Key: timestamp (Number)              │    │  │
│  │  │  • Billing: PAY_PER_REQUEST                  │    │  │
│  │  └──────────────────────────────────────────────┘    │  │
│  └───────────────────────────────────────────────────────┘
│                        │
│  ┌─────────────────────┼──────────────────────────────────┐
│  │              NOTIFICATION LAYER                       │  │
│  │                     ▼                                  │  │
│  │  ┌──────────────────────────────────────────────┐    │  │
│  │  │  SNS Topic: btc-anomaly-alerts               │    │  │
│  │  │  • Email subscriptions                       │    │  │
│  │  │  • Slack webhook (HTTPS)                     │    │  │
│  │  │  • Lambda → Bedrock (AI explanations)        │    │  │
│  │  └──────────────────────────────────────────────┘    │  │
│  └───────────────────────────────────────────────────────┘
│                        │
│  ┌─────────────────────┼──────────────────────────────────┐
│  │              API LAYER                                │  │
│  │                     ▼                                  │  │
│  │  ┌──────────────────────────────────────────────┐    │  │
│  │  │  API Gateway: REST API                       │    │  │
│  │  │  • /timeseries → APIFunction                 │    │  │
│  │  │  • /anomalies → APIFunction                  │    │  │
│  │  │  • /stats → APIFunction                      │    │  │
│  │  │  • CORS enabled                              │    │  │
│  │  └──────────────┬───────────────────────────────┘    │  │
│  └─────────────────────┼──────────────────────────────────┘
│                        │
│  ┌─────────────────────┼──────────────────────────────────┐
│  │              FRONTEND LAYER                           │  │
│  │                     ▼                                  │  │
│  │  ┌──────────────────────────────────────────────┐    │  │
│  │  │  S3 Bucket: btc-anomaly-dashboard            │    │  │
│  │  │  • Static website hosting                    │    │  │
│  │  │  • public/index.html                         │    │  │
│  │  └──────────────┬───────────────────────────────┘    │  │
│  │                 │                                     │  │
│  │                 ▼                                     │  │
│  │  ┌──────────────────────────────────────────────┐    │  │
│  │  │  CloudFront Distribution                     │    │  │
│  │  │  • Global CDN                                │    │  │
│  │  │  • HTTPS required                            │    │  │
│  │  │  • Cache optimization                        │    │  │
│  │  └──────────────────────────────────────────────┘    │  │
│  └───────────────────────────────────────────────────────┘
│                        │
│  ┌─────────────────────┼──────────────────────────────────┐
│  │              SECRETS LAYER                            │  │
│  │                     ▼                                  │  │
│  │  ┌──────────────────────────────────────────────┐    │  │
│  │  │  Secrets Manager                             │    │  │
│  │  │  • coingecko-api-key                         │    │  │
│  │  └──────────────────────────────────────────────┘    │  │
│  └───────────────────────────────────────────────────────┘
│                        │
│  ┌─────────────────────┼──────────────────────────────────┐
│  │              MONITORING LAYER                         │  │
│  │                     ▼                                  │  │
│  │  ┌──────────────────────────────────────────────┐    │  │
│  │  │  CloudWatch Logs                             │    │  │
│  │  │  • Lambda execution logs                     │    │  │
│  │  │  • API Gateway access logs                   │    │  │
│  │  └──────────────────────────────────────────────┘    │  │
│  │  ┌──────────────────────────────────────────────┐    │  │
│  │  │  CloudWatch Metrics                          │    │  │
│  │  │  • Invocation count                          │    │  │
│  │  │  • Error rate                                │    │  │
│  │  │  • Latency (p50, p99)                        │    │  │
│  │  └──────────────────────────────────────────────┘    │  │
│  └───────────────────────────────────────────────────────┘
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## Scalability & Performance

### Performance Characteristics

| Metric | Current (Local) | AWS (Projected) |
|--------|----------------|-----------------|
| **Throughput** | 3 polls/minute | 60 polls/minute |
| **Latency** | 200-500ms | 100-300ms |
| **Storage** | 5000 ticks (5MB) | Unlimited (DynamoDB) |
| **Availability** | Single instance | Multi-AZ (99.99%) |
| **Concurrency** | 1 request/time | 1000s concurrent |
| **Cost** | $0/month | ~$3.78/month |

### Scalability Considerations

**Horizontal Scaling:**
- Lambda auto-scales to 1000+ concurrent executions
- DynamoDB auto-scales read/write capacity
- CloudFront edge caching for global users

**Vertical Scaling:**
- Increase Lambda memory (256MB → 1024MB)
- Add DynamoDB global tables for multi-region
- Use ElastiCache for hot data

**Data Retention:**
- DynamoDB TTL: Auto-delete old ticks after 24h
- S3 Glacier: Archive old anomalies after 90 days
- Cost optimization: $0.023/GB → $0.004/GB

---

## Conclusion

This architecture demonstrates a production-ready autonomous agent that:
- ✅ Operates continuously without human intervention
- ✅ Makes intelligent decisions using multi-signal fusion
- ✅ Scales horizontally with AWS serverless services
- ✅ Provides comprehensive observability
- ✅ Maintains data integrity with atomic operations

The system is designed for cloud-native deployment but remains fully functional as a local Node.js application for development and testing.
