import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { compareBlogPosts, isPublishedPost } from "../blog";
import { bio, role, summary } from "../data/bio";
import { homepageSections } from "../data/homepage";
import { photographyDescription } from "../data/photography";
import { renderLlmsTxt } from "../llms";
import { requireSite } from "../site";

export const prerender = true;

export const GET: APIRoute = async ({ site }) => {
  const posts = (
    await getCollection("blog", ({ data }) => isPublishedPost(data))
  ).sort(compareBlogPosts);

  return new Response(
    renderLlmsTxt({
      site: requireSite(site),
      role,
      summary,
      bio,
      sectionTitles: homepageSections.map((section) => section.title),
      photographyDescription,
      posts: posts.map((post) => ({
        slug: post.id,
        title: post.data.title,
        description: post.data.description,
      })),
    }),
    {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    },
  );
};
