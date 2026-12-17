import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Import boundaries:
  // - HeroUI only inside the wrapper layer (src/components/ui), so swapping it touches one folder.
  // - Features talk to each other only through their index.ts ("@/features/auth"), never deep paths.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/ui/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@heroui/*", "react-aria-components", "react-aria-components/*"],
              message: "Import Pm* components from \"@/components/ui\" instead.",
            },
            {
              group: ["@/features/*/*"],
              message: "Import from the feature's entry point (\"@/features/<name>\"), not its internal files.",
            },
          ],
        },
      ],
    },
  },
  // Shared UI must not depend on any feature.
  {
    files: ["src/components/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["@/features/*"], message: "Shared UI must not import features." }] },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
