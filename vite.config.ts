import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@images": path.resolve(import.meta.dirname, "src/Assets/Images"),
      "@login": path.resolve(import.meta.dirname, "src/Components/Login"),
      "@portal": path.resolve(import.meta.dirname, "src/Components/Portal"),
      "@delib": path.resolve(import.meta.dirname, "src/Components/Delib"),
      "@framework": path.resolve(import.meta.dirname, "src/Components/Framework"),
    },
  },
  server: {
    port: 3000,
  },
  build: {
    outDir: "build",
  },
});
