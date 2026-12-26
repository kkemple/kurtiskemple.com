import type { ImageMetadata } from "astro";
import chopperOrDieShot from "../assets/games/chopper-or-die.png";
import fleetingMomentsShot from "../assets/games/fleeting-moments.png";
import switchbackRallyShot from "../assets/games/switchback-rally.webp";

export interface Game {
  title: string;
  path: string;
  kind: string;
  description: string;
  shot: ImageMetadata;
}

export const chopperOrDie: Game = {
  title: "Chopper or Die",
  path: "/games/chopper-or-die/",
  kind: "Motorcycles",
  description:
    "An 80s skate-punk arcade ride from San Francisco to Virginia Beach. Pull wheelies, whip chains, hit every stage goal, and don't run out of gas.",
  shot: chopperOrDieShot,
};

export const fleetingMoments: Game = {
  title: "Fleeting Moments",
  path: "/games/fleeting-moments/",
  kind: "Photography",
  description:
    "A pixel photography game. Frame the street, coast, night sky, or neon Tokyo — wait for a swallow, a dolphin, or a red umbrella — then take the shot.",
  shot: fleetingMomentsShot,
};

export const switchbackRally: Game = {
  title: "Switchback Rally",
  path: "/games/switchback-rally/",
  kind: "Rally",
  description:
    "A 2.4 km gravel time trial through Pine Pass. Drive from the cockpit, catch the slides, and watch highlight replays of your own run.",
  shot: switchbackRallyShot,
};

/** Full Games hub list, in order. */
export const games: Game[] = [chopperOrDie, fleetingMoments, switchbackRally];

/** Compact desktop pocket: two games only (hub still lists all three). */
export const pocketGames: Game[] = [chopperOrDie, switchbackRally];
