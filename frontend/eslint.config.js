import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["node_modules", "dist", "e2e/*.mjs"] },
  js.configs.recommended,
  { files: ["e2e/*.js"], languageOptions: { globals: Object.fromEntries("window document fetch location history structuredClone setTimeout URLSearchParams ShadowRoot getComputedStyle".split(" ").map(k => [k, "readonly"])) } },
  ...tseslint.configs.recommended,
  {
    rules: {
      // Spezifikation 8.6/13: keine ha-*-Elemente (nicht öffentlich), keine privaten HA-Helfer.
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=/<ha-[a-z-]+/]",
          message: "Keine ha-*-Elemente verwenden (nicht öffentliche API).",
        },
        {
          selector: "TemplateElement[value.raw=/<ha-[a-z-]+/]",
          message: "Keine ha-*-Elemente verwenden (nicht öffentliche API).",
        },
      ],
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
);
