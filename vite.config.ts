import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@images": path.resolve(__dirname, "src/Assets/Images"),
      "@login": path.resolve(__dirname, "src/Components/Login"),
      "@portal": path.resolve(__dirname, "src/Components/Portal"),
      "@delib": path.resolve(__dirname, "src/Components/Delib"),
      "@framework": path.resolve(__dirname, "src/Components/Framework"),
    },
  },
  server: {
    port: 3000,
  },
  build: {
    outDir: "build",
  },
});
