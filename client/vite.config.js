import { defineConfig } from "vite";

export default defineConfig({
  server: {
    proxy: {
      "/api/auth-cookie-probe": {
        target: "http://localhost:4000",
        changeOrigin: true,
      },
    },
  },
});
