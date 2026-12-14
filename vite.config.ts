import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // '@/...' é o caminho que os componentes do AlignUI usam
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
