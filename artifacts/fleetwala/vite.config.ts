import path from 'path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

import runtimeErrorOverlay from '@replit/vite-plugin-runtime-error-modal';

export default defineConfig(async ({ command, mode }) => {
  const rootEnvDir = path.resolve(import.meta.dirname, '../..');
  const pkgEnvDir = path.resolve(import.meta.dirname);
  const allowLocalBuild = process.env.FLEETWALA_ALLOW_LOCAL_BUILD === 'true';

  // For production builds (FW-BUG-009), never let developer .env.local override
  // hosted/CI environment variables. process.env always takes highest precedence.
  let fileEnv: Record<string, string> = {};
  if (command === 'build' && !allowLocalBuild) {
    const fs = await import('node:fs');
    const parseEnvFile = (filePath: string) => {
      if (!fs.existsSync(filePath)) return {};
      const out: Record<string, string> = {};
      for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq <= 0) continue;
        const key = line.slice(0, eq).trim();
        let val = line.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        out[key] = val;
      }
      return out;
    };
    fileEnv = {
      ...parseEnvFile(path.join(rootEnvDir, '.env')),
      ...parseEnvFile(path.join(rootEnvDir, '.env.production')),
      ...parseEnvFile(path.join(pkgEnvDir, '.env')),
      ...parseEnvFile(path.join(pkgEnvDir, '.env.production')),
    };
  } else {
    const rootEnv = loadEnv(mode, rootEnvDir, '');
    const pkgEnv = loadEnv(mode, pkgEnvDir, '');
    fileEnv = { ...rootEnv, ...pkgEnv };
  }

  const pick = (k: string, fallback = '') => {
    const procVal = process.env[k];
    if (typeof procVal === 'string' && procVal.trim().length > 0) return procVal.trim();
    const fileVal = fileEnv[k];
    if (typeof fileVal === 'string' && fileVal.trim().length > 0) return fileVal.trim();
    return fallback;
  };

  const supabaseUrl = pick('VITE_SUPABASE_URL');
  const supabaseKey = pick('VITE_SUPABASE_PUBLISHABLE_KEY');
  const enableLive = pick('VITE_ENABLE_LIVE', 'false');
  const apiBaseUrl = pick('VITE_API_BASE_URL') || pick('VITE_API_URL');
  const isolatedOnly = pick('VITE_ISOLATED_LOCAL_ONLY', 'false');
  const paymentsEnabled = pick('VITE_PAYMENTS_ENABLED', 'false');

  if (command === 'build' && !allowLocalBuild) {
    const isLocalHost = (u: string) => /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(u);
    if (isolatedOnly === 'true') {
      throw new Error('[FW-BUILD-GUARD] Refusing production build with VITE_ISOLATED_LOCAL_ONLY=true.');
    }
    if (supabaseUrl && isLocalHost(supabaseUrl)) {
      throw new Error(`[FW-BUILD-GUARD] Refusing production build with local VITE_SUPABASE_URL (${supabaseUrl}).`);
    }
    if (apiBaseUrl && isLocalHost(apiBaseUrl)) {
      throw new Error(`[FW-BUILD-GUARD] Refusing production build with local VITE_API_BASE_URL/VITE_API_URL (${apiBaseUrl}).`);
    }
  }

  const rawPort = pick('PORT', '3000');
  const port = Number(rawPort) || 3000;
  const basePath = pick('BASE_PATH', '/');

  return {
    base: basePath,
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseUrl),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(supabaseKey),
      'import.meta.env.VITE_ENABLE_LIVE': JSON.stringify(enableLive),
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiBaseUrl),
      'import.meta.env.VITE_API_URL': JSON.stringify(apiBaseUrl),
      'import.meta.env.VITE_ISOLATED_LOCAL_ONLY': JSON.stringify(isolatedOnly),
      'import.meta.env.VITE_PAYMENTS_ENABLED': JSON.stringify(paymentsEnabled),
    },
    plugins: [
      react(),
      tailwindcss(),
      ...(process.env.REPL_ID !== undefined ? [runtimeErrorOverlay()] : []),
      ...(process.env.NODE_ENV !== 'production' &&
      process.env.REPL_ID !== undefined
        ? [
            await import('@replit/vite-plugin-cartographer').then((m) =>
              m.cartographer({
                root: path.resolve(import.meta.dirname, '..'),
              }),
            ),
            await import('@replit/vite-plugin-dev-banner').then((m) =>
              m.devBanner(),
            ),
          ]
        : []),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'src'),
        '@assets': path.resolve(
          import.meta.dirname,
          '..',
          '..',
          'attached_assets',
        ),
      },
      dedupe: ['react', 'react-dom'],
    },
    root: path.resolve(import.meta.dirname),
    envDir: rootEnvDir,
    build: {
      outDir: path.resolve(import.meta.dirname, 'dist/public'),
      emptyOutDir: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/@supabase') || id.includes('node_modules/@tanstack')) {
              return 'vendor-supabase';
            }
            if (id.includes('node_modules/@radix-ui')) {
              return 'vendor-ui';
            }
            if (id.includes('node_modules/lucide-react')) {
              return 'vendor-icons';
            }
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/wouter/')
            ) {
              return 'vendor-react';
            }
          },
        },
      },
    },
    server: {
      port,
      strictPort: true,
      host: '0.0.0.0',
      allowedHosts: true,
      fs: {
        strict: true,
      },
      proxy: {
        '/api': {
          target: 'http://localhost:5000',
          changeOrigin: true,
        },
      },
    },
    preview: {
      port,
      host: '0.0.0.0',
      allowedHosts: true,
    },
  };
});
