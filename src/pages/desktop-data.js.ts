import type { APIRoute } from "astro";
import { sourceModule } from "../desktop/source";

export const prerender = true;

/** The desktop's data, shared by every desktop page and cached by the browser. */
export const GET: APIRoute = async () =>
  new Response(await sourceModule(), {
    headers: { "Content-Type": "text/javascript; charset=utf-8" },
  });
