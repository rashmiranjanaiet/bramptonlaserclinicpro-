import { MirroredRepeatWrapping, SRGBColorSpace } from 'three';

// Only the main hallway uses these finishes. The entrance and the passages
// behind the room doors keep their own textures and coordinate systems.
const root = '/textures/corridor/spa/';
export const SPA = {
    floor: root + 'stone.webp',
    ceiling: root + 'cove.webp',
    lamp: root + 'ceiling-light.svg',
    wall: root + 'passage.webp',
    trim: root + 'skirting.svg',
    door: root + 'suite.webp',
    frame: root + 'frame.svg',
    lever: root + 'lever.svg',
    loop: root + 'loop.svg',
};

export function configureWall(texture) {
    texture.wrapS = MirroredRepeatWrapping;
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
}

// Place sconces either side of each opening. Adjacent pieces share the
// same origin, including the three separate meshes at the end of a segment.
export function mapSpaWall(geometry, repeatWidth, height, x = 0, y = 0, phase = 0) {
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
        uv.setXY(i, phase + (position.getX(i) + x) / repeatWidth,
            0.5 + (position.getY(i) + y) / height);
    }
    uv.needsUpdate = true;
    return geometry;
}

// Sample only the uninterrupted oak grain from the 1402 × 1122 suite.
// The handle stays on its own animated pivot, independent of the leaf.
export function mapVeneer(geometry) {
    const { uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (526 + uv.getX(i) * 237) / 1402, uv.getY(i) * (819 / 1122));
    }
    uv.needsUpdate = true;
}
