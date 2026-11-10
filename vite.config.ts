import { defineConfig } from "vite";
import solid from "vite-plugin-solid";
import { fileURLToPath } from "node:url";
import { campuses } from "./build/campuses";
import { waterField } from "./build/waterField";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [solid(), campuses(here("./osm"), ["harvard", "mit"]), waterField()],
  resolve: {
    alias: { "~": here("./src") },
  },
});
