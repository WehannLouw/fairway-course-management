import { defineConfig } from "vite";

export default defineConfig({
  root: "course management",
  base: "./",
  build: {
    outDir: "../dist-course",
    emptyOutDir: true,
  },
});
