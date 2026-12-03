import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

export async function getStaticPaths() {
  const blogEntries = await getCollection("blog");
  return blogEntries.map((entry) => ({
    params: { slug: entry.id },
    props: { entry },
  }));
}

function questionsMarkdown(
  faq: { question: string; answer: string }[] | undefined,
) {
  if (!faq?.length) return "";
  const blocks = faq
    .map((item) => `### ${item.question}\n\n${item.answer}`)
    .join("\n\n");
  return `\n\n## Questions\n\n${blocks}\n`;
}

export const GET: APIRoute = ({ props }) => {
  const { entry } = props;
  const body = `# ${entry.data.title}\n\n${entry.body}${questionsMarkdown(entry.data.faq)}`;

  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
