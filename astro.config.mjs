import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwind from "@astrojs/tailwind";
import mdx from "@astrojs/mdx";
import netlify from "@astrojs/netlify";
import react from "@astrojs/react";
import viteReact from "@vitejs/plugin-react";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { hiddenBlogPaths } from "./utils/hidden-blog-paths";
import { rehypeExternalLinks } from "./src/plugins/rehype-external-links";
import { rehypeTableWrapper } from "./src/plugins/rehype-table-wrapper";
import { remarkMarkMath } from "./src/plugins/remark-mark-math";

// Latin subset Google Fonts served for these files.
const latinUnicodeRange = [
  "U+0000-00FF",
  "U+0131",
  "U+0152-0153",
  "U+02BB-02BC",
  "U+02C6",
  "U+02DA",
  "U+02DC",
  "U+0304",
  "U+0308",
  "U+0329",
  "U+2000-206F",
  "U+20AC",
  "U+2122",
  "U+2191",
  "U+2193",
  "U+2212",
  "U+2215",
  "U+FEFF",
  "U+FFFD",
];

// KaTeX's CSS lists woff2, then woff, then ttf. Drop the fallbacks before Vite
// copies them so only woff2 is deployed. Vite module ids always use "/".
function katexWoff2Only() {
  return {
    name: "katex-woff2-only",
    enforce: "pre",
    transform(code, id) {
      const file = id.split("?", 1)[0];
      if (!/[\\/]katex[\\/]/.test(file) || !file.endsWith(".css")) return;
      // `*.css?url` is a JS module that re-exports the transformed stylesheet.
      if (code.includes("export default")) return;
      const stripped = code.replace(
        /,url\([^)]+\.(?:woff|ttf)\) format\("[^"]+"\)/g,
        "",
      );
      if (stripped === code) {
        this.warn(
          "KaTeX CSS has no woff/ttf url() fallbacks to remove; the stylesheet format may have changed.",
        );
      }
      return stripped.replace(
        /url\((fonts\/[^)]+\.woff2)\)/g,
        "url($1?no-inline)",
      );
    },
  };
}

// The Vinyl app's React root is made by the desktop's own script, not by an
// Astro island, so Astro doesn't put React's fast-refresh preamble on the page
// (it does only before an island hydrates). Without it, every component module
// throws in dev. Production builds have no preamble and need none.
function reactPreambleOnEveryPage() {
  return {
    name: "react-preamble-on-every-page",
    hooks: {
      "astro:config:setup": ({ command, injectScript }) => {
        if (command === "dev") injectScript("page", viteReact.preambleCode.replace("__BASE__", "/"));
      },
    },
  };
}

// https://astro.build/config
export default defineConfig({
  site: "https://kurtiskemple.com",
  integrations: [
    tailwind({ applyBaseStyles: false }),
    mdx({
      remarkPlugins: [remarkMath, remarkMarkMath],
      rehypePlugins: [rehypeKatex, rehypeTableWrapper, rehypeExternalLinks],
    }),
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname.replace(/\/$/, "") || "/";
        return (
          !hiddenBlogPaths.has(pathname) &&
          !pathname.endsWith("/md") &&
          pathname !== "/rss.xml"
        );
      },
    }),
    // React: the Vinyl app (src/vinyl/mount.tsx), Groovebox's islands (src/groovebox/components) and the Labs experiments (src/labs/components).
    react({ include: ["src/vinyl/**", "src/groovebox/**", "src/labs/**"] }),
    reactPreambleOnEveryPage(),
  ],
  output: "static",
  adapter: netlify(),
  vite: {
    plugins: [katexWoff2Only()],
  },
  fonts: [
    {
      provider: fontProviders.local(),
      name: "Open Sans",
      cssVariable: "--font-open-sans",
      fallbacks: ["sans-serif"],
      options: {
        variants: [
          {
            src: ["./src/assets/fonts/open-sans-latin.woff2"],
            weight: 400,
            style: "normal",
            unicodeRange: latinUnicodeRange,
          },
          {
            src: ["./src/assets/fonts/open-sans-latin.woff2"],
            weight: 600,
            style: "normal",
            unicodeRange: latinUnicodeRange,
          },
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: "Abril Fatface",
      cssVariable: "--font-abril-fatface",
      fallbacks: ["serif"],
      options: {
        variants: [
          {
            src: ["./src/assets/fonts/abril-fatface-latin.woff2"],
            weight: 400,
            style: "normal",
            unicodeRange: latinUnicodeRange,
          },
        ],
      },
    },
  ],
  markdown: {
    shikiConfig: {
      themes: { light: "vitesse-light", dark: "vitesse-dark" },
      wrap: true,
      lineNumbers: true,
    },
  },
});
