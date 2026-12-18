import { defineConfig } from 'vite';

export default defineConfig({
  base: '/claude-project/petiteville/',
  build: { chunkSizeWarningLimit: 2000 },
});
