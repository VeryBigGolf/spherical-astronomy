import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// KaTeX lists woff2, woff and ttf for each face. Every current browser takes woff2; the rest would triple the file.
const woff2Only = { name: 'katex-woff2-only', enforce: 'pre' as const, transform: (code: string, id: string) => (id.includes('katex') && id.includes('.css') ? code.replace(/,url\([^)]*\.(?:woff|ttf)\) format\("(?:woff|truetype)"\)/g, '') : undefined) };

export default defineConfig({ base: './', plugins: [woff2Only, react(), tailwindcss(), viteSingleFile()], build: { assetsInlineLimit: 1e8, chunkSizeWarningLimit: 4000 } });
