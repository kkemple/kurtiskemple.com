export function requireSite(site: URL | undefined): URL {
  if (site == null) {
    throw new Error(
      "Set site in astro.config.mjs. Do not hardcode the origin under src/.",
    );
  }
  return site;
}
