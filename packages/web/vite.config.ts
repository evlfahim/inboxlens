import { defineConfig, type Plugin } from "vite";
import { handleApi } from "./api-server.mjs";

function apiPlugin(): Plugin {
  return {
    name: "inboxlens-api",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url || "/", "http://localhost");
        if (url.pathname.startsWith("/api/")) {
          if (handleApi(req as any, res as any, url)) return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [apiPlugin()],
  server: { port: 5173 },
  preview: { port: 4173 },
  test: { environment: "jsdom" },
});
