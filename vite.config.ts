import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'firebase-auth',
              test: /[\\/]node_modules[\\/](@?firebase[\\/]auth)[\\/]/,
              priority: 30,
              includeDependenciesRecursively: false,
            },
            {
              name: 'firebase',
              test: /[\\/]node_modules[\\/](firebase|@firebase)[\\/]/,
              priority: 20,
            },
            {
              name: 'react-vendor',
              test: /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
              priority: 20,
            },
            {
              name: 'data-utils',
              test: /[\\/]node_modules[\\/](@tanstack|zustand|zod)[\\/]/,
              priority: 15,
            },
          ],
        },
      },
    },
  },
});
