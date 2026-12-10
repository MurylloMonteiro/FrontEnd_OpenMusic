import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  // Permite abrir o servidor de desenvolvimento em outros dispositivos da LAN.
  server: {
    host: "0.0.0.0",
    proxy: {
      "/api": {
        target: "https://api.openmusic.online",
        changeOrigin: true,
        secure: true,
        rewrite: path => path.replace(/^\/api/, ""),
      },
    },
  },
  preview: {
    host: "0.0.0.0",
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
})
