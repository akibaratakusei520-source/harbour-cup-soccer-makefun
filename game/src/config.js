// Harbour Lights vs Mountain Foxes — match configuration.
// All tuning lives here so the rest of the game reads numbers, not magic.
export const CONFIG = {
  // Logical pitch size in world units (the canvas scales to fit the window).
  pitchWidth: 1050,
  pitchHeight: 680,
  goalWidth: 170,
  goalDepth: 34,
  // Match: a single timed half. The clock counts down; 0:00 is full time.
  matchSeconds: 120,
  // How many players a side (goalkeeper + outfield).
  teamSize: 5,
  playerRadius: 15,
  ballRadius: 9,
  // Movement speeds in world units per second.
  walkSpeed: 205,
  sprintSpeed: 315,
  sprintDrain: 34, // stamina points per second while sprinting
  sprintRecover: 22, // stamina points per second while not sprinting
  // Ball physics.
  ballFriction: 0.55, // fraction of velocity kept per second (exponential decay)
  ballStopSpeed: 6,
  passSpeed: 430,
  shotSpeed: 640,
  shotHeight: 26, // visual rise of a shot, in pixels of shadow offset
  // AI tuning.
  aiPressRadius: 260,
  aiShootRange: 330,
  aiPassRange: 380,
  // Teams: original names and kits, invented for this game.
  home: {
    name: 'Harbour Lights',
    short: 'HAR',
    shirt: '#ffd23e',
    shorts: '#123a6b',
    socks: '#ffd23e',
    trim: '#123a6b',
  },
  away: {
    name: 'Mountain Foxes',
    short: 'FOX',
    shirt: '#e4572e',
    shorts: '#1d1d24',
    socks: '#e4572e',
    trim: '#ffffff',
  },
  // Crowd: how many dots of colour sit in each stand.
  crowdRows: 3,
  crowdPerRow: 46,
};

// Starting spots, in pitch coordinates, for a 5-a-side side.
// x is measured from that side's own goal line; flip for the away team.
export const FORMATION = [
  { x: 52, y: 340, role: 'gk' },
  { x: 210, y: 170, role: 'df' },
  { x: 210, y: 510, role: 'df' },
  { x: 380, y: 340, role: 'mf' },
  { x: 520, y: 340, role: 'fw' },
];
