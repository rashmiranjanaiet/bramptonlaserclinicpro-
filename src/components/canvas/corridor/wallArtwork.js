// Each painting has a slightly different rail height, measured from the top.
// Match the gold line across corners without moving any of the wall meshes.
export const WALL_ART = {
    passage: { url: '/textures/corridor/walls/passage.webp', rail: 0.711 },
};

const RAIL_FROM_TOP = 0.705;
export const PANEL_WIDTH = 7;
export const PANEL_HEIGHT = 3.5;

// Project the full painting across a wall, including walls made from several
// pieces. Offsets are the center of this piece relative to the whole painting.
export function mapWallArtwork(geometry, art, width, height, centerX = 0, centerY = 0) {
    const { position, uv } = geometry.attributes;
    const scaleY = art.rail / RAIL_FROM_TOP;
    for (let i = 0; i < position.count; i++) {
        const u = 0.5 + (position.getX(i) + centerX) / width;
        const fromTop = 0.5 - (position.getY(i) + centerY) / height;
        uv.setXY(i, u, 1 - fromTop * scaleY);
    }
    uv.needsUpdate = true;
    return geometry;
}
