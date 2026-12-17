import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Coloured facets keep the cliffs and tree line lit by the sunset even when
// the corridor lights have disappeared. Each island is one merged mesh.
function buildPeak(seed) {
    const parts = [];
    let state = seed;
    const random = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
    function add(shape, x, y, z, rx, h, rz, color) {
        const g = shape.index ? shape.toNonIndexed() : shape.clone();
        g.scale(rx, h, rz);
        g.translate(x, y, z);
        const vertices = g.attributes.position;
        const colors = [];
        const normal = new THREE.Vector3(),
            base = new THREE.Color(color);
        for (let i = 0; i < vertices.count; i += 3) {
            normal.fromBufferAttribute(g.attributes.normal, i);
            const sun = Math.max(0, -normal.x * 0.8 + normal.y * 0.55 + normal.z * 0.15);
            const brightness = 0.45 + random() * 0.24;
            const shade = base.clone().multiplyScalar(brightness + sun * 0.87);
            shade.r += sun * 0.18;
            shade.b += 0.045;
            for (let n = 0; n < 3; n++) colors.push(shade.r, shade.g, shade.b);
        }
        g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        g.deleteAttribute('uv');
        parts.push(g);
    }
    const stone = new THREE.DodecahedronGeometry(1, 0);
    const tree = new THREE.ConeGeometry(1, 1, 5);
    add(stone, 0, -0.22, 0, 0.96, 0.48, 0.68, '#443650');
    for (let i = 0; i < 90; i++) {
        const a = i * 2.4,
            r = Math.sqrt(random()),
            x = Math.cos(a) * r,
            z = Math.sin(a) * r * 0.62;
        const h = (1.3 - r) * (0.72 + random() * 0.45);
        add(stone, x, 0.06 - h * 0.48, z, 0.1 + random() * 0.12, h * 0.58, 0.15, '#49354d');
        add(stone, x, 0.06, z, 0.17, 0.06 + random() * 0.05, 0.17, '#32544b');
        if (random() > 0.37) {
            const size = 0.09 + random() * 0.26;
            add(tree, x, 0.12 + size * 0.5, z, size * 0.19, size, size * 0.19, '#163a39');
            add(tree, x, 0.12 + size * 0.75, z, size * 0.14, size * 0.82, size * 0.14, '#245041');
        }
    }
    for (let i = 0; i < 18; i++) {
        const r = 0.02 + random() * 0.07;
        add(stone, random() * 1.7 - 0.85, -0.4 - random() * 0.7, random() * 0.35, r, r * 1.5, r, '#52415b');
    }
    return mergeGeometries(parts);
}

// The journey milestone owns each island's rise, bob and rotation.
export default function FloatingPeak({ side }) {
    const water = useRef();
    const geometry = useMemo(() => buildPeak(side < 0 ? 311 : 728), [side]);
    useFrame(({ clock }) => {
        water.current.uniforms.time.value = clock.elapsedTime;
    });
    return (
        <group scale={2.55} rotation={[0, side * 0.18, 0]}>
            <mesh geometry={geometry}>
                <meshBasicMaterial vertexColors fog={false} toneMapped={false} />
            </mesh>
            <mesh position={[-0.47, -0.54, 0.68]} renderOrder={2}>
                <planeGeometry args={[0.093, 1.31]} />
                <shaderMaterial
                    ref={water}
                    transparent
                    depthWrite={false}
                    uniforms={{ time: { value: 0 } }}
                    vertexShader="varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
                    fragmentShader="varying vec2 p;uniform float time;void main(){float w=abs(p.x-.5+.04*sin(9.*p.y+time));float trace=.65+.28*sin(p.x*71.+sin(p.y*25.+time*6.));gl_FragColor=vec4(.79,.91,1.,(1.-smoothstep(.15,.5,w))*trace*p.y);}"
                />
            </mesh>
        </group>
    );
}
