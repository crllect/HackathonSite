import { defineConfig } from "vite";
import solid from "vite-plugin-solid";
import { fileURLToPath } from "node:url";
import { campuses } from "./build/campuses.ts";
import { waterField } from "./build/waterField.ts";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [solid(), campuses(here("./osm"), ["harvard", "mit"]), waterField()],
  css: {
    preprocessorOptions: {
      scss: { additionalData: `@use "${here("./src/styles/tools")}" as *;\n` },
    },
  },
  resolve: {
    alias: { "~": here("./src") },
  },
});
