import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks: {
          "vendor-react": ["react", "react-dom"],
          "vendor-icons": ["lucide-react"],
          // D-03: Tách riêng bộ sinh QR nhẹ khỏi lõi giải mã Camera iOS (lazy-load)
          "vendor-qrcode": ["qrcode"],
          "vendor-scanner": ["jsqr", "@ericblade/quagga2"],
        },
      },
    },
  },
});
