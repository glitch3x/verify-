import { createAppServer } from './app.js';

try {
  process.loadEnvFile?.();
} catch {
  // .env file is optional when env vars are injected by the host
}

const PORT = Number(process.env.PORT || 4000);
const server = await createAppServer();

server.listen(PORT, () => {
  console.log(`Verify-ID backend listening on http://localhost:${PORT}`);
});
