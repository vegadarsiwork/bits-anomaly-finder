import fs from 'fs';
import path from 'path';
import { Tick, Anomaly } from '../engine/types';

const TICKS_PATH = path.resolve(__dirname, '../../data/ticks.json');
const ANOMALIES_PATH = path.resolve(__dirname, '../../data/anomalies.json');
const MAX_TICKS = 5000;

function ensureFile(filePath: string) {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, '[]', { encoding: 'utf8' });
  }
}

function safeRead(filePath: string): any[] {
  ensureFile(filePath);
  try {
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

function safeWrite(filePath: string, arr: any[]) {
  ensureFile(filePath);
  const tmpPath = filePath + '.tmp';
  fs.writeFileSync(tmpPath, JSON.stringify(arr, null, 2), { encoding: 'utf8' });
  fs.renameSync(tmpPath, filePath);
}

export function insert_tick(t: Tick) {
  const ticks = safeRead(TICKS_PATH);
  ticks.push(t);
  if (ticks.length > MAX_TICKS) ticks.splice(0, ticks.length - MAX_TICKS);
  safeWrite(TICKS_PATH, ticks);
}

export function insert_anomaly(a: Anomaly) {
  const anomalies = safeRead(ANOMALIES_PATH);
  anomalies.push(a);
  safeWrite(ANOMALIES_PATH, anomalies);
}

export function get_recent_ticks(limit: number): Tick[] {
  const ticks = safeRead(TICKS_PATH);
  return ticks.slice(-limit);
}

export function get_recent_anomalies(limit: number): Anomaly[] {
  const anomalies = safeRead(ANOMALIES_PATH);
  return anomalies.slice(-limit);
}
