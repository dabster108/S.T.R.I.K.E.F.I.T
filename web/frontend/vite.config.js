import fs from "fs";
import path from "path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function serveModelsSrc() {
  const root = path.resolve(__dirname, "models-src");
  return {
    name: "serve-models-src",
    configureServer(server) {
      server.middlewares.use("/models-src", (req, res, next) => {
        try {
          const rel = decodeURIComponent((req.url || "/").split("?")[0]).replace(/^\/+/, "");
          const file = path.normalize(path.join(root, rel));
          if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return next();
          const ext = path.extname(file).toLowerCase();
          const types = {
            ".fbx": "application/octet-stream",
            ".jpeg": "image/jpeg",
            ".jpg": "image/jpeg",
            ".png": "image/png",
            ".webp": "image/webp",
          };
          res.setHeader("Content-Type", types[ext] || "application/octet-stream");
          res.setHeader("Cache-Control", "no-cache");
          fs.createReadStream(file).pipe(res);
        } catch {
          next();
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Dev proxy target; override with BACKEND_URL=http://host:port npm run dev
  const env = loadEnv(mode, process.cwd(), "");
  const backend = env.BACKEND_URL || "http://localhost:4000";

  return {
    plugins: [react(), tailwindcss(), serveModelsSrc()],
    assetsInclude: ["**/*.fbx", "**/*.FBX"],
    build: {
      rollupOptions: {
        output: {
          // Stable vendor chunks: downloaded in parallel and cached across deploys, so only app code re-downloads on release.
          manualChunks(id) {
            // Keep Vite's tiny dynamic-import helper out of the three chunk, or the entry would statically depend on it.
            if (id.includes("vite/preload-helper")) return "vendor-react";
            if (!id.includes("node_modules")) return undefined;
            if (/node_modules\/(three|@react-three|three-stdlib|postprocessing|meshline|maath|troika|@monogrid|camera-controls|detect-gpu|suspend-react|its-fine)\//.test(id)) return "vendor-three";
            if (/node_modules\/(gsap|lenis|@studio-freight)\//.test(id)) return "vendor-motion";
            if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler|@remix-run|zustand)\//.test(id)) return "vendor-react";
            return undefined;
          },
        },
      },
    },
    server: {
      port: 5173,
      host: true,
      fs: { allow: [".."] },
      proxy: {
        "/api/broadcast/ws": { target: backend, ws: true },
        "/api": backend,
        "/socket.io": { target: backend, ws: true },
      },
    },
  };
});
