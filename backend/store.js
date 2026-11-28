import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATA_FILE = path.join(__dirname, 'data', 'verifications.json');

const DEFAULT_STORE = {
  credentials: [],
};

/**
 * Load persisted verification records from disk, initializing defaults if missing.
 */
export async function loadStore(dataFile = DEFAULT_DATA_FILE) {
  try {
    const raw = await fs.readFile(dataFile, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      credentials: Array.isArray(parsed.credentials) ? parsed.credentials : [],
    };
  } catch (err) {
    if (err.code === 'ENOENT') {
      await saveStore(DEFAULT_STORE, dataFile);
      return { credentials: [] };
    }
    throw err;
  }
}

/**
 * Persist verification records to disk.
 */
export async function saveStore(data, dataFile = DEFAULT_DATA_FILE) {
  await fs.mkdir(path.dirname(dataFile), { recursive: true });
  await fs.writeFile(dataFile, JSON.stringify({ credentials: data.credentials || [] }, null, 2), 'utf8');
}
