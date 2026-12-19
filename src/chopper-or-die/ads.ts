import {
  ART_W,
  INK,
  PARALLAX,
  PINK,
  scrollForParallaxBand,
  WHITE,
  YELLOW,
} from "./palette";
import { wrap } from "./pixel";

/**
 * Roadside billboards: made-up businesses and road jokes, some for every
 * stretch of the trip and some for one stage's part of the country. None
 * is a real company or person.
 *
 * Each billboard slot shows the next ad from its stage's shuffled list every
 * time it comes round again, so a stage rarely repeats one on screen.
 */
export interface Ad {
  /** Up to three short lines; the first is the headline. */
  lines: readonly string[];
  face: string;
  headline: string;
  ink: string;
}

const CREAM = "#fdf3d8";
const MINT = "#bfe8d0";
const SKY = "#bcd9f2";
const ORANGE = "#ff9a3c";
const RED = "#d8332c";
const NAVY = "#1d2b53";
const GREEN = "#2f7a46";
const PURPLE = "#6a3d9a";

const ad = (
  lines: readonly string[],
  face = YELLOW,
  headline = PINK,
  ink = INK,
): Ad => ({ lines, face, headline, ink });

/** For every stage. */
const ROADSIDE: readonly Ad[] = [
  ad(["CHOPPER", "OR DIE!!"]),
  ad(["PIE.", "THAT'S IT.", "JUST PIE."], CREAM, RED),
  ad(["WORLD'S 2ND", "LARGEST BALL", "OF TWINE"], SKY, NAVY),
  ad(["LAST GAS", "FOR 200 MI.", "PROBABLY."], WHITE, RED),
  ad(["TAXIDERMY", "& ESPRESSO", "OPEN LATE"], CREAM, GREEN),
  ad(["HURT? WE SUE!", "DEWEY CHEATUM", "& HOWE"], NAVY, YELLOW, WHITE),
  ad(["MOTEL ZZZ", "SHEETS:", "CLEAN-ISH"], MINT, PURPLE),
  ad(["YOUR AD HERE", "NOBODY READS", "THESE ANYWAY"], WHITE, INK),
  ad(["BEEF JERKY", "IT JERKS BACK"], ORANGE, INK),
  ad(["DIVORCE $99", "DRIVE-THRU", "NO WAITING"], PINK, YELLOW, WHITE),
  ad(["FIREWORKS", "& FIRST AID", "NEXT EXIT"], RED, YELLOW, WHITE),
  ad(["MYSTERY SPOT", "GRAVITY", "OPTIONAL"], PURPLE, YELLOW, WHITE),
  ad(["ANTIQUES", "& JUNK", "SAME THING"], CREAM, PURPLE),
  ad(["ROADKILL CAFE", "YOU KILL IT", "WE GRILL IT"], YELLOW, RED),
  ad(["SNAKE FARM", "PETTING ZOO", "AT OWN RISK"], GREEN, YELLOW, WHITE),
  ad(["WE BUY GOLD", "AND REGRETS"], NAVY, YELLOW, WHITE),
  ad(["TIRED?", "SO IS THIS", "BILLBOARD."], SKY, INK),
  ad(["FREE WIFI", "PASSWORD:", "BUY SOMETHING"], WHITE, NAVY),
  ad(["ALL-U-CAN-EAT", "BUFFET", "WEAR STRETCHY"], ORANGE, WHITE),
  ad(["KARAOKE", "TONIGHT", "BRING EARPLUGS"], PURPLE, PINK, WHITE),
  ad(["SEE THE", "WHATSIT!", "ONLY $5"], YELLOW, PURPLE),
  ad(["BOTTOMLESS", "COFFEE", "SLEEP? NAH."], INK, ORANGE, WHITE),
  ad(["TATTOOS", "WHILE U WAIT", "NO REFUNDS"], INK, PINK, WHITE),
  ad(["BAIT & TACKLE", "& SUSHI"], MINT, NAVY),
  ad(["HELMETS", "NOW IN BEIGE"], CREAM, INK),
  ad(["MISS YOUR EX?", "WE DON'T.", "-EVERYONE"], PINK, WHITE, INK),
];

/** For one stage's stretch of road, by stage number. */
const LOCAL: Readonly<Record<number, readonly Ad[]>> = {
  1: [
    ad(["STUDIO APT", "$4,000/MO", "NO WINDOWS"], WHITE, RED),
    ad(["SOURDOUGH", "SO SOUR", "IT HURTS"], CREAM, RED),
    ad(["FOG: FREE", "PARKING: $80"], SKY, NAVY),
  ],
  2: [
    ad(["DONNER PARTY", "CATERING", "JUST KIDDING"], CREAM, RED),
    ad(["RENO.", "IT'S FINE."], NAVY, PINK, WHITE),
    ad(["CHAINS", "REQUIRED", "BLING OPTIONAL"], SKY, INK),
  ],
  3: [
    ad(["NEXT TOWN", "IS A MIRAGE"], ORANGE, INK),
    ad(["LUCKY 7", "CASINO", "ODDS: NOPE"], RED, YELLOW, WHITE),
    ad(["SHADE", "NEXT 80 MI", "BRING A HAT"], YELLOW, RED),
  ],
  4: [
    ad(["SALT.", "WE HAVE IT."], WHITE, NAVY),
    ad(["LAND SPEED", "RECORD HERE", "NOT YOURS"], SKY, RED),
    ad(["LAKE", "MOSTLY", "IMAGINARY"], MINT, NAVY),
  ],
  5: [
    ad(["ARCHES", "SAME ROCK", "NEW HOLES"], ORANGE, WHITE),
    ad(["DINO TRACKS", "PROBABLY", "A COW"], CREAM, GREEN),
    ad(["RIVER RAFTS", "& LIFE", "INSURANCE"], SKY, NAVY),
  ],
  6: [
    ad(["ELEV 11,158", "OXYGEN EXTRA"], SKY, NAVY),
    ad(["BRAKES?", "YOU'LL WANT", "THOSE"], RED, YELLOW, WHITE),
    ad(["SKI RENTALS", "& CASTS"], WHITE, RED),
  ],
  7: [
    ad(["CORN.", "ALSO CORN.", "MORE CORN."], YELLOW, GREEN),
    ad(["BUFFALO", "BURGERS", "SORRY BILL"], CREAM, RED),
    ad(["COWS AHEAD", "THEY'RE", "JUDGING YOU"], MINT, INK),
  ],
  8: [
    ad(["FLAT AHEAD", "NEXT 400 MI"], YELLOW, INK),
    ad(["TORNADO", "SHELTER", "& BAIT SHOP"], SKY, NAVY),
    ad(["OZ? NO.", "JUST WIND."], GREEN, YELLOW, WHITE),
  ],
  9: [
    ad(["TOASTED", "RAVIOLI", "TRUST US"], ORANGE, WHITE),
    ad(["ARCH TOURS", "TINY", "ELEVATOR"], WHITE, NAVY),
    ad(["BBQ", "SAUCE ON", "EVERYTHING"], RED, YELLOW, WHITE),
  ],
  10: [
    ad(["BOURBON", "TASTING", "PARK FIRST"], ORANGE, INK),
    ad(["FRIED", "EVERYTHING", "YES THAT TOO"], YELLOW, RED),
    ad(["HORSE RACE", "BET ON", "THE SLOW ONE"], GREEN, YELLOW, WHITE),
  ],
  11: [
    ad(["MOTHMAN", "SIGHTINGS", "& PANCAKES"], INK, RED, WHITE),
    ad(["HILLS AHEAD", "ALL OF THEM"], MINT, GREEN),
    ad(["COAL", "STILL HERE"], INK, ORANGE, WHITE),
  ],
  12: [
    ad(["SUNSCREEN", "LAST CHANCE"], YELLOW, RED),
    ad(["THE OCEAN!", "YOU MADE IT", "NOW TURN BACK"], SKY, NAVY),
    ad(["SALTWATER", "TAFFY", "DENTIST NEXT"], PINK, WHITE, INK),
  ],
};

function seeded(seed: number): () => number {
  let state = seed * 2654435761 >>> 0;
  return () => {
    state = (state ^ (state << 13)) >>> 0;
    state = (state ^ (state >>> 17)) >>> 0;
    state = (state ^ (state << 5)) >>> 0;
    return state / 4294967296;
  };
}

const poolCache = new Map<number, readonly Ad[]>();

/** A stage's ads: its local ones twice over, then the roadside ones, shuffled. */
export function stageAds(stageId: number): readonly Ad[] {
  const cached = poolCache.get(stageId);
  if (cached) return cached;
  const local = LOCAL[stageId] ?? [];
  const pool = [...local, ...local, ...ROADSIDE];
  const rand = seeded(stageId + 1);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  // A local ad twice in a row would show the same board back to back.
  for (let i = 1; i < pool.length; i += 1) {
    if (pool[i] === pool[i - 1]) {
      const k = (i + 2) % pool.length;
      [pool[i], pool[k]] = [pool[k]!, pool[i]!];
    }
  }
  poolCache.set(stageId, pool);
  return pool;
}

/**
 * Jokes told one small sign at a time, in four slots marked "joke0" to
 * "joke3" across a loop of the props layer. Each loop tells the next one.
 */
const ROAD_JOKES: readonly (readonly [string, string, string, string])[] = [
  ["DON'T READ", "SIGNS WHILE", "YOU RIDE.", "...OOPS."],
  ["IF YOU CAN", "READ THIS", "YOU'RE GOING", "TOO SLOW."],
  ["ARE WE", "THERE YET?", "NO.", "STILL NO."],
  ["YOUR MOM", "CALLED.", "SHE SAYS", "SLOW DOWN."],
  ["HELMET HAIR", "BEATS", "NO HAIR.", "-DOCTORS"],
  ["NOTHING", "TO SEE", "FOR 80 MI.", "TOLD YA."],
  ["THIS SIGN", "COST $9,000", "WORTH IT?", "DOUBT IT."],
];

/** The joke line for a "joke:N:L" kind, or undefined for any other kind. */
export function jokeLine(kind: string): string | undefined {
  const m = /^joke:(\d+):([0-3])$/.exec(kind);
  if (!m) return undefined;
  return ROAD_JOKES[Number(m[1])]?.[Number(m[2])];
}

/** Slots per loop of the props layer that a stage could put a billboard in. */
const SLOT_BUCKETS = 8;

/**
 * The prop kind for a slot this frame: billboards ("bb") become "bb:N", the
 * Nth ad of the stage's list. A slot moves on to a new ad each time it wraps
 * round (its lap), and two slots in one loop get different ads. Joke slots
 * ("joke0".."joke3") become "joke:N:L", line L of the lap's joke.
 *
 * `x` is the slot's place in the loop, `raw` the props layer's unwrapped
 * scroll offset in art pixels.
 */
export function adSlotKind(stageId: number, kind: string, x: number, raw: number): string {
  const lap = Math.floor((raw - x) / ART_W);
  const joke = /^joke([0-3])$/.exec(kind);
  if (joke) {
    const n = ROAD_JOKES.length;
    return `joke:${((lap % n) + n) % n}:${joke[1]}`;
  }
  if (kind !== "bb") return kind;
  const bucket = Math.round((x / ART_W) * SLOT_BUCKETS) % SLOT_BUCKETS;
  const n = stageAds(stageId).length;
  const index = (((lap * SLOT_BUCKETS + bucket) % n) + n) % n;
  return `bb:${index}`;
}

/** The ad for a "bb:N" kind, or undefined for any other kind. */
export function adForKind(stageId: number, kind: string): Ad | undefined {
  if (!kind.startsWith("bb:")) return undefined;
  return stageAds(stageId)[Number(kind.slice(3))];
}

/** Gas station signs: a made-up brand and price for each stage. */
export interface GasBrand {
  name: string;
  price: string;
  face: string;
  ink: string;
}

const GAS: Readonly<Record<number, GasBrand>> = {
  2: { name: "GAS-O-RAMA", price: "$5.89", face: YELLOW, ink: INK },
  3: { name: "LAST DROP", price: "$6.66", face: RED, ink: WHITE },
  5: { name: "TANK YOU", price: "$4.79", face: SKY, ink: NAVY },
  6: { name: "HIGH OCTANE", price: "$4.99", face: WHITE, ink: RED },
  7: { name: "GUZZLERS", price: "$3.49", face: ORANGE, ink: INK },
  8: { name: "FILL 'ER UP", price: "$3.29", face: GREEN, ink: WHITE },
  9: { name: "GAS & GRUB", price: "$3.39", face: CREAM, ink: RED },
  10: { name: "PUMP N GO", price: "$3.59", face: MINT, ink: NAVY },
  11: { name: "HOLLER GAS", price: "$3.69", face: NAVY, ink: YELLOW },
  12: { name: "LAST STOP", price: "$3.99", face: PINK, ink: WHITE },
};

export function gasBrand(stageId: number): GasBrand {
  return GAS[stageId] ?? { name: "GAS", price: "$4.20", face: WHITE, ink: INK };
}

/**
 * A stage's prop slots scrolled into place for this frame, with each
 * billboard showing its ad for the lap it is on.
 */
export function scrollProps(
  stageId: number,
  slots: readonly (readonly [string, number, ...unknown[]])[],
  scroll: number,
): readonly (readonly [string, number])[] {
  const raw = Math.round(
    (scrollForParallaxBand(scroll, "gameplay") * PARALLAX.props) / 2,
  );
  return slots.map(
    (slot) =>
      [adSlotKind(stageId, slot[0], slot[1], raw), wrap(slot[1] - raw, ART_W)] as const,
  );
}
