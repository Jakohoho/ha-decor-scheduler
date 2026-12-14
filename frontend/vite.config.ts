import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";

const outDir = resolve(import.meta.dirname, "../custom_components/decor_scheduler/frontend");

/** Schreibt die Prüfsumme des Bundles neben die Datei (Cache-Busting `?v=<version>-<hash>`, Spezifikation 8.6). */
function bundleHash(): Plugin {
  return {
    name: "decor-bundle-hash",
    apply: "build",
    closeBundle() {
      const file = resolve(outDir, "decor-scheduler-panel.js");
      const hash = createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 8);
      writeFileSync(resolve(outDir, "decor-scheduler-panel.js.hash"), `${hash}\n`);
    },
  };
}

export default defineConfig({
  build: {
    target: "es2022",
    outDir,
    emptyOutDir: true,
    minify: true,
    sourcemap: false,
    lib: {
      entry: resolve(import.meta.dirname, "src/panel.ts"),
      formats: ["es"],
      fileName: () => "decor-scheduler-panel.js",
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
  plugins: [bundleHash()],
  test: { include: ["tests/**/*.test.ts"], environment: "node" },
});
