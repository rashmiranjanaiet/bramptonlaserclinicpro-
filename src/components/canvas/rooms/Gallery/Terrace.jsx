import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const base = '/textures/gallery/rooftop/';
const surfaces = ['/textures/corridor/spa/stone.webp', base + 'wood.webp'];
const sky = [base + 'skyline.webp', base + 'cloud.webp', '/textures/gallery/bird_gray.webp'];
const garden = [base + 'olive.webp', base + 'chaise.webp', base + 'fountain.webp'];
[surfaces, sky, garden].forEach(group => useTexture.preload(group));

const ground = -1.95;
const railZ = -4.52;
const pitch = 0.235;
const surface = { fog: false, toneMapped: false };

// A single static mesh for all the turned stonework. Bake directional light,
// warm bounce, and occlusion under the ledges into the vertex colours.
function buildBalcony() {
    const parts = [];
    const add = (geo, tint, shade = 1) => {
        const { position, normal, uv } = geo.attributes;
        const colors = [];
        const stone = new THREE.Color(tint);
        for (let i = 0; i < position.count; i++) {
            const x = position.getX(i),
                y = position.getY(i),
                z = position.getZ(i);
            const sun = Math.max(0, -0.86 * normal.getX(i) + 0.5 * normal.getY(i) - 0.23 * normal.getZ(i));
            const rim = Math.pow(1 - Math.abs(normal.getZ(i)), 4);
            const occlusion =
                0.97 - 0.27 * Math.exp(-Math.abs(y - 1.18) * 20) - 0.26 * Math.exp(-Math.abs(y - 0.24) * 24);
            const l = (0.65 + sun * 1.32 + 0.23 * rim + 0.32 * normal.getY(i)) * shade * occlusion;
            colors.push(stone.r * l, stone.g * l, stone.b * l);
            uv.setXY(i, (x + z * 0.48) * 1.8, (y + z * 0.72) * 1.8);
        }
        geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        parts.push(geo);
    };
    const ledge = (y, h, w, color, shade) =>
        add(new THREE.BoxGeometry(20, h, w).translate(0, y, 0), color, shade);
    ledge(0.09, 0.18, 0.25, '#b88366', 0.92);
    ledge(0.19, 0.02, 0.26, '#89573e');
    ledge(0.215, 0.035, 0.29, '#d6a07c');
    ledge(1.19, 0.045, 0.23, '#a66b4b');
    ledge(1.25, 0.085, 0.275, '#c48c6a');
    ledge(1.3, 0.018, 0.285, '#995539');
    ledge(1.33, 0.045, 0.32, '#e7b691', 1.14);
    const profile = [
        [0.087, 0.23],
        [0.087, 0.31],
        [0.068, 0.32],
        [0.066, 0.333],
        [0.083, 0.34],
        [0.08, 0.366],
        [0.045, 0.45],
        [0.043, 0.485],
        [0.063, 0.49],
        [0.063, 0.504],
        [0.052, 0.512],
        [0.082, 0.546],
        [0.088, 0.61],
        [0.08, 0.68],
        [0.048, 0.86],
        [0.041, 0.98],
        [0.055, 1],
        [0.054, 1.017],
        [0.04, 1.023],
        [0.046, 1.08],
        [0.063, 1.093],
        [0.079, 1.1],
        [0.082, 1.135],
        [0.088, 1.14],
        [0.088, 1.175],
    ].map((p) => new THREE.Vector2(...p));
    const spindle = new THREE.LatheGeometry(profile, 20);
    for (let i = -42; i <= 42; i++) {
        const x = i * pitch;
        add(spindle.clone().translate(x, 0, 0), '#d49d7d', 1 + 0.07 * Math.sin(i * 93));
        add(new THREE.BoxGeometry(0.185, 0.072, 0.185).translate(x, 0.264, 0), '#c08a6b');
        if (i % 6 === 0) add(new THREE.BoxGeometry(0.29, 0.186, 0.29).translate(x, 0.093, 0), '#c99476');
    }
    return mergeGeometries(parts);
}

function Balcony() {
    const geometry = useMemo(() => buildBalcony(), []);
    const [marble, wood] = useTexture(surfaces);
    const stone = useMemo(() => {
        const t = marble.clone();
        t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
        t.needsUpdate = true;
        return t;
    }, [marble]);
    const parquet = useMemo(() => {
        const t = wood.clone();
        t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
        t.repeat.set(6, 2);
        t.anisotropy = 8;
        t.needsUpdate = true;
        return t;
    }, [wood]);
    return (
        <>
            <mesh position={[0, ground, railZ]} geometry={geometry}>
                <meshBasicMaterial {...surface} vertexColors map={stone} />
            </mesh>
            <mesh position={[0, ground, -1.4]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[20, 6.66]} />
                <meshBasicMaterial {...surface} map={parquet} onBeforeCompile={floorShadows} />
            </mesh>
        </>
    );
}

function floorShadows(shader) {
    shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #include <map_fragment>
        float d = (.5 - vMapUv.y / 2.0)*6.66 + 3.12;
        float x = (vMapUv.x / 6.0 - .5)*20.0 - .71*d;
        float stripe = abs(fract(x / ${pitch} + .5)-.5);
        float shadow = (1.-smoothstep(.11,.32,stripe))*(1.-smoothstep(.75,1.27,d));
        shadow = max(shadow,1.-smoothstep(.16,.34,d));
        diffuseColor.rgb *= mix(vec3(1.42,1.12,.9),vec3(.43,.41,.51),shadow);
        diffuseColor.rgb *= .66+.34*smoothstep(.12,.43,d);
    `,
    );
}

// Compress the nearest rooftops behind the balusters while leaving a broad open sky.
function cityUV(shader) {
    shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        vec2 skyUV = vMapUv;
        skyUV.y = mix(skyUV.y*.41, .227+(skyUV.y-.36)*1.55, smoothstep(.24,.37,skyUV.y));
        skyUV.y = mix(skyUV.y, .528+(skyUV.y-.528)*.67, smoothstep(.51,.75,skyUV.y));
        diffuseColor *= texture2D(map, skyUV);
    `,
    );
}

function Sky({ aspect, unit, still }) {
    const [city, cloud, bird] = useTexture(sky);
    const clouds = useRef(),
        flyer = useRef();
    const clock = useRef(0);
    useFrame((_, dt) => {
        if (still) return;
        const t = (clock.current += Math.min(dt, 0.08));
        clouds.current.children.forEach((layer, i) => {
            layer.position.x = ((t * (0.021 + 0.012 * (i % 3)) + i * 1.37 + 0.8) % 6) - 3;
        });
        const phase = (t / 18 + 0.13) % 1;
        const wave = t * 1.95;
        flyer.current.position.x = (phase - 0.5) * (aspect + 0.28);
        flyer.current.position.y = 0.338 + 0.027 * Math.sin(wave) + 0.046 * Math.sin(0.43 * t);
        flyer.current.rotation.z = 0.15 * Math.cos(wave) + 0.05 * Math.cos(0.43 * t);
    });
    const h = unit * 14;
    return (
        <>
            <mesh position={[0, 0, -14]}>
                <planeGeometry args={[Math.max(2.8, aspect * 1.16) * h, 1.06 * h]} />
                <meshBasicMaterial {...surface} map={city} onBeforeCompile={cityUV} />
            </mesh>
            <group position={[0, 0, -11]} scale={unit * 11} ref={clouds}>
                {[0.37, 0.24, 0.43, 0.16, 0.3, 0.46].map((y, i) => (
                    <mesh
                        key={y}
                        position={[i * 0.49 - 1.2, y, 0]}
                        scale={[i % 2 ? -1 : 1, 1, 1]}
                        renderOrder={-8}
                    >
                        <planeGeometry args={[1.14 + 0.36 * (i % 3), 0.22 + 0.084 * (i % 2)]} />
                        <meshBasicMaterial
                            {...surface}
                            transparent
                            depthWrite={false}
                            opacity={0.44 + 0.1 * (i % 3)}
                            map={cloud}
                        />
                    </mesh>
                ))}
            </group>
            <group position={[0, 0, -8]} scale={unit * 8}>
                <mesh ref={flyer} position={[-0.22, 0.355, 0]} renderOrder={-7}>
                    <planeGeometry args={[0.064, 0.064]} />
                    <meshBasicMaterial {...surface} map={bird} transparent depthWrite={false} />
                </mesh>
            </group>
        </>
    );
}

function Prop({ map, x, depth, height, width, order, children }) {
    return (
        <group position={[x, ground, -depth]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0.03]} renderOrder={-6}>
                <planeGeometry args={[width * 1.2, 0.82]} />
                <shaderMaterial
                    transparent
                    depthWrite={false}
                    vertexShader="varying vec2 p; void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
                    fragmentShader="varying vec2 p; void main(){gl_FragColor=vec4(.14,.064,.029,.74*(1.-smoothstep(.18,1.,length(p))));}"
                />
            </mesh>
            <mesh position={[0, height / 2, 0]} renderOrder={order}>
                <planeGeometry args={[width, height]} />
                <meshBasicMaterial {...surface} transparent depthWrite={false} map={map} />
            </mesh>
            {children}
        </group>
    );
}

function Ripples({ width, height, still }) {
    const rings = useRef();
    useFrame(({ clock }) => {
        if (still) return;
        rings.current.children.forEach((ring, i) => {
            const age = (clock.elapsedTime * 0.55 + i / 3) % 1;
            ring.scale.setScalar(0.08 + 0.87 * age);
            ring.material.opacity = 0.7 * Math.sin(Math.PI * age);
        });
    });
    return (
        <group ref={rings} position={[0, height * 0.71, 0.006]} scale={[width * 0.41, height * 0.115, 1]}>
            {[0, 1, 2].map((i) => (
                <mesh key={i} renderOrder={-1}>
                    <ringGeometry args={[0.975, 1, 64]} />
                    <meshBasicMaterial
                        {...surface}
                        transparent
                        depthWrite={false}
                        color="#fff6d5"
                        opacity={0}
                    />
                </mesh>
            ))}
        </group>
    );
}

export default function Terrace({ aspect, unit, still }) {
    const [olive, chaise, bowl] = useTexture(garden);
    const size = Math.min(1, Math.max(0.44, aspect / 1.52));
    const w = 0.298 * size * unit * 3.48;
    const h = (w * bowl.image.height) / bowl.image.width;
    const foliage = useRef();
    useFrame(({ clock }) => {
        if (!still) foliage.current.rotation.z = 0.013 * Math.sin(clock.elapsedTime * 1.1);
    });
    return (
        <>
            <Sky aspect={aspect} unit={unit} still={still} />
            <Balcony />
            <Prop
                map={olive}
                x={unit * 4.06 * aspect * 0.49}
                depth={4.06}
                width={2.22 * size}
                height={3.58 * size}
                order={-5}
            />
            <Prop
                map={chaise}
                x={-unit * 3.38 * aspect * 0.432}
                depth={3.38}
                width={2.52 * size}
                height={1.48 * size}
                order={-3}
            />
            <Prop map={bowl} x={unit * 3.48 * aspect * 0.397} depth={3.48} width={w} height={h} order={-2}>
                <Ripples width={w} height={h} still={still} />
            </Prop>
            <mesh ref={foliage} position={[-unit * 2.96 * aspect * 0.81, -0.97, -2.96]} renderOrder={0}>
                <planeGeometry args={[unit * 2.96 * aspect * 0.79, unit * 2.96 * aspect * 1.075]} />
                <meshBasicMaterial {...surface} map={olive} transparent depthWrite={false} color="#977b5d" />
            </mesh>
        </>
    );
}
