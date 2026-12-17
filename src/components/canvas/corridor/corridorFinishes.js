import { BufferAttribute, MirroredRepeatWrapping, SRGBColorSpace } from 'three';

export const FINISHES = {
    floor: '/textures/corridor/finishes/parquet.webp',
    ceiling: '/textures/corridor/finishes/plaster.webp',
};

const TILE_WIDTH = 7;
const TILE_LENGTH = 10;

// Share the original fixture positions with the light painted onto each surface.
export function lampPositions(start, length, clip) {
    const positions = [];
    for (let z = start - 5; z > start - length + 10; z -= 15) {
        if (z <= clip) positions.push(z);
    }
    return positions;
}

export function configureFinish(texture) {
    if (texture.wrapT === MirroredRepeatWrapping && texture.colorSpace === SRGBColorSpace) return;
    texture.wrapT = MirroredRepeatWrapping;
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
}

// Use the same scale in the hall and the short passages behind the doors.
// The ceiling plane faces down, so its local Y runs in the opposite direction.
export function mapFinish(geometry, centerZ = 0, ceiling = false) {
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
        const z = centerZ + position.getY(i) * (ceiling ? 1 : -1);
        uv.setXY(i, 0.5 + position.getX(i) / TILE_WIDTH, -z / TILE_LENGTH);
    }
    uv.needsUpdate = true;
    return geometry;
}

// Bake soft lighting into the vertices once. No per-frame lights or shadow maps.
export function lightSurface(geometry, centerZ, lamps, ceiling) {
    mapFinish(geometry, centerZ, ceiling);
    const { position, uv } = geometry.attributes;
    const colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
        const x = Math.abs(position.getX(i));
        const z = -uv.getY(i) * TILE_LENGTH;
        const edge = 1 - 0.31 * Math.exp(-4 * (TILE_WIDTH / 2 - x));
        const dx = ceiling ? Math.max(0, x - 0.95) : x;
        let glow = 0;
        for (const lamp of lamps) {
            const dz = Math.abs(lamp - z);
            if (dz >= 5) continue;
            glow += ceiling
                ? Math.exp(-2.3 * (dx * dx + dz * dz))
                : Math.exp(-0.22 * x * x - 0.25 * dz * dz);
        }
        const base = ceiling ? 0.91 : 0.78;
        colors[i * 3] = edge * (base + glow * 0.50);
        colors[i * 3 + 1] = edge * (base + glow * 0.36);
        colors[i * 3 + 2] = edge * (base + 0.09 + glow * 0.15);
    }
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
}

// Only the underside shows glass. Wrap the fixture sides in the brass rim.
export function mapLamp(geometry) {
    const { normal, uv } = geometry.attributes;
    for (let i = 0; i < normal.count; i++) {
        if (normal.getY(i) >= 0) uv.setY(i, 0.005 + uv.getY(i) * 0.047);
    }
    uv.needsUpdate = true;
}
