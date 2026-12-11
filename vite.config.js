import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
// base './' = funciona em qualquer pasta ou subdomínio da Hostinger
export default defineConfig({ base: './', plugins: [react(), tailwindcss()], build: { outDir: 'dist', chunkSizeWarningLimit: 1500 } });
