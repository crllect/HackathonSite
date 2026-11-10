import type { Plugin, ViteDevServer } from "vite";

type VirtualModule = { id: string; watch?: string[]; build: () => unknown };

export const virtualModule = ({ id, watch = [], build }: VirtualModule): Plugin => {
  const resolved = `\0${id}`;
  return {
    name: `virtual:${id}`,
    resolveId: (source) => (source === id ? resolved : undefined),
    load(moduleId) {
      if (moduleId !== resolved) return undefined;
      watch.forEach((file) => this.addWatchFile(file));
      return `export default ${JSON.stringify(build())};`;
    },
    configureServer: (server: ViteDevServer) => {
      server.watcher.add(watch);
      server.watcher.on("change", (file) => {
        if (!watch.includes(file)) return;
        const module = server.moduleGraph.getModuleById(resolved);
        if (module) server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: "full-reload" });
      });
    },
  };
};
