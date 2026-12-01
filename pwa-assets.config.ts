import { defineConfig, minimal2023Preset, type Preset } from "@vite-pwa/assets-generator/config";

const fullBleedAppIconPreset: Preset = {
  ...minimal2023Preset,
  transparent: {
    ...minimal2023Preset.transparent,
    favicons: [],
    padding: 0,
  },
  maskable: {
    ...minimal2023Preset.maskable,
    padding: 0,
    resizeOptions: {
      fit: "cover",
      background: "#f0f2f6",
    },
  },
  apple: {
    ...minimal2023Preset.apple,
    padding: 0,
    resizeOptions: {
      fit: "cover",
      background: "#f0f2f6",
    },
  },
};

export default defineConfig({
  preset: fullBleedAppIconPreset,
  images: ["public/icons/logo.svg"],
});
