import { SPA } from '../components/canvas/corridor/spaFinishes.js';

// Only textures used by the corridor belong on the initial loading path.
export const CORRIDOR_TEXTURES = [
    // Walls/Floor/Ceiling
    ...Object.values(SPA),
    '/textures/corridor/doors/pien.webp',
];
