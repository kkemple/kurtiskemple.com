import {
  FUEL_BOOST_MULT,
  FUEL_DRAIN_PER_MI,
  FUEL_WHEELIE_MULT,
  GAS_CAN_GAL,
  LEG_CRUISE_GAL,
  MILES_TO_UNITS,
  OUT_OF_GAS_SCORE_FRACTION,
  SHORT_LEG_MI,
  SPEED_BURN_MAX,
  SPEED_BURN_MIN,
  type StageDef,
  TANK_GALLONS,
} from "./route";

function milesFromDistanceUnits(units: number): number {
  return units / MILES_TO_UNITS;
}

/** Miles between the fill-ups (stage start, stations, stage end) around a point. */
export function legMiles(stage: StageDef, stageDistance: number): number {
  const stops = [
    0,
    ...stage.stationFractions.map((f) => f * stage.distanceUnits),
    stage.distanceUnits,
  ];
  for (let index = 1; index < stops.length; index += 1) {
    const end = stops[index] ?? stage.distanceUnits;
    if (stageDistance < end || index === stops.length - 1) {
      return milesFromDistanceUnits(end - (stops[index - 1] ?? 0));
    }
  }
  return stage.miles;
}

/**
 * Fuel is tuned per leg: cruising burns about LEG_CRUISE_GAL between fill-ups
 * on any leg, so you roll in with a little to spare. Riding faster than
 * cruise burns more (and slower, less), and wheelies and boosts cost extra,
 * so riding hard means grabbing gas cans. Short legs use the bike's plain MPG.
 */
export function fuelDrainGallons(
  distanceUnits: number,
  boosting: boolean,
  wheelie: boolean,
  speedVsCruise: number,
  leg: number,
): number {
  const miles = milesFromDistanceUnits(distanceUnits);
  const perMile =
    leg >= SHORT_LEG_MI ? LEG_CRUISE_GAL / leg : FUEL_DRAIN_PER_MI;
  let mult = Math.min(SPEED_BURN_MAX, Math.max(SPEED_BURN_MIN, speedVsCruise));
  if (boosting) mult *= FUEL_BOOST_MULT;
  if (wheelie) mult *= FUEL_WHEELIE_MULT;
  return miles * perMile * mult;
}

export function clampFuel(gallons: number): number {
  return Math.min(TANK_GALLONS, Math.max(0, gallons));
}

export function addGasCan(gallons: number): number {
  return clampFuel(gallons + GAS_CAN_GAL);
}

export function fillTank(): number {
  return TANK_GALLONS;
}

export function applyOutOfGasScorePenalty(score: number): number {
  return Math.max(0, Math.floor(score * (1 - OUT_OF_GAS_SCORE_FRACTION)));
}
