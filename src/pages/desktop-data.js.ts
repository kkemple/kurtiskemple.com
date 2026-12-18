import type { APIRoute } from "astro";
import { sourceScript } from "../desktop/source";

export const prerender = true;

/** The desktop's data, shared by every desktop page and cached by the browser. */
export const GET: APIRoute = async () =>
  new Response(await sourceScript(), {
    headers: { "Content-Type": "text/javascript; charset=utf-8" },
  });
