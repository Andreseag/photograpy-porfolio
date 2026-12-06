/// <reference types="vitest/config" />
import { getViteConfig } from "astro/config";
import { loadEnv } from "vite";

export default getViteConfig({
  test: {
    testTimeout: 60_000,
    // Expone todas las variables de .env (no solo PUBLIC_) a import.meta.env en los tests
    env: loadEnv("test", process.cwd(), ""),
  },
});
