import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
import type { APIContext } from "astro";
import { bio } from "../data/bio";

export async function GET(context: APIContext) {
  const posts = await getCollection(
    "blog",
    ({ data }) => data.hide !== true,
  );
  const sorted = posts.sort(
    (a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime(),
  );

  return rss({
    title: "Kurtis Kemple",
    description: bio.synopsis,
    site: context.site?.toString() ?? "https://kurtiskemple.com",
    items: sorted.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.pubDate,
      link: `/blog/${post.id}/`,
    })),
    customData: "<language>en-us</language>",
  });
}
