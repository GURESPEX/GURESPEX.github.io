import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

const generated = ["src/routeTree.gen.ts", "dist/**", "verify/**"];

export default defineConfig({
  plugins: [
    // GitHub Pages only serves files, so every route is written out at build time.
    tanstackStart({
      prerender: { enabled: true, crawlLinks: false, autoStaticPathsDiscovery: false },
      pages: [{ path: "/" }, { path: "/404", prerender: { outputPath: "/404.html" } }],
    }),
    viteReact(),
  ],
  build: { chunkSizeWarningLimit: 1200 },
  test: { include: ["src/**/*.test.ts"] },
  lint: { ignorePatterns: generated, options: { typeAware: true, typeCheck: true } },
  fmt: { ignorePatterns: generated },
});
