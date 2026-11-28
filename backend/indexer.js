const DEFAULT_RPC_URL = 'https://api.devnet.solana.com';
const DEFAULT_PROGRAM_ID = '8Fu5G9CZg327MuGpBeMtfXT9dvtzrjSVZ8KfhKgp99U1';

async function rpcCall(rpcUrl, method, params) {
  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!res.ok) {
    throw new Error(`Solana RPC error (${res.status})`);
  }
  const json = await res.json();
  if (json.error) {
    throw new Error(json.error.message || 'Solana RPC returned an error.');
  }
  return json.result;
}

/**
 * Create a Solana JSON-RPC transaction verifier and program indexer.
 */
export function createSolanaIndexer({
  rpcUrl = process.env.SOLANA_RPC_URL || DEFAULT_RPC_URL,
  programId = process.env.VERIFY_ID_PROGRAM_ID || DEFAULT_PROGRAM_ID,
} = {}) {
  let _pollTimer = null;
  let _wsSocket = null;
  let _stopped = false;

  return {
    rpcUrl,
    programId,

    /**
     * Confirm a Solana transaction on-chain and verify the expected signer participated.
     */
    async verifyConfirmedTransaction({ txSignature, expectedWallet }) {
      const tx = await rpcCall(rpcUrl, 'getTransaction', [
        txSignature,
        { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 0 },
      ]);

      if (!tx) {
        return { confirmed: false, reason: 'Transaction not found on Solana RPC yet.' };
      }
      if (tx.meta?.err) {
        return { confirmed: false, reason: 'Transaction failed on-chain.' };
      }

      const accountKeys = (tx.transaction?.message?.accountKeys || []).map((k) =>
        typeof k === 'string' ? k : k.pubkey,
      );
      if (expectedWallet && !accountKeys.includes(expectedWallet)) {
        return { confirmed: false, reason: 'Wallet address was not part of the confirmed transaction.' };
      }

      return {
        confirmed: true,
        slot: tx.slot,
        blockTime: tx.blockTime ? new Date(tx.blockTime * 1000).toISOString() : null,
      };
    },

    /**
     * Fetch recent signatures for the configured Verify-ID Anchor program and persist them.
     */
    async syncProgramTransactions(store) {
      if (!programId) {
        return { synced: 0, skipped: true, reason: 'VERIFY_ID_PROGRAM_ID not configured' };
      }

      const signatures = await rpcCall(rpcUrl, 'getSignaturesForAddress', [
        programId,
        { limit: 20, commitment: 'confirmed' },
      ]);

      let synced = 0;
      for (const entry of signatures || []) {
        await store.recordIndexedTx({
          txSignature: entry.signature,
          programId,
          slot: entry.slot,
          blockTime: entry.blockTime ? new Date(entry.blockTime * 1000).toISOString() : null,
          status: entry.err ? 'failed' : 'confirmed',
        });
        synced += 1;
      }

      return { synced, skipped: false };
    },

    /**
     * Start a background polling loop that calls syncProgramTransactions every `intervalMs`.
     */
    startPolling(store, intervalMs = 30_000) {
      if (!programId || _pollTimer) return;
      _stopped = false;

      const tick = async () => {
        if (_stopped) return;
        try {
          await this.syncProgramTransactions(store);
        } catch (err) {
          console.error('[indexer] poll error:', err.message);
        }
        if (!_stopped) {
          _pollTimer = setTimeout(tick, intervalMs);
        }
      };

      _pollTimer = setTimeout(tick, intervalMs);
      console.log(`[indexer] Background polling started (every ${intervalMs / 1000}s)`);
    },

    /**
     * Subscribe to Solana WebSocket `logsSubscribe` filtered to the program ID.
     * Falls back to startPolling() if global WebSocket is unavailable.
     */
    startWebSocketSync(store, { wsUrl, pollFallbackMs = 30_000 } = {}) {
      if (!programId) return;
      _stopped = false;

      const resolvedWs = wsUrl || process.env.SOLANA_WS_URL || rpcUrl.replace(/^http/, 'ws');
      const WS = typeof globalThis.WebSocket !== 'undefined' ? globalThis.WebSocket : null;

      if (!WS) {
        console.warn('[indexer] Global WebSocket unavailable — falling back to polling.');
        this.startPolling(store, pollFallbackMs);
        return;
      }

      const connect = () => {
        if (_stopped) return;
        try {
          _wsSocket = new WS(resolvedWs);
        } catch (err) {
          console.warn('[indexer] WebSocket connect failed, falling back to polling:', err.message);
          this.startPolling(store, pollFallbackMs);
          return;
        }

        _wsSocket.onopen = () => {
          console.log('[indexer] WebSocket connected, subscribing to program logs...');
          _wsSocket.send(
            JSON.stringify({
              jsonrpc: '2.0',
              id: 1,
              method: 'logsSubscribe',
              params: [{ mentions: [programId] }, { commitment: 'confirmed' }],
            }),
          );
        };

        _wsSocket.onmessage = async (event) => {
          try {
            const msg = JSON.parse(typeof event.data === 'string' ? event.data : event.data.toString());
            if (msg.result !== undefined && typeof msg.result === 'number') return;
            if (msg.method === 'logsNotification') {
              await this.syncProgramTransactions(store);
            }
          } catch {
            // Ignore malformed frames
          }
        };

        _wsSocket.onerror = (err) => {
          console.error('[indexer] WebSocket error:', err.message || 'connection error');
        };

        _wsSocket.onclose = () => {
          _wsSocket = null;
          if (!_stopped) {
            console.warn('[indexer] WebSocket closed — reconnecting in 10s...');
            _pollTimer = setTimeout(connect, 10_000);
          }
        };
      };

      connect();
    },

    /**
     * Stop all background polling / WebSocket reconnects.
     */
    stopBackgroundSync() {
      _stopped = true;
      if (_pollTimer) {
        clearTimeout(_pollTimer);
        _pollTimer = null;
      }
      if (_wsSocket) {
        try {
          _wsSocket.close();
        } catch {
          // Ignore close errors during shutdown
        }
        _wsSocket = null;
      }
    },
  };
}
