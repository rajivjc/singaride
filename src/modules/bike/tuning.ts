/** Every number that shapes how the bike feels. Metres, seconds, radians. */
export const TUNING = {
  wheelbase: 1.05,
  wheelRadius: 0.34,

  // Pedalling: constant power, capped at low speed so pulling away is smooth.
  // With the drag below, cruising settles near 29 km/h and sprinting near 45.
  maxAccel: 3.2,
  cruisePower: 8.4,
  sprintPower: 29.8,
  airDrag: 0.0145,
  /** Multiplied by the surface's own drag. */
  rollingDrag: 0.12,
  maxSpeed: 16,
  /**
   * With kopi, as long as one pedals: this much more push, up to a speed that the bike also reaches downhill.
   * Over the last `boostEase` metres a second there is less and less of it.
   */
  boostAccel: 6,
  boostSpeed: 16,
  boostEase: 2.5,

  /** About 5 km/h, where cycling isn't allowed. See walking.ts. */
  walkingPace: 1.4,
  /** How gently the bike eases down to it. From cruising that takes about 11 m. */
  walkingDecel: 2.5,

  brakeDecel: 6.5,
  reverseSpeed: 1.4,
  /** How long to hold "back" at a standstill before walking the bike backwards. */
  reverseDelay: 0.25,

  /** Share of real gravity on slopes. Full gravity makes flyovers a slog. */
  slopeEffect: 0.6,

  // Steering: tight when slow, limited by lean when fast.
  maxSteer: 0.75,
  maxYawRate: 1.7,
  /** On dry asphalt, before the surface's grip. */
  maxLateralAccel: 6,
  steerIn: 7,
  steerOut: 10,
  leanResponse: 9,

  // Contact shape: three circles along the bike, two wider ones for the hands
  // and elbows, and one for the head. The hands reach 0.35 m out. The rest of
  // `armRadius` is for railings, which are a little thicker than their line.
  bodyRadius: 0.28,
  bodyBottom: 0.25,
  bodyTop: 1.75,
  armRadius: 0.39,
  /** Also the handlebar's height, less a little. Lower posts pass under it. */
  armBottom: 0.95,
  headRadius: 0.17,
  headBottom: 1.3,
  headHeight: 1.6,
  /** Share of the wheelbase from the rear axle. */
  elbowsAt: 0.45,
  handlebarAt: 0.77,
  /** How far the contact circles at the wheels sit beyond the axles, so that they reach the tyres' edges. */
  wheelOverhang: 0.057,

  maxStepUp: 0.3,
  /** Drops deeper than this act as a railing, so nobody rides off a flyover. */
  maxDrop: 1.2,
  /** Between this and `maxDrop` the bike falls; smaller steps are just a bump. */
  fallDrop: 0.35,
  gravity: 9.81,
} as const;
