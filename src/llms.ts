import { markdownTwinPath, postMarkdown } from "./blog";
import { renderLlmsReference } from "./data/llms-reference";

export type LlmsPost = {
  slug: string;
  title: string;
  description: string;
};

function pageUrl(site: URL, pathname: string): string {
  const url = new URL(pathname, site);
  if (!url.pathname.endsWith("/")) {
    url.pathname = `${url.pathname}/`;
  }
  return url.href;
}

function joinTitles(titles: readonly string[]): string {
  if (titles.length <= 1) return titles[0] ?? "";
  return `${titles.slice(0, -1).join(", ")}, and ${titles[titles.length - 1]}`;
}

export function renderLlmsTxt(input: {
  site: URL;
  role: string;
  summary: string;
  bio: string;
  sectionTitles: readonly string[];
  photographyDescription: string;
  posts: readonly LlmsPost[];
}): string {
  const {
    site,
    role,
    summary,
    bio,
    sectionTitles,
    photographyDescription,
    posts,
  } = input;
  const lines = [
    "# Kurtis Kemple",
    "",
    `> ${summary}`,
    "",
    role,
    "",
    bio,
    "",
    renderLlmsReference(site).trim(),
    "",
    "## Site",
    "",
    `- [Home](${pageUrl(site, "/")}): Introduces Kurtis and surfaces featured writing organized by theme — ${joinTitles(sectionTitles)}.`,
    `- [Blog](${pageUrl(site, "/blog")}): Full archive of published writing.`,
    `- [Photography](${pageUrl(site, "/photography")}): ${photographyDescription}`,
    "- [Work](https://linkedin.com/in/kurtiskemple)",
    "- [Research](https://scienceandmathematics.com)",
    "",
    "## Writing",
    "",
  ];

  for (const post of posts) {
    const page = pageUrl(site, `/blog/${post.slug}`);
    const twin = new URL(markdownTwinPath(`/blog/${post.slug}/`), site).href;
    lines.push(
      `- [${post.title}](${page}): ${post.description} [Markdown](${twin})`,
    );
  }

  lines.push("");
  return lines.join("\n");
}

export function renderLlmsFull(
  posts: readonly { title: string; body: string | undefined }[],
): string {
  return posts.map((post) => postMarkdown(post.title, post.body)).join("\n");
}
