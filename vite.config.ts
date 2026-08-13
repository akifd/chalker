import { defineConfig } from 'vite'

// Relative base so the build works from any host: GitHub Pages project
// sites, Netlify, a subfolder on a personal domain, or file://.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist',
  },
})
