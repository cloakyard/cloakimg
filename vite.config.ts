/// <reference lib="es2025.regexp" />

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defaultClientConditions, defineConfig } from "vite-plus";
import pkg from "./package.json" with { type: "json" };

declare const process: { env: Record<string, string | undefined> };

const appBase = process.env.VITE_APP_BASE_PATH || "/";

// The editor opens one image at a time. Give each selected file its own window.
const imageFileHandler = {
  action: appBase,
  launch_type: "multiple-clients",
  accept: {
    "image/png": [".png"],
    "image/jpeg": [".jpg", ".jpeg"],
    "image/webp": [".webp"],
    "image/avif": [".avif"],
    "image/gif": [".gif"],
    "image/heic": [".heic"],
    "image/heif": [".heif"],
  },
};

export default defineConfig({
  base: appBase,
  resolve: {
    // Transformers.js already loads version-matched ORT WASM from its CDN.
    // Select ORT's supported external-WASM entry so Vite does not also emit
    // its 25.6 MiB fallback binary (Workers assets are limited to 25 MiB).
    // Keep Vite's defaults for all other conditional package exports.
    conditions: ["onnxruntime-web-use-extern-wasm", ...defaultClientConditions],
  },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    rollupOptions: {
      input: { main: "index.html", privacy: "privacy/index.html", recovery: "404.html" },
    },
  },
  server: {
    allowedHosts: true,
  },
  // Discover lazy model/codec dependencies before an editing session starts.
  // A new dependency optimized mid-session reloads the page and loses its image.
  optimizeDeps: {
    include: [
      "@huggingface/transformers",
      "@mediapipe/tasks-vision",
      "@jsquash/avif/encode.js",
      "@base-ui/react/menu",
    ],
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "prompt",
      includeAssets: [
        "cloakimg-mark.svg",
        "cloakimg-mark-light.svg",
        "cloakimg-mark-dark.svg",
        "icons/favicon.svg",
        "icons/favicon.ico",
        "icons/apple-touch-icon.png",
        "icons/cloakyard.svg",
        "icons/logo.svg",
      ],
      manifest: {
        name: "CloakIMG",
        short_name: "CloakIMG",
        id: appBase,
        description:
          "A private photo editor. Edit, compose and export on your device, including exact passport and visa photo sheets.",
        theme_color: "#fafbfc",
        background_color: "#fafbfc",
        display: "standalone",
        orientation: "any",
        scope: appBase,
        start_url: appBase,
        icons: [
          {
            src: "icons/pwa-64x64.png",
            sizes: "64x64",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "icons/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "icons/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "icons/maskable-icon-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
        screenshots: [
          {
            src: "screenshots/phone-light.png",
            sizes: "780x1688",
            type: "image/png",
            form_factor: "narrow",
            label:
              "CloakIMG phone editor with a photo, Adjust controls and the tool dock in light mode",
          },
          {
            src: "screenshots/phone-dark.png",
            sizes: "780x1688",
            type: "image/png",
            form_factor: "narrow",
            label:
              "CloakIMG phone editor with a photo, Adjust controls and the tool dock in dark mode",
          },
          {
            src: "screenshots/desktop-light.png",
            sizes: "1440x900",
            type: "image/png",
            form_factor: "wide",
            label:
              "CloakIMG desktop editor with a photo, tool rail and Adjust inspector in light mode",
          },
          {
            src: "screenshots/desktop-dark.png",
            sizes: "1440x900",
            type: "image/png",
            form_factor: "wide",
            label:
              "CloakIMG desktop editor with a photo, tool rail and Adjust inspector in dark mode",
          },
        ],
        file_handlers: [imageFileHandler],
      },
      workbox: {
        // Only the editor entry needs an offline app shell.
        navigateFallbackAllowlist: [
          new RegExp(`^${RegExp.escape(appBase)}(?:index\\.html)?(?:\\?|$)`),
        ],
        globPatterns: ["composer/*.webp", "**/*.{js,css,html,svg,png,woff2}"],
        globIgnores: [
          "composer/*-motion-*.webp",
          "screenshots/**",
          "icons/og-image.png",
          // Modern export codecs are lazy by design. The HEIC WASM is
          // emitted as its own lazy chunk; pre-caching either chunk would
          // make every first visit pay for codecs most users never use.
          "**/exportCodec.worker-*.js",
          "**/heif-codec-*.js",
          "**/avif_enc_mt.worker-*.js",
        ],
        runtimeCaching: [
          {
            // Cache modern export codecs after first use. This preserves a
            // small initial PWA install while keeping AVIF/HEIC export
            // available offline once the user has loaded that local codec.
            urlPattern:
              /\/assets\/(?:exportCodec\.worker|heif-codec|avif_enc(?:_mt)?(?:\.worker)?)-[^/]+\.(?:js|wasm)$/,
            handler: "CacheFirst",
            options: {
              cacheName: "cloakimg-modern-image-codecs",
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 8, maxAgeSeconds: 31_536_000 },
            },
          },
        ],
        skipWaiting: false,
        cleanupOutdatedCaches: true,
        // Every shell asset and local webfont is precached. Without a
        // runtime route there is no consumer for navigation preload,
        // and Workbox 7.4 now validates that relationship strictly.
        navigationPreload: false,
      },
    }),
  ],
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    ignorePatterns: [
      "src/editor/vendor/heif-codec.js",
      ".agents/**",
      ".claude/skills/**",
      "docs/air/assets/**",
    ],
  },
  lint: {
    ignorePatterns: [
      "docs/air/assets/**",
      "handoff-readonly/**",
      // Vendored skill bundles — third-party UI for Hallmark, mirrored
      // to both `.claude/` (Claude Code) and `.agents/` (Agent SDK).
      // The bundled `main.js` files trip catch-param + floating-
      // promise rules that we don't enforce on third-party code.
      ".claude/skills/**",
      ".agents/skills/**",
      // Generated from the pinned, reviewable C++ sources under
      // vendor/heif-codec; lint the source and wrapper, not Emscripten output.
      "src/editor/vendor/heif-codec.js",
    ],
    options: { typeAware: true, typeCheck: true },
  },
  test: {
    // Vitest v4 compatibility: preserve mock call history.
    // Remove after tests no longer rely on calls from setup or earlier tests.
    // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
    // https://vitest.dev/guide/migration/#clearmocks-is-enabled-by-default
    clearMocks: false,
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    environment: "jsdom",
    globals: false,
    pool: "forks",
    setupFiles: ["./src/test/setup.ts"],
  },
});
