/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/claude-project/wavelength/',
  plugins: [react(), tailwindcss()],
  // Spotify exige 127.0.0.1 (pas "localhost") pour les redirect URI en HTTP.
  server: { host: '127.0.0.1', port: 5173 },
  test: { environment: 'node' },
})
