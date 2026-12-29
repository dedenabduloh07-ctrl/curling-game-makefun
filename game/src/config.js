// Sheet geometry and tuning for Granite & Glass — Curling Club.
// Everything is in canvas pixels on a 1280x720 stage; the sheet is seen
// from above, delivery (hack) on the left, house on the right.

export const STAGE = { width: 1280, height: 720 };

export const SHEET = {
  left: 36,
  right: 948,
  top: 74,
  bottom: 646,
  centreY: 360,
  hackX: 118,
  hogLineX: 408,
  teeX: 772,
  backLineX: 902,
  houseRadius: 118,
  stoneRadius: 17,
};

export const TEAMS = [
  {
    id: 0,
    name: 'YOU',
    club: 'Coral Granite',
    handle: '#ff5a3c',
    handleDark: '#c73a22',
    handleLight: '#ffb199',
    banner: '#7a2415',
  },
  {
    id: 1,
    name: 'WREN',
    club: 'Glacier Blue',
    handle: '#2e7fe8',
    handleDark: '#1b56a8',
    handleLight: '#a8d2ff',
    banner: '#173d6e',
  },
];

export const MATCH = {
  ends: 8,
  stonesPerEnd: 8,
};

export const ICE = {
  friction: 54, // px/s^2 deceleration of a sliding stone
  sweepFrictionFactor: 0.52, // sweeping polishes the ice: stone runs farther
  sweepCurlFactor: 0.55, // and holds a straighter line
  curlStrength: 7.4, // lateral acceleration scale, grows as the stone slows
  restitution: 0.93, // granite-on-granite bounce
  stopSpeed: 4, // below this a stone is at rest
  minDeliverySpeed: 150,
  maxDeliverySpeed: 545,
};

// Named weight zones shown on the power meter, as delivery speeds.
export const WEIGHT_ZONES = [
  { label: 'GUARD', upTo: 242, colour: '#8fd0ff' },
  { label: 'DRAW', upTo: 302, colour: '#7fe3a8' },
  { label: 'HIT', upTo: 430, colour: '#ffd166' },
  { label: 'PEEL', upTo: ICE.maxDeliverySpeed, colour: '#ff7a59' },
];

export const DIFFICULTIES = [
  { id: 'club', label: 'CLUB', aiAngleError: 0.011, aiSpeedError: 0.028, blurb: 'A friendly club night' },
  { id: 'league', label: 'LEAGUE', aiAngleError: 0.006, aiSpeedError: 0.016, blurb: 'Wren plays the percentages' },
  { id: 'champ', label: 'CHAMPIONSHIP', aiAngleError: 0.0028, aiSpeedError: 0.008, blurb: 'Last stone, no mercy' },
];

export function weightLabel(speed) {
  for (const zone of WEIGHT_ZONES) if (speed <= zone.upTo) return zone.label;
  return 'PEEL';
}

// Speed that lets a stone glide `distance` px and stop there, unswept.
export function speedForDistance(distance) {
  return Math.sqrt(2 * ICE.friction * Math.max(distance, 0));
}
