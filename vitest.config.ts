import { defineConfig } from "vitest/config";

// src/lib/**.test.ts — backend rules; src/components/**.test.tsx — frontend components (server-rendered markup).
export default defineConfig({ test: { include: ["src/**/*.test.ts", "src/**/*.test.tsx"] } });
