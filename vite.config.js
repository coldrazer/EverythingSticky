import { defineConfig } from 'vite';

export default defineConfig({
  // relative base so the built app works from any host (Firebase Hosting, GH Pages, a file server)
  base: './',
  build: {
    target: 'es2022'
  },
  // allow the sandbox preview host (and any custom host) to serve this app
  preview: {
    host: '0.0.0.0',
    allowedHosts: true
  },
  server: {
    host: '0.0.0.0',
    allowedHosts: true
  }
});
