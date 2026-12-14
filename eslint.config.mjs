import { defineConfig } from "eslint/config";
import next from "eslint-config-next";

export default defineConfig([
  { ignores: ["supabase/functions/**", "lib/**/*.d.mts"] },
  { extends: [...next] },
]);
