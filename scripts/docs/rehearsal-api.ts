import { WORLD_NOW } from '../../backend/test/fakes/world/places.js';

process.env.NODE_ENV = 'test';
process.env.CLOCK_FIXED_ISO = WORLD_NOW;

await import('../../backend/src/index.js');
