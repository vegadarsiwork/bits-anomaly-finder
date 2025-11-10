import { Tick } from '../engine/types';

const COINGECKO_URL = 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=inr';
const SYMBOL = 'BTCINR';
const SOURCE = 'coingecko';
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

export async function get_latest_price(apiKey?: string): Promise<Tick & { symbol: string; latencyMs: number }> {
  let attempt = 0;
  while (attempt < MAX_RETRIES) {
    const start = Date.now();
    try {
      const options: RequestInit = {
        method: 'GET',
        headers: {
          'x-cg-demo-api-key': apiKey || '',
        },
      };
      const response = await fetch(COINGECKO_URL, options);
      const latency = Date.now() - start;
      if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
      const data = await response.json();
      if (data?.bitcoin?.inr !== undefined) {
        return {
          timestamp: new Date().toISOString(),
          symbol: SYMBOL,
          price: data.bitcoin.inr,
          source: SOURCE,
          latencyMs: latency,
        };
      }
      throw new Error('Invalid response structure');
    } catch (err) {
      attempt++;
      if (attempt >= MAX_RETRIES) {
        throw new Error(`Failed to fetch price after ${MAX_RETRIES} attempts: ${err}`);
      }
      await new Promise((res) => setTimeout(res, RETRY_DELAY_MS));
    }
  }
  throw new Error('Unreachable code');
}
