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
          },
          {
            src: ["./src/assets/fonts/open-sans-latin.woff2"],
            weight: 600,
            style: "normal",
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
