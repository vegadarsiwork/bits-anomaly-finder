/**
 * CoinGecko API poller with retry logic
 */

import fetch from 'node-fetch';

const COINGECKO_URL = 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=inr';
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

export class Poller {
  constructor(apiKey) {
    this.apiKey = apiKey;
  }

  /**
   * Fetch current BTC/INR price from CoinGecko
   * @returns {Promise<{price: number, timestamp: string, latencyMs: number}>}
   */
  async fetch() {
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const startTime = Date.now();
        
        const response = await fetch(COINGECKO_URL, {
          method: 'GET',
          headers: {
            'x-cg-demo-api-key': this.apiKey
          }
        });

        if (!response.ok) {
          if (response.status === 429) {
            throw new Error('Rate limit exceeded (429)');
          }
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        const latencyMs = Date.now() - startTime;

        if (!data.bitcoin || typeof data.bitcoin.inr !== 'number') {
          throw new Error('Invalid response format from CoinGecko');
        }

        return {
          price: data.bitcoin.inr,
          timestamp: new Date().toISOString(),
          latencyMs
        };
      } catch (error) {
        console.error(`[Poller] Attempt ${attempt}/${MAX_RETRIES} failed:`, error.message);
        
        if (attempt === MAX_RETRIES) {
          throw error;
        }
        
        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS * attempt));
      }
    }
  }
}
