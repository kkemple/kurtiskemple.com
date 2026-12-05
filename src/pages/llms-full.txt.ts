import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { compareBlogPosts, isPublishedPost } from "../blog";
import { renderLlmsFull } from "../llms";

export const prerender = true;

export const GET: APIRoute = async () => {
  const posts = (
    await getCollection("blog", ({ data }) => isPublishedPost(data))
  ).sort(compareBlogPosts);

  return new Response(
    renderLlmsFull(
      posts.map((post) => ({
        title: post.data.title,
        body: post.body,
      })),
    ),
    {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    },
  );
};
