import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import basicSsl from "@vitejs/plugin-basic-ssl";

// `npm run dev:phone` serves HTTPS on your LAN so a phone browser will allow camera access.
// The /api proxy keeps the page and the API on one origin (no CORS, no mixed-content errors).
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === "https" ? [basicSsl()] : [])],
  server: {
    host: true,
    proxy: { "/api": { target: process.env.API_TARGET || "http://127.0.0.1:5000", changeOrigin: true } },
  },
}));
