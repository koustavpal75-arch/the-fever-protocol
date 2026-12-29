import { defineConfig } from 'vite';

// GitHub Pages serves this repository beneath /the-fever-protocol/.
// Local development and ordinary local builds continue to use the root path.
export default defineConfig(({ mode }) => ({
  base: mode === 'github-pages' ? '/the-fever-protocol/' : '/',
}));
