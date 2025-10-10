import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/codex-orchestrator-lite/',
  build: {
    outDir: 'dist'
  }
});
