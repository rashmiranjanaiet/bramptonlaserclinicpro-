import { mediaUrl } from '../../../../config/media';
import { useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

// Share one illustration. Coordinates are pixels from the top left, so no
// controls, signs or stationary copies of the clouds end up in the sky.
const ART = mediaUrl('/textures/contact/seaside.webp');
useTexture.preload(ART);
const WIDTH = 1269;
const HEIGHT = 1239;
const SKY = [107, 12, 620, 225];
const CLOUDS = [
    [745, 100, 148, 74],    // rose
    [1098, 110, 131, 61],   // lemon
    [176, 373, 134, 49],    // distant violet
    [889, 136, 222, 107],   // lilac
    [214, 242, 264, 125],   // coral
    [225, 421, 104, 48],    // peach
    [480, 248, 113, 57],    // gold
    [890, 391, 119, 56],    // blush
];

function useArtwork() {
    return useTexture(ART, (map) => {
        if (map.colorSpace !== THREE.SRGBColorSpace) {
            map.colorSpace = THREE.SRGBColorSpace;
            map.needsUpdate = true;
        }
    });
}

function patch([x, y, w, h]) {
    const geometry = new THREE.PlaneGeometry(1, 1);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (x + w * uv.getX(i)) / WIDTH, 1 - (y + h * (1 - uv.getY(i))) / HEIGHT);
    }
    return geometry;
}

export function PaperSky({ paint }) {
    const map = useArtwork();
    const geometry = useMemo(() => patch(SKY), []);
    return (
        <mesh geometry={geometry} position={[0, 6, -42]} scale={[192, 78, 1]} renderOrder={-5}>
            <meshBasicMaterial map={map} fog={false} toneMapped={false} transparent
                depthWrite={false} onBeforeCompile={paint} />
        </mesh>
    );
}

// The blue paper has more green than red. Key only that colour so the
// graphite contours, coloured pencil grain and light yellow centres survive.
function keySky(shader) {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        diffuseColor.a *= 1.0 - smoothstep(0.01, 0.12, diffuseColor.g - diffuseColor.r);
    `);
}

export function PastelCloud({ textureIndex, width, opacity }) {
    const map = useArtwork();
    const crop = CLOUDS[textureIndex];
    const geometry = useMemo(() => patch(crop), [crop]);
    return (
        <mesh geometry={geometry} scale={[width, width * crop[3] / crop[2], 1]}>
            <meshBasicMaterial map={map} transparent fog={false} toneMapped={false}
                depthWrite={false} opacity={0.76 + 0.34 * opacity} onBeforeCompile={keySky} />
        </mesh>
    );
}

// Trace the silhouette instead of colour-keying the lighthouse. In the
// drawing it crosses three clouds, the horizon and the surface of the sea.
function lighthouseGeometry() {
    const outline = [
        [63,564],[74,548],[86,546],[91,536],[101,533],[107,525],[116,522],
        [118,508],[121,508],[129,429],[123,415],[129,412],[129,401],[132,400],
        [132,390],[136,389],[136,381],[132,378],[139,372],[147,367],[149,358],
        [152,366],[165,377],[162,381],[162,389],[168,392],[167,398],[173,403],
        [173,413],[175,416],[169,428],[176,508],[179,510],[179,520],[188,520],
        [195,526],[202,530],[206,544],[214,545],[223,562],
    ];
    const shape = new THREE.Shape(outline.map(([x,y]) => new THREE.Vector2(x, -y)));
    const geometry = new THREE.ShapeGeometry(shape);
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
        uv.setXY(i, position.getX(i) / WIDTH, 1 + position.getY(i) / HEIGHT);
    }
    geometry.translate(-143, 461, 0).scale(1 / 160, 1 / 206, 1);
    return geometry;
}

export function Lighthouse({ paint, ...props }) {
    const map = useArtwork();
    const geometry = useMemo(() => lighthouseGeometry(), []);
    return (
        <mesh {...props} geometry={geometry}>
            <meshBasicMaterial map={map} transparent toneMapped={false} fog={false}
                onBeforeCompile={paint} side={THREE.DoubleSide} />
        </mesh>
    );
}
