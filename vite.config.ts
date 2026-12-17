import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  server: {
    port: 5173,
    // the API runs on port 4000 (see server/README); this lets the page call /api/v1 directly
    proxy: { "/api": "http://localhost:4000", "/uploads": "http://localhost:4000" },
  },
});
