import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

/** Code checks (Next.js recommended rules + TypeScript). Run: npm run lint */
const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  { ignores: [".next/**", "node_modules/**", "public/**", "tests/**", "next-env.d.ts", "scripts/**", "src/lib/scripts/generateThumbnails.js"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      // The codebase uses `any` at API boundaries on purpose (JSON from the database and Gemini)
      "@typescript-eslint/no-explicit-any": "off",
      // Thumbnails and photos come from YouTube, TikTok and Supabase storage (and local previews of a picked file);
      // next/image would need every host configured and adds nothing for those
      "@next/next/no-img-element": "off",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
];
export default config;
