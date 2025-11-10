import fs from 'fs';
import path from 'path';
import { Anomaly } from './types';

const LOG_PATH = path.resolve(__dirname, '../../logs/alerts.log');

function formatAlert(anomaly: Anomaly): string {
  return `[${anomaly.timestamp}] ALERT: ${anomaly.type.toUpperCase()} | Price: ${anomaly.tick.price} | Details: ${JSON.stringify(anomaly.details)}`;
}

export function alert_on_anomaly(anomaly: Anomaly) {
  const msg = formatAlert(anomaly);
  // Print to console
  console.log(msg);
  // Write to log file
  fs.mkdirSync(path.dirname(LOG_PATH), { recursive: true });
  fs.appendFileSync(LOG_PATH, msg + '\n', { encoding: 'utf8' });
}

export function send_cloud_alert(anomaly: Anomaly) {
  // Placeholder for future cloud integration (SNS, Bedrock, etc.)
  // e.g., send to AWS SNS or Bedrock
}
