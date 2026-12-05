import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { postMarkdown } from "../../../blog";

export async function getStaticPaths() {
  const blogEntries = await getCollection("blog");
  return blogEntries.map((entry) => ({
    params: { slug: entry.id },
    props: { entry },
  }));
}

export const GET: APIRoute = ({ props }) => {
  const { entry } = props;
  return new Response(postMarkdown(entry.data.title, entry.body), {
    status: 200,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
