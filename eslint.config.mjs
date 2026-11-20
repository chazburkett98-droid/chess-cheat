import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {files:['**/*.cjs'],rules:{'@typescript-eslint/no-require-imports':'off'}},
  {files:['app/page.tsx'],rules:{'@next/next/no-img-element':'off'}},
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "public/engine/**",
    "public/recognition/**",
    ".runtime/**",
    "release/**",
    ".build/**",
  ]),
]);

export default eslintConfig;
