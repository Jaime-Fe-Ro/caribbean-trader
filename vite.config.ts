import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The build is one self-contained HTML file, so it runs by double-clicking it.
export default defineConfig({
  base: './', // it is served from a folder, not from the top of a site
  plugins: [viteSingleFile()],
  build: { chunkSizeWarningLimit: 4000 },
});
