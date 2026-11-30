import { cpSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwind from "@astrojs/tailwind";
import mdx from "@astrojs/mdx";
import netlify from "@astrojs/netlify";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { hiddenBlogPaths } from "./utils/hidden-blog-paths";
import { rehypeTableWrapper } from "./src/plugins/rehype-table-wrapper";
import { remarkMarkMath } from "./src/plugins/remark-mark-math";

const require = createRequire(import.meta.url);
const katexRoot = dirname(require.resolve("katex/package.json"));
const katexDest = fileURLToPath(new URL("./public/vendor/katex", import.meta.url));
mkdirSync(katexDest, { recursive: true });
cpSync(join(katexRoot, "dist/katex.min.css"), join(katexDest, "katex.min.css"));
cpSync(join(katexRoot, "dist/fonts"), join(katexDest, "fonts"), { recursive: true });

// https://astro.build/config
export default defineConfig({
  site: "https://kurtiskemple.com",
  integrations: [
    tailwind(),
    mdx({
      remarkPlugins: [remarkMath, remarkMarkMath],
      rehypePlugins: [rehypeKatex, rehypeTableWrapper],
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
  ],
  output: "static",
  adapter: netlify(),
  fonts: [
    {
      provider: fontProviders.google(),
      name: "Open Sans",
      cssVariable: "--font-open-sans",
      weights: [400, 600],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["sans-serif"],
    },
    {
      provider: fontProviders.google(),
      name: "Abril Fatface",
      cssVariable: "--font-abril-fatface",
      weights: [400],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["serif"],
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
