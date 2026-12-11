import {
  FUEL_BOOST_MULT,
  FUEL_DRAIN_PER_MI,
  FUEL_WHEELIE_MULT,
  GAS_CAN_GAL,
  MILES_TO_UNITS,
  OUT_OF_GAS_SCORE_FRACTION,
  TANK_GALLONS,
} from "./route";

export function milesFromDistanceUnits(units: number): number {
  return units / MILES_TO_UNITS;
}

export function fuelDrainGallons(
  distanceUnits: number,
  boosting: boolean,
  wheelie: boolean,
): number {
  const miles = milesFromDistanceUnits(distanceUnits);
  let mult = 1;
  if (boosting) mult *= FUEL_BOOST_MULT;
  if (wheelie) mult *= FUEL_WHEELIE_MULT;
  return miles * FUEL_DRAIN_PER_MI * mult;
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

export function outOfGasPenaltyAmount(score: number): number {
  return score - applyOutOfGasScorePenalty(score);
}
