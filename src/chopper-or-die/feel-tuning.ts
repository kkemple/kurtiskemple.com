// Chopper or Die · how the bike handles, in one place. Every rule is on.
// Turn one off here, or with ?feel on the dev server, to ride the old way.
// Keep the existing units of road speed (pixels per reference tick).
export const switches = {
  newestDirection: true,
  wheelieTap: true,
  whipBuffer: true,
  steadyRamp: true,
  quickRecovery: true,
};

export const tuning = {
  // A reversal has no timing window. Both devices use physical press order.
  steerPxPerS: 250,
  oilSteerPxPerS: 125,
  forwardPxPerS: 120,
  backPxPerS: 130,

  wheeliePitchRad: -0.38,
  wheelieBlendPerRefTick: 0.22,
  airPitchRad: -0.16,
  airBlendPerRefTick: 0.1,
  wheelieMinS: 0.09,
  whipBufferS: 0.12,
  whipSwingS: 0.28,
  whipRecoveryS: 0.5,

  // Preserve the shipping arc at the reference rate. Gravity is positive down.
  referenceHz: 60,
  gravityPxPerS2: 780,
  rampBasePxPerS: 335,
  rampGainPxPerSPerSpeedUnit: 18,
  rampStartPx: 4,
  trickDurationS: 0.45,
  trickOverlapS: 0.05,
  bailRemainingS: 0.15,

  originalLockS: 0.85,
  nonfatalLockS: 0.4,
  protectionS: 2.2,
  fatalDelayS: 0.62,
  retainedSpeedRatio: 0.52,
  clockToleranceS: 1e-9,
};
