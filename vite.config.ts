import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  base: './',
  plugins: [preact()],
  // Emit every asset as a file: the production CSP doesn't allow data: fonts.
  build: { assetsInlineLimit: 0 },
  // Reachable as http://masamune:5173 over the tailnet.
  server: { allowedHosts: ['masamune'] },
  preview: { allowedHosts: ['masamune'] },
  test: { environment: 'node' },
});
