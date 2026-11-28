import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { nodePolyfills } from 'vite-plugin-node-polyfills';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  root: __dirname,
  envDir: path.resolve(__dirname, '..'),
  plugins: [
    react(),
    nodePolyfills({
      include: ['buffer', 'process'],
      globals: {
        Buffer: true,
        process: true,
      },
    }),
  ],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: path.resolve(__dirname, '../dist'),
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'walletconnect-vendor', test: /node_modules[\\/](@walletconnect|@reown|@solana-mobile)/ },
            { name: 'solana-vendor', test: /node_modules[\\/]@solana/ },
            { name: 'motion-vendor', test: /node_modules[\\/]framer-motion/ },
            { name: 'react-vendor', test: /node_modules[\\/](react|react-dom|react-router-dom)/ },
          ],
        },
      },
    },
  },
});
