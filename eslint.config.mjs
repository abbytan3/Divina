import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores([".next/**", "next-env.d.ts"]),
  {
    // The dev-only fixture must not ship; load it through fixtures/dev/passage.ts.
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: ["**/fixtures/**/*.json"] },
      ],
    },
  },
]);
