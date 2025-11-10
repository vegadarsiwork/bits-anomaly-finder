# ☁️ AWS Deployment Roadmap

## Overview

This document provides a complete guide for deploying the BTC/INR Anomaly Detection Agent to AWS using serverless architecture. It includes the exact permissions needed, step-by-step deployment instructions, and workarounds for common issues.

---

## Table of Contents

1. [Workshop Restrictions & Blockers](#workshop-restrictions--blockers)
2. [Required AWS Permissions](#required-aws-permissions)
3. [Architecture Components](#architecture-components)
4. [Step-by-Step Deployment](#step-by-step-deployment)
5. [Cost Estimation](#cost-estimation)
6. [Monitoring & Maintenance](#monitoring--maintenance)
7. [Troubleshooting](#troubleshooting)

---

## Workshop Restrictions & Blockers

### What Prevented AWS Deployment

During the hackathon, we were provided with a restricted IAM role (`WSParticipantRole/Participant`) that blocked the following operations:

#### 1. **DynamoDB TTL Could Not Be Enabled**

**Error:**
```
User: arn:aws:sts::ACCOUNT:assumed-role/WSParticipantRole/Participant 
is not authorized to perform: dynamodb:UpdateTimeToLive on resource: 
arn:aws:dynamodb:REGION:ACCOUNT:table/btc-ticks
```

**What we tried:**
- AWS Console → DynamoDB → Table → Additional settings → Time to Live
  - **Result:** TTL option was greyed out/hidden
- AWS CLI:
  ```bash
  aws dynamodb update-time-to-live \
    --table-name btc-ticks \
    --time-to-live-specification "Enabled=true, AttributeName=ttl"
  ```
  - **Result:** Authorization error

**Impact:**
- Couldn't implement automatic data expiration
- Would accumulate ticks indefinitely → increased costs
- Needed manual cleanup scripts

**Solution when you have access:**
```bash
aws dynamodb update-time-to-live \
  --table-name btc-ticks \
  --time-to-live-specification "Enabled=true, AttributeName=ttl"
```

---

#### 2. **IAM Role Creation Was Blocked**

**Error:**
```
User: arn:aws:sts::ACCOUNT:assumed-role/WSParticipantRole/Participant 
is not authorized to perform: iam:CreateRole on resource: 
arn:aws:iam::ACCOUNT:role/btc-anomaly-lambda-role
```

**What we tried:**
- Create new IAM role for Lambda execution
- Attach `AWSLambdaBasicExecutionRole` policy
- Attach custom DynamoDB/Secrets Manager policies

**Impact:**
- Couldn't create proper execution roles for Lambda functions
- Had to use existing role (`ImageEditBackendRole`) which:
  - Lacked CloudWatch Logs permissions
  - Lacked DynamoDB access
  - Lacked Secrets Manager access
  - Was configured for a different use case

**Workaround attempted:**
- Used existing roles → still failed due to missing permissions
- Couldn't attach policies even to existing roles

**Solution when you have access:**
```bash
aws iam create-role \
  --role-name btc-anomaly-lambda-role \
  --assume-role-policy-document file://trust-policy.json

aws iam attach-role-policy \
  --role-name btc-anomaly-lambda-role \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
```

---

#### 3. **Lambda Invocation Was Blocked**

**Error:**
```
User: arn:aws:sts::ACCOUNT:assumed-role/WSParticipantRole/Participant 
is not authorized to perform: lambda:InvokeFunction on resource: 
arn:aws:lambda:REGION:ACCOUNT:function:btc-anomaly-ingest
```

**What we tried:**
- Test function via AWS Console → Test button
- Invoke via AWS CLI
- Invoke via AWS SDK

**Two issues:**
1. **Caller permissions:** Workshop role lacked `lambda:InvokeFunction`
2. **Function resource policy:** Couldn't edit due to IAM restrictions

**Impact:**
- Couldn't test Lambda functions
- No end-to-end validation
- Couldn't verify EventBridge integration

**Solution when you have access:**
```bash
aws lambda invoke \
  --function-name btc-anomaly-ingest \
  --payload '{}' \
  output.json
```

---

#### 4. **Cognito Was Disabled**

**Error:**
```
Access Denied: Service cognito-idp is not available in this account
```

**What we tried:**
- Create Cognito User Pool for API authentication
- Set up API Gateway authorizer

**Impact:**
- No authentication on API endpoints
- Had to rely on API key or public access

**Solution when you have access:**
```bash
aws cognito-idp create-user-pool \
  --pool-name btc-anomaly-users \
  --policies "PasswordPolicy={MinimumLength=8}"
```

---

#### 5. **Policy Attachment Blocked**

**Error:**
```
User: arn:aws:sts::ACCOUNT:assumed-role/WSParticipantRole/Participant 
is not authorized to perform: iam:AttachRolePolicy
```

**What we tried:**
- Attach `AWSLambdaBasicExecutionRole`
- Attach custom inline policies for DynamoDB
- Attach managed policy for Secrets Manager

**Impact:**
- Existing roles were useless without proper permissions
- Lambda functions couldn't write logs
- Lambda functions couldn't access DynamoDB
- Lambda functions couldn't read API keys from Secrets Manager

**Solution when you have access:**
```bash
aws iam attach-role-policy \
  --role-name btc-anomaly-lambda-role \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole

aws iam put-role-policy \
  --role-name btc-anomaly-lambda-role \
  --policy-name DynamoDBAccess \
  --policy-document file://dynamodb-policy.json
```

---

### Why Workshop Environments Block This

Workshop and lab environments (AWS Workshops, Qwiklabs, Cloud Academy, etc.) intentionally restrict IAM operations to:

1. **Prevent privilege escalation**
   - Students can't grant themselves admin access
   - Can't modify roles to access other students' resources

2. **Cost control**
   - Can't spin up expensive resources
   - Can't bypass budget limits

3. **Security**
   - Can't create backdoor access
   - Can't modify logging/auditing

4. **Simplicity**
   - Pre-configured roles for specific labs
   - Prevents accidental misconfigurations

**Expected workflow:**
- Admin pre-provisions all roles/policies
- Students deploy within guardrails
- No IAM mutations allowed

**Our situation:**
- Hackathon provided generic workshop role
- Designed for simple Lambda/S3 demos
- Not suitable for complex multi-service architectures

---

## Required AWS Permissions

### Minimum Permissions for Deployment

To deploy this system to AWS with your own account, you need:

#### **For Human User / CI/CD Pipeline**

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "IAMPermissions",
      "Effect": "Allow",
      "Action": [
        "iam:CreateRole",
        "iam:DeleteRole",
        "iam:GetRole",
        "iam:PassRole",
        "iam:AttachRolePolicy",
        "iam:DetachRolePolicy",
        "iam:PutRolePolicy",
        "iam:DeleteRolePolicy",
        "iam:CreatePolicy",
        "iam:DeletePolicy"
      ],
      "Resource": [
        "arn:aws:iam::*:role/btc-anomaly-*",
        "arn:aws:iam::*:policy/btc-anomaly-*"
      ]
    },
    {
      "Sid": "LambdaPermissions",
      "Effect": "Allow",
      "Action": [
        "lambda:CreateFunction",
        "lambda:DeleteFunction",
        "lambda:UpdateFunctionCode",
        "lambda:UpdateFunctionConfiguration",
        "lambda:InvokeFunction",
        "lambda:GetFunction",
        "lambda:AddPermission",
        "lambda:RemovePermission",
        "lambda:PublishVersion",
        "lambda:CreateAlias",
        "lambda:UpdateAlias"
      ],
      "Resource": "arn:aws:lambda:*:*:function:btc-anomaly-*"
    },
    {
      "Sid": "DynamoDBPermissions",
      "Effect": "Allow",
      "Action": [
        "dynamodb:CreateTable",
        "dynamodb:DeleteTable",
        "dynamodb:DescribeTable",
        "dynamodb:UpdateTable",
        "dynamodb:UpdateTimeToLive",
        "dynamodb:DescribeTimeToLive",
        "dynamodb:TagResource"
      ],
      "Resource": "arn:aws:dynamodb:*:*:table/btc-*"
    },
    {
      "Sid": "APIGatewayPermissions",
      "Effect": "Allow",
      "Action": [
        "apigateway:POST",
        "apigateway:GET",
        "apigateway:PUT",
        "apigateway:DELETE",
        "apigateway:PATCH"
      ],
      "Resource": "arn:aws:apigateway:*::/*"
    },
    {
      "Sid": "EventBridgePermissions",
      "Effect": "Allow",
      "Action": [
        "events:PutRule",
        "events:DeleteRule",
        "events:PutTargets",
        "events:RemoveTargets",
        "events:DescribeRule"
      ],
      "Resource": "arn:aws:events:*:*:rule/btc-anomaly-*"
    },
    {
      "Sid": "S3Permissions",
      "Effect": "Allow",
      "Action": [
        "s3:CreateBucket",
        "s3:DeleteBucket",
        "s3:PutObject",
        "s3:DeleteObject",
        "s3:PutBucketWebsite",
        "s3:PutBucketPolicy",
        "s3:PutBucketCORS"
      ],
      "Resource": [
        "arn:aws:s3:::btc-anomaly-*",
        "arn:aws:s3:::btc-anomaly-*/*"
      ]
    },
    {
      "Sid": "CloudFrontPermissions",
      "Effect": "Allow",
      "Action": [
        "cloudfront:CreateDistribution",
        "cloudfront:DeleteDistribution",
        "cloudfront:GetDistribution",
        "cloudfront:UpdateDistribution"
      ],
      "Resource": "*"
    },
    {
      "Sid": "SNSPermissions",
      "Effect": "Allow",
      "Action": [
        "sns:CreateTopic",
        "sns:DeleteTopic",
        "sns:Subscribe",
        "sns:Unsubscribe",
        "sns:Publish",
        "sns:SetTopicAttributes"
      ],
      "Resource": "arn:aws:sns:*:*:btc-anomaly-*"
    },
    {
      "Sid": "SecretsManagerPermissions",
      "Effect": "Allow",
      "Action": [
        "secretsmanager:CreateSecret",
        "secretsmanager:DeleteSecret",
        "secretsmanager:GetSecretValue",
        "secretsmanager:PutSecretValue",
        "secretsmanager:UpdateSecret"
      ],
      "Resource": "arn:aws:secretsmanager:*:*:secret:btc-anomaly-*"
    },
    {
      "Sid": "CloudWatchLogsPermissions",
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogGroup",
        "logs:DeleteLogGroup",
        "logs:CreateLogStream",
        "logs:PutLogEvents",
        "logs:DescribeLogGroups",
        "logs:DescribeLogStreams"
      ],
      "Resource": "arn:aws:logs:*:*:log-group:/aws/lambda/btc-anomaly-*"
    }
  ]
}
```

#### **For Lambda Execution Role**

**Trust Policy (`trust-policy.json`):**
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Service": "lambda.amazonaws.com"
      },
      "Action": "sts:AssumeRole"
    }
  ]
}
```

**Permissions Policy (`lambda-permissions.json`):**
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DynamoDBAccess",
      "Effect": "Allow",
      "Action": [
        "dynamodb:PutItem",
        "dynamodb:GetItem",
        "dynamodb:UpdateItem",
        "dynamodb:BatchWriteItem",
        "dynamodb:Query",
        "dynamodb:Scan"
      ],
      "Resource": [
        "arn:aws:dynamodb:*:*:table/btc-ticks",
        "arn:aws:dynamodb:*:*:table/btc-anomalies"
      ]
    },
    {
      "Sid": "SecretsManagerAccess",
      "Effect": "Allow",
      "Action": [
        "secretsmanager:GetSecretValue"
      ],
      "Resource": "arn:aws:secretsmanager:*:*:secret:coingecko-api-key-*"
    },
    {
      "Sid": "SNSPublish",
      "Effect": "Allow",
      "Action": [
        "sns:Publish"
      ],
      "Resource": "arn:aws:sns:*:*:btc-anomaly-alerts"
    }
  ]
}
```

---

## Architecture Components

### 1. Lambda Functions (3)

#### **IngestFunction**
- **Purpose:** Poll CoinGecko API and store ticks
- **Runtime:** Node.js 22.x
- **Memory:** 256MB
- **Timeout:** 60 seconds
- **Trigger:** EventBridge (rate: 1 minute)
- **Environment Variables:**
  - `COINGECKO_API_KEY` (from Secrets Manager)
  - `DYNAMODB_TICKS_TABLE`

#### **DetectFunction**
- **Purpose:** Run anomaly detection on new ticks
- **Runtime:** Node.js 22.x
- **Memory:** 512MB
- **Timeout:** 30 seconds
- **Trigger:** DynamoDB Streams (btc-ticks table)
- **Environment Variables:**
  - `DYNAMODB_TICKS_TABLE`
  - `DYNAMODB_ANOMALIES_TABLE`
  - `SNS_TOPIC_ARN`

#### **APIFunction**
- **Purpose:** Serve REST API for dashboard
- **Runtime:** Node.js 22.x
- **Memory:** 256MB
- **Timeout:** 10 seconds
- **Trigger:** API Gateway
- **Environment Variables:**
  - `DYNAMODB_TICKS_TABLE`
  - `DYNAMODB_ANOMALIES_TABLE`

### 2. DynamoDB Tables (2)

#### **btc-ticks**
```yaml
TableName: btc-ticks
PartitionKey: 
  Name: asset
  Type: String
SortKey:
  Name: timestamp
  Type: Number
TTL:
  Enabled: true
  AttributeName: ttl
BillingMode: PAY_PER_REQUEST
StreamSpecification:
  StreamEnabled: true
  StreamViewType: NEW_AND_OLD_IMAGES
```

#### **btc-anomalies**
```yaml
TableName: btc-anomalies
PartitionKey:
  Name: asset
  Type: String
SortKey:
  Name: timestamp
  Type: Number
BillingMode: PAY_PER_REQUEST
```

### 3. EventBridge Rule

```yaml
Name: btc-anomaly-poller
ScheduleExpression: rate(1 minute)
State: ENABLED
Targets:
  - Arn: arn:aws:lambda:REGION:ACCOUNT:function:btc-anomaly-ingest
    Id: IngestTarget
```

### 4. API Gateway

```yaml
Name: btc-anomaly-api
ProtocolType: REST
Endpoints:
  - Path: /timeseries
    Method: GET
    Integration: Lambda (APIFunction)
  - Path: /anomalies
    Method: GET
    Integration: Lambda (APIFunction)
  - Path: /stats
    Method: GET
    Integration: Lambda (APIFunction)
CORS:
  AllowOrigins: ['*']
  AllowMethods: ['GET', 'POST', 'OPTIONS']
  AllowHeaders: ['Content-Type']
```

### 5. S3 + CloudFront

```yaml
S3Bucket:
  Name: btc-anomaly-dashboard-RANDOM
  WebsiteConfiguration:
    IndexDocument: index.html
    ErrorDocument: error.html
  PublicAccessBlock:
    BlockPublicAcls: false
    BlockPublicPolicy: false

CloudFrontDistribution:
  Origins:
    - DomainName: btc-anomaly-dashboard-RANDOM.s3-website-REGION.amazonaws.com
      Id: S3-origin
  DefaultCacheBehavior:
    TargetOriginId: S3-origin
    ViewerProtocolPolicy: redirect-to-https
    AllowedMethods: ['GET', 'HEAD']
    CachedMethods: ['GET', 'HEAD']
  ViewerCertificate:
    CloudFrontDefaultCertificate: true
```

### 6. SNS Topic

```yaml
TopicName: btc-anomaly-alerts
Subscriptions:
  - Protocol: email
    Endpoint: admin@example.com
  - Protocol: https
    Endpoint: https://hooks.slack.com/services/YOUR/WEBHOOK/URL
```

### 7. Secrets Manager

```yaml
SecretName: coingecko-api-key
SecretString: CG-Br5vrkiqHz9RLUNjXeG2KFjc
```

---

## Step-by-Step Deployment

### Prerequisites

1. **AWS Account** with administrative access
2. **AWS CLI** installed and configured
3. **Node.js** v22.15.0 or higher
4. **Git** repository with code

### Step 1: Create IAM Roles

```bash
# Create Lambda execution role
aws iam create-role \
  --role-name btc-anomaly-lambda-role \
  --assume-role-policy-document file://trust-policy.json

# Attach basic execution role
aws iam attach-role-policy \
  --role-name btc-anomaly-lambda-role \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole

# Attach custom permissions
aws iam put-role-policy \
  --role-name btc-anomaly-lambda-role \
  --policy-name btc-anomaly-permissions \
  --policy-document file://lambda-permissions.json

# Wait for role to propagate
sleep 10
```

### Step 2: Create DynamoDB Tables

```bash
# Create ticks table
aws dynamodb create-table \
  --table-name btc-ticks \
  --attribute-definitions \
    AttributeName=asset,AttributeType=S \
    AttributeName=timestamp,AttributeType=N \
  --key-schema \
    AttributeName=asset,KeyType=HASH \
    AttributeName=timestamp,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  --stream-specification StreamEnabled=true,StreamViewType=NEW_AND_OLD_IMAGES

# Enable TTL (24 hours)
aws dynamodb update-time-to-live \
  --table-name btc-ticks \
  --time-to-live-specification "Enabled=true,AttributeName=ttl"

# Create anomalies table
aws dynamodb create-table \
  --table-name btc-anomalies \
  --attribute-definitions \
    AttributeName=asset,AttributeType=S \
    AttributeName=timestamp,AttributeType=N \
  --key-schema \
    AttributeName=asset,KeyType=HASH \
    AttributeName=timestamp,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST

# Wait for tables to be active
aws dynamodb wait table-exists --table-name btc-ticks
aws dynamodb wait table-exists --table-name btc-anomalies
```

### Step 3: Store API Key in Secrets Manager

```bash
aws secretsmanager create-secret \
  --name coingecko-api-key \
  --description "CoinGecko API key for BTC price fetching" \
  --secret-string "CG-Br5vrkiqHz9RLUNjXeG2KFjc"
```

### Step 4: Create SNS Topic

```bash
# Create topic
aws sns create-topic --name btc-anomaly-alerts

# Subscribe email
aws sns subscribe \
  --topic-arn arn:aws:sns:REGION:ACCOUNT:btc-anomaly-alerts \
  --protocol email \
  --notification-endpoint your-email@example.com

# Confirm subscription in email
```

### Step 5: Package and Deploy Lambda Functions

```bash
# Create deployment package
cd lambda
npm install --production
zip -r ingest.zip ingest.js node_modules/
zip -r detect.zip detect.js node_modules/
zip -r api.zip api.js node_modules/

# Create IngestFunction
aws lambda create-function \
  --function-name btc-anomaly-ingest \
  --runtime nodejs22.x \
  --role arn:aws:iam::ACCOUNT:role/btc-anomaly-lambda-role \
  --handler ingest.handler \
  --zip-file fileb://ingest.zip \
  --timeout 60 \
  --memory-size 256 \
  --environment Variables="{DYNAMODB_TICKS_TABLE=btc-ticks,COINGECKO_API_KEY_ARN=arn:aws:secretsmanager:REGION:ACCOUNT:secret:coingecko-api-key}"

# Create DetectFunction
aws lambda create-function \
  --function-name btc-anomaly-detect \
  --runtime nodejs22.x \
  --role arn:aws:iam::ACCOUNT:role/btc-anomaly-lambda-role \
  --handler detect.handler \
  --zip-file fileb://detect.zip \
  --timeout 30 \
  --memory-size 512 \
  --environment Variables="{DYNAMODB_TICKS_TABLE=btc-ticks,DYNAMODB_ANOMALIES_TABLE=btc-anomalies,SNS_TOPIC_ARN=arn:aws:sns:REGION:ACCOUNT:btc-anomaly-alerts}"

# Create APIFunction
aws lambda create-function \
  --function-name btc-anomaly-api \
  --runtime nodejs22.x \
  --role arn:aws:iam::ACCOUNT:role/btc-anomaly-lambda-role \
  --handler api.handler \
  --zip-file fileb://api.zip \
  --timeout 10 \
  --memory-size 256 \
  --environment Variables="{DYNAMODB_TICKS_TABLE=btc-ticks,DYNAMODB_ANOMALIES_TABLE=btc-anomalies}"
```

### Step 6: Create EventBridge Rule

```bash
# Create rule
aws events put-rule \
  --name btc-anomaly-poller \
  --schedule-expression "rate(1 minute)"

# Add Lambda permission
aws lambda add-permission \
  --function-name btc-anomaly-ingest \
  --statement-id EventBridgeInvoke \
  --action lambda:InvokeFunction \
  --principal events.amazonaws.com \
  --source-arn arn:aws:events:REGION:ACCOUNT:rule/btc-anomaly-poller

# Add target
aws events put-targets \
  --rule btc-anomaly-poller \
  --targets "Id"="1","Arn"="arn:aws:lambda:REGION:ACCOUNT:function:btc-anomaly-ingest"
```

### Step 7: Create DynamoDB Stream Trigger

```bash
# Get stream ARN
STREAM_ARN=$(aws dynamodb describe-table \
  --table-name btc-ticks \
  --query 'Table.LatestStreamArn' \
  --output text)

# Create event source mapping
aws lambda create-event-source-mapping \
  --function-name btc-anomaly-detect \
  --event-source-arn $STREAM_ARN \
  --starting-position LATEST \
  --batch-size 10
```

### Step 8: Create API Gateway

```bash
# Create REST API
API_ID=$(aws apigateway create-rest-api \
  --name btc-anomaly-api \
  --query 'id' \
  --output text)

# Get root resource ID
ROOT_ID=$(aws apigateway get-resources \
  --rest-api-id $API_ID \
  --query 'items[0].id' \
  --output text)

# Create /timeseries resource
TIMESERIES_ID=$(aws apigateway create-resource \
  --rest-api-id $API_ID \
  --parent-id $ROOT_ID \
  --path-part timeseries \
  --query 'id' \
  --output text)

# Create GET method
aws apigateway put-method \
  --rest-api-id $API_ID \
  --resource-id $TIMESERIES_ID \
  --http-method GET \
  --authorization-type NONE

# Create Lambda integration
aws apigateway put-integration \
  --rest-api-id $API_ID \
  --resource-id $TIMESERIES_ID \
  --http-method GET \
  --type AWS_PROXY \
  --integration-http-method POST \
  --uri arn:aws:apigateway:REGION:lambda:path/2015-03-31/functions/arn:aws:lambda:REGION:ACCOUNT:function:btc-anomaly-api/invocations

# Add Lambda permission
aws lambda add-permission \
  --function-name btc-anomaly-api \
  --statement-id apigateway-get-timeseries \
  --action lambda:InvokeFunction \
  --principal apigateway.amazonaws.com \
  --source-arn "arn:aws:execute-api:REGION:ACCOUNT:${API_ID}/*/GET/timeseries"

# Deploy API
aws apigateway create-deployment \
  --rest-api-id $API_ID \
  --stage-name prod

# API URL: https://${API_ID}.execute-api.REGION.amazonaws.com/prod/timeseries
```

### Step 9: Deploy Frontend to S3

```bash
# Create bucket
BUCKET_NAME="btc-anomaly-dashboard-$(date +%s)"
aws s3 mb s3://$BUCKET_NAME

# Upload files
aws s3 sync public/ s3://$BUCKET_NAME/

# Enable website hosting
aws s3 website s3://$BUCKET_NAME/ \
  --index-document index.html \
  --error-document error.html

# Make bucket public
aws s3api put-bucket-policy \
  --bucket $BUCKET_NAME \
  --policy "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Sid\":\"PublicReadGetObject\",\"Effect\":\"Allow\",\"Principal\":\"*\",\"Action\":\"s3:GetObject\",\"Resource\":\"arn:aws:s3:::${BUCKET_NAME}/*\"}]}"

# Website URL: http://${BUCKET_NAME}.s3-website-REGION.amazonaws.com
```

### Step 10: Test End-to-End

```bash
# Invoke ingest function manually
aws lambda invoke \
  --function-name btc-anomaly-ingest \
  --payload '{}' \
  output.json

# Check DynamoDB
aws dynamodb scan --table-name btc-ticks --limit 5

# Check API
curl https://${API_ID}.execute-api.REGION.amazonaws.com/prod/timeseries

# Open dashboard
open http://${BUCKET_NAME}.s3-website-REGION.amazonaws.com
```

---

## Cost Estimation

### Monthly Costs (Estimated)

| Service | Usage | Cost |
|---------|-------|------|
| **Lambda** | | |
| - IngestFunction | 43,200 invocations/month × 256MB × 2s | $0.14 |
| - DetectFunction | 43,200 invocations/month × 512MB × 1s | $0.14 |
| - APIFunction | 10,000 invocations/month × 256MB × 0.5s | $0.01 |
| **DynamoDB** | | |
| - Ticks writes | ~43,200/month × $1.25/million | $0.05 |
| - Ticks reads | ~100,000/month × $0.25/million | $0.03 |
| - Anomalies writes | ~100/month × $1.25/million | $0.00 |
| - Storage | 1GB (with TTL) × $0.25/GB | $0.25 |
| **API Gateway** | 10,000 requests/month × $3.50/million | $0.04 |
| **S3** | 1GB storage + 10GB transfer | $0.05 |
| **CloudFront** | 10GB transfer × $0.085/GB | $0.09 |
| **SNS** | 100 notifications × $0.50/million | $0.00 |
| **Secrets Manager** | 1 secret × $0.40/secret | $0.40 |
| **CloudWatch Logs** | 1GB/month × $0.50/GB | $0.50 |
| **EventBridge** | Free tier | $0.00 |
| **Data Transfer** | Negligible (< 1GB) | $0.00 |
| **Total** | | **~$1.70/month** |

**Free Tier Benefits (First 12 months):**
- Lambda: 1M free requests + 400,000 GB-seconds
- DynamoDB: 25GB storage + 25 read/write units
- S3: 5GB storage + 20,000 GET requests
- CloudFront: 1TB transfer + 10M requests
- **Effective cost with free tier: $0.40/month** (just Secrets Manager)

---

## Monitoring & Maintenance

### CloudWatch Dashboards

Create a custom dashboard:

```bash
aws cloudwatch put-dashboard \
  --dashboard-name btc-anomaly-metrics \
  --dashboard-body file://dashboard.json
```

**Metrics to track:**
- Lambda invocation count
- Lambda error rate
- Lambda duration (p50, p99)
- DynamoDB read/write capacity
- API Gateway 4xx/5xx errors
- API Gateway latency

### CloudWatch Alarms

```bash
# High error rate alarm
aws cloudwatch put-metric-alarm \
  --alarm-name btc-anomaly-high-errors \
  --alarm-description "Alert when error rate > 5%" \
  --metric-name Errors \
  --namespace AWS/Lambda \
  --statistic Sum \
  --period 300 \
  --evaluation-periods 1 \
  --threshold 10 \
  --comparison-operator GreaterThanThreshold \
  --dimensions Name=FunctionName,Value=btc-anomaly-ingest \
  --alarm-actions arn:aws:sns:REGION:ACCOUNT:btc-anomaly-alerts
```

### Log Insights Queries

**Find all anomalies:**
```sql
fields @timestamp, severity, explanation
| filter is_anomaly = true
| sort @timestamp desc
| limit 100
```

**Average latency:**
```sql
fields @timestamp, latencyMs
| stats avg(latencyMs), max(latencyMs), min(latencyMs) by bin(5m)
```

---

## Troubleshooting

### Lambda Function Not Triggering

**Symptom:** EventBridge rule exists but function not invoked

**Diagnosis:**
```bash
aws logs tail /aws/lambda/btc-anomaly-ingest --follow
```

**Common causes:**
1. Missing Lambda permission for EventBridge
2. EventBridge rule disabled
3. Lambda function in error state

**Fix:**
```bash
aws lambda add-permission \
  --function-name btc-anomaly-ingest \
  --statement-id EventBridgeInvoke \
  --action lambda:InvokeFunction \
  --principal events.amazonaws.com
```

### DynamoDB Write Errors

**Symptom:** `AccessDeniedException` in logs

**Diagnosis:**
```bash
aws iam get-role-policy \
  --role-name btc-anomaly-lambda-role \
  --policy-name btc-anomaly-permissions
```

**Fix:**
Ensure policy includes `dynamodb:PutItem`, `dynamodb:BatchWriteItem`

### Secrets Manager Access Denied

**Symptom:** `User is not authorized to perform: secretsmanager:GetSecretValue`

**Fix:**
```bash
aws iam put-role-policy \
  --role-name btc-anomaly-lambda-role \
  --policy-name SecretsAccess \
  --policy-document '{
    "Version": "2012-10-17",
    "Statement": [{
      "Effect": "Allow",
      "Action": "secretsmanager:GetSecretValue",
      "Resource": "arn:aws:secretsmanager:*:*:secret:coingecko-api-key-*"
    }]
  }'
```

### API Gateway 500 Errors

**Symptom:** `{"message": "Internal server error"}`

**Diagnosis:**
```bash
aws logs tail /aws/lambda/btc-anomaly-api --follow
```

**Common causes:**
1. Lambda timeout
2. DynamoDB table doesn't exist
3. Malformed response from Lambda

**Fix:**
Ensure Lambda returns proper format:
```javascript
return {
  statusCode: 200,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*'
  },
  body: JSON.stringify(data)
};
```

---

## Cleanup

To remove all resources:

```bash
# Delete Lambda functions
aws lambda delete-function --function-name btc-anomaly-ingest
aws lambda delete-function --function-name btc-anomaly-detect
aws lambda delete-function --function-name btc-anomaly-api

# Delete DynamoDB tables
aws dynamodb delete-table --table-name btc-ticks
aws dynamodb delete-table --table-name btc-anomalies

# Delete EventBridge rule
aws events remove-targets --rule btc-anomaly-poller --ids "1"
aws events delete-rule --name btc-anomaly-poller

# Delete API Gateway
aws apigateway delete-rest-api --rest-api-id $API_ID

# Delete S3 bucket
aws s3 rm s3://$BUCKET_NAME --recursive
aws s3 rb s3://$BUCKET_NAME

# Delete SNS topic
aws sns delete-topic --topic-arn arn:aws:sns:REGION:ACCOUNT:btc-anomaly-alerts

# Delete secret
aws secretsmanager delete-secret --secret-id coingecko-api-key --force-delete-without-recovery

# Delete IAM role
aws iam delete-role-policy --role-name btc-anomaly-lambda-role --policy-name btc-anomaly-permissions
aws iam detach-role-policy --role-name btc-anomaly-lambda-role --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
aws iam delete-role --role-name btc-anomaly-lambda-role
```

---

## Summary

This roadmap provides everything needed to deploy the BTC/INR Anomaly Detection Agent to AWS when you have proper permissions. The workshop restrictions prevented deployment during the hackathon, but the architecture is production-ready and can be deployed in ~30 minutes with administrative access.

**Key Takeaways:**
- Workshop roles are intentionally restricted for security
- Full deployment requires `iam:*`, `lambda:*`, `dynamodb:*` permissions
- Serverless architecture keeps costs under $2/month (under $0.50 with free tier)
- End-to-end automation possible with AWS CDK or CloudFormation
