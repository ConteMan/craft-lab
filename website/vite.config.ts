import path from 'node:path';
import { defineConfig, type Connect } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { version } from '../package.json';

const serveChangelog: Connect.NextHandleFunction = (request, _response, next) => {
  if (request.method === 'GET' || request.method === 'HEAD') {
    request.url = request.url?.replace(/^\/changelog(?=\?|$)/, '/changelog/index.html');
  }
  next();
};

export default defineConfig({
  root: path.resolve(__dirname),
  appType: 'mpa',
  plugins: [react(), tailwindcss(), {
    name: 'craft-lab-changelog-route',
    configureServer(server) { server.middlewares.use(serveChangelog); },
    configurePreviewServer(server) { server.middlewares.use(serveChangelog); },
  }],
  define: {
    __CRAFT_LAB_VERSION__: JSON.stringify(version),
  },
  build: {
    outDir: path.resolve(__dirname, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        home: path.resolve(__dirname, 'index.html'),
        changelog: path.resolve(__dirname, 'changelog/index.html'),
      },
    },
  },
});
