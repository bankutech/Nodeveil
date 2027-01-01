import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig(({ mode }) => {
  const isDemo = mode === "demo";
  return {
    plugins: [react()],
    resolve: {
      alias: {
        "@fixtures": path.resolve(__dirname, "../../fixtures"),
        "@ml-artifacts": path.resolve(__dirname, "../../ml/artifacts"),
      },
    },
    define: {
      __NODEVEIL_DEMO_ONLY__: JSON.stringify(isDemo),
    },
    build: {
      outDir: isDemo ? "dist-demo" : "dist",
      emptyOutDir: true,
      sourcemap: false,
      target: "es2022",
    },
    server: {
      host: "0.0.0.0",
      port: 3000,
      allowedHosts: true,
      proxy: isDemo
        ? undefined
        : {
            "/api": {
              target: "http://127.0.0.1:8000",
              changeOrigin: false,
            },
          },
    },
  };
});
