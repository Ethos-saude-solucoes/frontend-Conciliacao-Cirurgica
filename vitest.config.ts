import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [
    {
      name: "css-url-stub",
      enforce: "pre",
      resolveId: (id) => (id.endsWith(".css?url") ? "\0css-url" : null),
      load: (id) => (id === "\0css-url" ? 'export default ""' : null),
    },
    react(),
  ],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
