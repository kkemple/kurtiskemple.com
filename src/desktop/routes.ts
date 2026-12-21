/**
 * Every view on the desktop has a real address. This table is the single
 * source for both sides: the static pages in src/pages/[...route].astro and
 * the desktop's router (SOURCE.routes, read by src/desktop/app.js).
 *
 * `code` is the desktop's own name for a view: a plain app name ("library")
 * or a kind and a key ("volume:5546", "read:3" — an index into the posts).
 */
import type { DesktopData as Source } from "./source";

export interface DesktopRoute {
  code: string;
  path: string;
  title: string;
  description: string;
}

const FIGURE_SLUGS = ["torus-knots", "lissajous-curves", "mobius-strip"];
const EXPERIMENT_SLUGS = ["standing-waves", "maurer-roses"];

export function desktopRoutes(source: Source): DesktopRoute[] {
  const site = " | Kurtis Kemple";
  const routes: DesktopRoute[] = [
    {
      code: "archive",
      path: "/blog/",
      title: "Writing" + site,
      description:
        "Writing by Kurtis Kemple on agentic experience design, platform engineering, DevRel strategy, markets, power and the mind.",
    },
    { code: "bookmarks", path: "/blog/bookmarks/", title: "Bookmarks" + site, description: "Essays you’ve starred." },
    {
      code: "gallery",
      path: "/photography/",
      title: "Photography" + site,
      description:
        "Street and portrait photography by Kurtis Kemple. Gallery-featured work exploring urban life, people, and place.",
    },
    {
      code: "library",
      path: "/library/",
      title: "Library" + site,
      description: "Kurtis Kemple’s library — books currently reading, read, to read, and set aside.",
    },
    {
      code: "vinyl",
      path: "/vinyl/",
      title: "Vinyl" + site,
      description: "Kurtis Kemple’s vinyl collection: dig through the crate and spin a record.",
    },
    {
      code: "groovebox",
      path: "/groovebox/",
      title: "Groovebox" + site,
      description: "A groovebox in the browser: four machines, sixteen steps, hold-to-play effects. Save a link or download a WAV.",
    },
    {
      code: "science",
      path: "/science/",
      title: "Science" + site,
      description: "Interactive figures: torus knots, Lissajous curves and the Möbius strip.",
    },
    {
      code: "labs",
      path: "/labs/",
      title: "Labs" + site,
      description: "Standing waves and Maurer roses you can change and export.",
    },
    {
      code: "games",
      path: "/games/",
      title: "Games" + site,
      description: "Games by Kurtis Kemple, starting with Chopper or Die, an 80s skate-punk arcade ride.",
    },
    {
      code: "about",
      path: "/about/",
      title: "My story" + site,
      description: "How Kurtis Kemple went from a jail cell to developer experience and black hole research.",
    },
    {
      code: "research",
      path: "/research/",
      title: "Research" + site,
      description: "Independent research by Kurtis Kemple on the mathematics of physical systems.",
    },
    {
      code: "book",
      path: "/book/",
      title: "Effective DevRel" + site,
      description: "Effective DevRel, Kurtis Kemple’s book from Apress on the strategy, operations and measurement of developer relations.",
    },
    { code: "help", path: "/help/", title: "Help" + site, description: "How to use this desktop." },
  ];

  source.data.posts.forEach((post, i) => {
    routes.push({ code: `read:${i}`, path: `/blog/${post.slug}/`, title: post.title + site, description: post.description });
  });
  source.order.forEach((id) => {
    const title = source.data.pics[id];
    routes.push({
      code: `picture:${id}`,
      path: `/photography/${id}/`,
      title: `${title} | Photography${site}`,
      description: source.descriptions[title] ?? title,
    });
  });
  for (const book of source.books) {
    routes.push({
      code: `volume:${book.id}`,
      path: `/library/${book.id}/`,
      title: `${book.title} | Library${site}`,
      description: `${book.title} by ${book.author}, on Kurtis Kemple’s shelf.`,
    });
  }
  source.records.forEach((record, i) => {
    const [artist, title, year] = record;
    routes.push({
      code: `record:${i}`,
      path: `/vinyl/${record[10]}/`,
      title: `${artist} — ${title} | Vinyl${site}`,
      description: `${title} by ${artist} (${year}) in Kurtis Kemple’s vinyl collection.`,
    });
  });
  source.science.forEach((figure, i) => {
    routes.push({
      code: `figure:${i}`,
      path: `/science/${FIGURE_SLUGS[i]}/`,
      title: `${figure.title} | Science${site}`,
      description: figure.desc,
    });
  });
  source.labs.forEach((lab, i) => {
    routes.push({
      code: `experiment:${i}`,
      path: `/labs/${EXPERIMENT_SLUGS[i]}/`,
      title: `${lab.title} | Labs${site}`,
      description: lab.desc,
    });
  });

  const seen = new Set<string>();
  for (const route of routes) {
    if (seen.has(route.path)) throw new Error(`Two desktop views share ${route.path}`);
    seen.add(route.path);
  }
  return routes;
}

/** code → path, for the desktop's router. */
export function routeMap(routes: DesktopRoute[]): Record<string, string> {
  return Object.fromEntries(routes.map((route) => [route.code, route.path]));
}
