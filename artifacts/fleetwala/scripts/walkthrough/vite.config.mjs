import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import path from "node:path";
const root = import.meta.dirname;
export default defineConfig(({ command }) => {
  if (command !== "serve") throw Error("Local walkthrough only");
  return {
    root,
    plugins: [react(), tailwind()],
    publicDir: "../../public",
    cacheDir: "../../node_modules/.vite-walkthrough",
    server: {
      host: "127.0.0.1",
      port: 5196,
      strictPort: true,
      fs: { allow: [path.resolve(root, "../../../..")] },
    },
    resolve: {
      alias: [
        {
          find: /^(?:@\/lib|\.)\/(?:auth-context|supabase|repo)$/,
          replacement: path.resolve(root, "adapter.js"),
        },
        { find: "@", replacement: path.resolve(root, "../../src") },
      ],
      dedupe: ["react", "react-dom"],
    },
  };
});
