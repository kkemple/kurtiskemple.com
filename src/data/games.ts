import type { ImageMetadata } from "astro";
import chopperOrDieShot from "../assets/games/chopper-or-die.png";

export interface Game {
  title: string;
  path: string;
  kind: string;
  description: string;
  shot: ImageMetadata;
}

export const chopperOrDie: Game = {
  title: "Chopper or Die",
  path: "/chopper-or-die/",
  kind: "Arcade",
  description:
    "An 80s skate-punk arcade ride from San Francisco to Virginia Beach. Pull wheelies, whip chains, hit every stage goal, and don't run out of gas.",
  shot: chopperOrDieShot,
};

/** The Games app's list, in order. */
export const games: Game[] = [chopperOrDie];
