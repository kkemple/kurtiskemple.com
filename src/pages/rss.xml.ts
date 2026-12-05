import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
import type { APIContext } from "astro";
import { isPublishedPost } from "../blog";
import { summary } from "../data/bio";
import { requireSite } from "../site";

export async function GET(context: APIContext) {
  const posts = await getCollection("blog", ({ data }) => isPublishedPost(data));
  const sorted = posts.sort(
    (a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime(),
  );

  return rss({
    title: "Kurtis Kemple",
    description: summary,
    site: requireSite(context.site).toString(),
    items: sorted.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.pubDate,
      link: `/blog/${post.id}/`,
    })),
    customData: "<language>en-us</language>",
  });
}
