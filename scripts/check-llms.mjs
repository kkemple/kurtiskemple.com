import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

const role = "Head of DevEx @ Sentry | Independent Researcher | Apress Author";

const bio = `Kurtis Kemple is a formerly incarcerated tech leader whose work spans software engineering, developer relations, platform experience, and agent design. Across those disciplines, he focuses on helping people understand the systems they build, make better decisions, and develop the craft to keep those systems working as conditions change.

As Head of Developer Experience at Sentry, Kurtis leads work to help developers and an expanding community of builders move from an idea to software they can understand, debug, and improve. AI is giving more people a way to build: experienced engineers working outside their specialty, operators automating workflows, and founders bringing long-held ideas to life. His focus is on the education, tools, and experiences that help them take responsibility for what they create. Generating code has become easier. Understanding the problem, verifying the result, and knowing what to do when something fails remain essential skills.

His perspective comes from building and supporting software across different environments. At Integral Ad Science and Major League Soccer, he worked on real-time analytics, ETL infrastructure, and experiences connecting digital and physical spaces. Apollo GraphQL and AWS deepened his work in developer platforms, APIs, and infrastructure at scale. At Slack and Salesforce, he brought that experience into platform strategy and agentic experience design. Across these roles, he has built frameworks, programs, and educational experiences that make complex systems easier to reason about and use.

Kurtis is the author of Effective DevRel from Apress and outside work, he pursues independent research at the intersection of black hole thermodynamics and information theory, practices street photography, rides his motorcycles and enjoys time with his kids.`;

const summary = bio.split("\n\n")[0];

const staleRolePhrases = [
  "Sr. Director of Developer Relations",
  "leads developer strategy for the Slack Platform",
  "leads developer strategy for Slack Platform",
  "two more books",
  "Architecting AI Platforms",
];

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function unquote(value) {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

const config = read("astro.config.mjs");
const origin = config.match(/site:\s*"([^"]+)"/)?.[1];
const failures = [];

if (!origin) {
  console.error("astro.config.mjs must set site to a string origin.");
  process.exit(1);
}

const published = [];
const hidden = [];
const blogDir = path.join(root, "src/content/blog");
for (const file of fs.readdirSync(blogDir)) {
  if (!file.endsWith(".md") && !file.endsWith(".mdx")) continue;
  const text = fs.readFileSync(path.join(blogDir, file), "utf8");
  const frontmatter = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";
  const title = unquote(frontmatter.match(/^title:\s*(.*)$/m)?.[1] ?? "");
  const slug = file.replace(/\.mdx?$/, "");
  const isHidden = /^\s*hide:\s*(?:true|"true")\s*$/m.test(frontmatter);
  (isHidden ? hidden : published).push({ slug, title });
}

const bioSource = read("src/data/bio.ts");
const bioExport = bioSource.match(/export const bio = `([\s\S]*?)`;/)?.[1];
if (bioExport !== bio) {
  failures.push(
    "src/data/bio.ts bio must equal Kurt's LinkedIn About text, character for character.",
  );
}
const roleExport = bioSource.match(/export const role =\s*\n?\s*"([^"]*)"/)?.[1];
if (roleExport !== role) {
  failures.push(
    `src/data/bio.ts role must be "${role}".`,
  );
}
if (!bioSource.includes('export const summary = bio.slice(0, bio.indexOf("\\n\\n"))')) {
  failures.push(
    "src/data/bio.ts summary must be the first paragraph of bio, not a second copy.",
  );
}

function sectionTitles() {
  const candidates = ["src/data/homepage.ts", "src/pages/index.astro"];
  for (const rel of candidates) {
    const full = path.join(root, rel);
    if (!fs.existsSync(full)) continue;
    const text = fs.readFileSync(full, "utf8");
    const start = text.indexOf("homepageSections");
    if (start < 0) continue;
    const end = text.indexOf("] as const", start);
    if (end < 0) continue;
    const titles = [...text.slice(start, end).matchAll(/title:\s*"([^"]+)"/g)].map(
      (match) => match[1],
    );
    if (titles.length > 0) return titles;
  }
  return [];
}

const titles = sectionTitles();
if (titles.length === 0) {
  failures.push(
    "Could not read homepage section titles from src/data/homepage.ts or src/pages/index.astro.",
  );
}

function loadDist(name) {
  const full = path.join(root, "dist", name);
  if (!fs.existsSync(full)) {
    failures.push(`dist/${name} is missing. Publish it from the build.`);
    return "";
  }
  return fs.readFileSync(full, "utf8");
}

const llms = loadDist("llms.txt");
const full = loadDist("llms-full.txt");

if (llms && !llms.startsWith("# Kurtis Kemple\n")) {
  failures.push('dist/llms.txt must start with "# Kurtis Kemple".');
}
if (llms && !llms.split("\n").includes(`> ${summary}`)) {
  failures.push(
    "dist/llms.txt must quote the bio's first paragraph as a blockquote.",
  );
}
if (llms && !llms.includes(bio)) {
  failures.push("dist/llms.txt must include the LinkedIn About text verbatim.");
}
if (llms && !llms.split("\n").includes(role)) {
  failures.push("dist/llms.txt must include the role line on its own line.");
}

for (const phrase of staleRolePhrases) {
  if (bioSource.includes(phrase)) {
    failures.push(`src/data/bio.ts still contains "${phrase}".`);
  }
  if (llms.includes(phrase)) {
    failures.push(`dist/llms.txt still contains "${phrase}".`);
  }
}

for (const title of titles) {
  if (llms && !llms.includes(title)) {
    failures.push(`dist/llms.txt is missing homepage section "${title}".`);
  }
}

for (const post of published) {
  const page = `${origin}/blog/${post.slug}/`;
  const twin = `${origin}/blog/${post.slug}/md`;
  if (!llms.includes(`- [${post.title}](${page}):`)) {
    failures.push(`dist/llms.txt is missing published post ${page}`);
  }
  if (!llms.includes(`](${twin})`)) {
    failures.push(`dist/llms.txt is missing the markdown twin ${twin}`);
  }
  const twinPath = path.join(root, "dist", "blog", post.slug, "md");
  if (!fs.existsSync(twinPath)) {
    failures.push(`dist/blog/${post.slug}/md is missing.`);
  } else if (full && !full.includes(fs.readFileSync(twinPath, "utf8"))) {
    failures.push(
      `dist/llms-full.txt does not contain the /md twin for ${post.slug}.`,
    );
  }
}

for (const post of hidden) {
  const page = `${origin}/blog/${post.slug}/`;
  const twin = `${origin}/blog/${post.slug}/md`;
  if (llms.includes(page) || llms.includes(twin) || (full && full.includes(`# ${post.title}\n`))) {
    failures.push(`Hidden post ${post.slug} is included in llms.txt or llms-full.txt.`);
  }
}

const seen = new Set();
for (const url of llms.match(/https?:\/\/[^\s)>]+/g) ?? []) {
  if (!url.startsWith(origin) || seen.has(url)) continue;
  seen.add(url);
  let pathname;
  try {
    pathname = new URL(url).pathname;
  } catch {
    continue;
  }
  if (pathname.endsWith("/") || pathname.endsWith("/md")) continue;
  const leaf = pathname.split("/").pop() ?? "";
  if (leaf.includes(".")) continue;
  failures.push(`${url} lacks a trailing slash.`);
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("ok");
