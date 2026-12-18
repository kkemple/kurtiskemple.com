import type { APIRoute, GetStaticPaths } from "astro";
import { encode, fileName, shapes, themeNames } from "../../desktop/wallpaper-images";

export const prerender = true;

export const getStaticPaths = (() =>
  themeNames.flatMap((_, mode) =>
    shapes.map((shape) => ({ params: { file: fileName(mode, shape) }, props: { mode, shape } })),
  )) satisfies GetStaticPaths;

/** One wallpaper image: a time of day painted for one viewport shape. */
export const GET: APIRoute = async ({ props }) =>
  new Response(new Uint8Array(await encode(props.mode as number, props.shape as number)), {
    headers: { "Content-Type": "image/png" },
  });
