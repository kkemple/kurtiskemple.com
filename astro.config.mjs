import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwind from "@astrojs/tailwind";
import mdx from "@astrojs/mdx";
import netlify from "@astrojs/netlify";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { hiddenBlogPaths } from "./utils/hidden-blog-paths";
import { rehypeTableWrapper } from "./src/plugins/rehype-table-wrapper";

// https://astro.build/config
export default defineConfig({
  site: "https://kurtiskemple.com",
  integrations: [
    tailwind(),
    mdx({
      remarkPlugins: [remarkMath],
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
