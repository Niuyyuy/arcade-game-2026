// Starlight Salvage — tuning values for the whole game.
// One place holds every number that shapes difficulty, so a wave
// can be rebalanced here without touching the world or the drawing.

export const STAGE = { width: 960, height: 600, floor: 540 };

export const SHIP = {
  width: 76, height: 26, speed: 460, startLives: 3, maxLives: 5,
};

export const FALL = {
  shardPoints: 10, corePoints: 50, shardChance: 0.62, coreChance: 0.08,
  mineChance: 0.26, repairChance: 0.04, baseSpeed: 120, speedPerWave: 26,
  baseSpawnGap: 0.85, minSpawnGap: 0.30, gapPerWave: 0.06,
  waveLengthSeconds: 22, comboCap: 5,
};

export const COLOURS = {
  skyTop: '#070722', skyBottom: '#12083a', shard: '#37f2ff', core: '#ffd23e',
  mine: '#ff4d6d', repair: '#7dff8a', ship: '#ffb03a', shipTrim: '#2de2ff',
  text: '#f4f7ff', dim: '#8f9bb3',
};
