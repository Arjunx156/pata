import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// In dev, the API runs under Bun on 8080 (`just api`); Vite proxies to it.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": "http://localhost:8080" } },
});
