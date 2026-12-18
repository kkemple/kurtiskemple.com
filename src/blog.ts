export function isPublishedPost(data: { hide?: boolean }): boolean {
  return data.hide !== true;
}

export function compareBlogPosts<
  T extends { data: { featured?: boolean; pubDate: Date } },
>(a: T, b: T): number {
  if (a.data.featured !== b.data.featured) {
    return a.data.featured ? -1 : 1;
  }
  return b.data.pubDate.getTime() - a.data.pubDate.getTime();
}

export function postMarkdown(title: string, body: string | undefined): string {
  return `# ${title}\n\n${body ?? ""}`;
}

export function markdownTwinPath(pathname: string): string {
  return `${pathname.replace(/\/$/, "")}/md`;
}

export function compareByDate<T extends { data: { pubDate: Date } }>(a: T, b: T): number {
  return b.data.pubDate.getTime() - a.data.pubDate.getTime();
}
