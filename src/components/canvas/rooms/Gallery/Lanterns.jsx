import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cableHeight, centre, spacing, lanternScale, focusX, focusScale, lanternWindow } from './cable';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

const brass = '#614029';
const surface = { fog: false, toneMapped: false };
const uvVertex =
    'varying vec2 p; void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const halo = `
    varying vec2 p;
    uniform float intensity;
    void main(){
        float r=length(p)*2.;
        float scatter=pow(max(0.,1.-r),3.);
        gl_FragColor=vec4(mix(vec3(1.,.49,.08), vec3(1.,.96,.8),exp(-18.*r)),scatter*intensity);
    }
`;
const twilight = `
    varying vec2 p;
    uniform float amount;
    uniform float aspect;
    uniform vec2 flame;
    void main(){
        float r=length((p-flame)*vec2(aspect,1.));
        float warmth=exp(-10.*r);
        float dark=.48*amount*(1.-smoothstep(.0,.35,warmth));
        gl_FragColor=vec4(mix(vec3(.095,.06,.09),vec3(1.,.56,.14),min(1.,warmth*3.)),dark+amount*warmth*.32);
    }
`;

function Cable({ aspect }) {
    const curve = useMemo(
        () =>
            new THREE.CatmullRomCurve3(
                Array.from({ length: 17 }, (_, i) => {
                    const u = (i - 8) / 10;
                    return new THREE.Vector3(u * aspect, cableHeight(u), 0);
                }),
            ),
        [aspect],
    );
    return (
        <mesh>
            <tubeGeometry args={[curve, 80, 0.00105, 6, false]} />
            <meshBasicMaterial {...surface} color="#513d31" />
        </mesh>
    );
}

function Band({ y, r, h, color = brass }) {
    return (
        <mesh position={[0, y, 0]}>
            <cylinderGeometry args={[r, r, h, 32]} />
            <meshBasicMaterial {...surface} color={color} />
        </mesh>
    );
}

function Fire({ phase, selected, hover, still }) {
    const flame = useRef(),
        glow = useRef();
    const uniforms = useMemo(() => ({ intensity: { value: 1 } }), []);
    useFrame(({ clock }, delta) => {
        const t = clock.elapsedTime + phase;
        const flicker = still
            ? 0
            : 0.07 * Math.sin(t * 9) + 0.065 * Math.sin(t * 16.3) + 0.035 * Math.sin(t * 23.1);
        flame.current.scale.y = 1 + flicker;
        flame.current.rotation.z = still ? 0 : 0.14 * Math.sin(t * 7) + flicker;
        const brightness = selected ? 1.38 : hover ? 1.55 : 0.96;
        glow.current.scale.setScalar(THREE.MathUtils.damp(glow.current.scale.x, brightness, 6, delta));
        glow.current.material.uniforms.intensity.value = (selected ? 0.16 : 0.29) * brightness + 0.32 * flicker;
    });
    return (
        <>
            <group ref={flame}>
                <mesh position={[0, 0.059, 0]} scale={[0.052, 0.108, 0.045]}>
                    <sphereGeometry args={[1, 14, 10]} />
                    <meshBasicMaterial {...surface} color="#ffc054" />
                </mesh>
                <mesh position={[0, 0.091, 0.019]} scale={[0.031, 0.09, 0.031]}>
                    <sphereGeometry args={[1, 12, 10]} />
                    <meshBasicMaterial {...surface} color="#fffde5" />
                </mesh>
                <mesh position={[0, 0.165, 0]}>
                    <coneGeometry args={[0.03, 0.135, 12]} />
                    <meshBasicMaterial {...surface} color="#fffbd8" />
                </mesh>
            </group>
            <mesh ref={glow} position={[0, 0.07, 0.27]} renderOrder={4}>
                <planeGeometry args={[2.35, 2.35]} />
                <shaderMaterial
                    transparent
                    depthWrite={false}
                    uniforms={uniforms}
                    vertexShader={uvVertex}
                    fragmentShader={halo}
                    blending={THREE.AdditiveBlending}
                />
            </mesh>
        </>
    );
}

function Lantern({ entry, aspect, onChoose, enabled, selected, still, scroll, focus }) {
    const { index, service, position, visible } = entry;
    const [hover, setHover] = useState(false);
    const hanger = useRef(),
        body = useRef();
    const label = useRef();
    const size = lanternScale(aspect);
    useFrame(({ clock }) => {
        const offset = position - scroll.cursor.current - centre;
        const fade = 1 - THREE.MathUtils.smoothstep(Math.abs(offset), centre, centre + 1);
        const chosen = focus.current.index === index;
        const progress = focus.current.amount;
        const u = THREE.MathUtils.lerp(offset * spacing(aspect), focusX(aspect), chosen ? progress : 0);
        hanger.current.position.set(u * aspect, cableHeight(u), 0);
        const t = clock.elapsedTime + index * 1.93;
        body.current.rotation.z = still ? 0 : 0.034 * Math.sin(t * 1.85) + 0.015 * Math.sin(0.8 * t);
        const normal = size * (hover && enabled ? 1.12 : 1);
        const scale = THREE.MathUtils.lerp(normal, chosen ? focusScale(aspect) : 0, progress);
        body.current.scale.setScalar(scale * fade);
        hanger.current.visible = fade * scale > 0.0001;
        if (label.current) label.current.style.opacity = fade;
        if (chosen) {
            focus.current.flame.set(u, cableHeight(u) - scale * 0.58);
        }
    });
    return (
        <group ref={hanger}>
            <group ref={body} scale={size}>
                <mesh position={[0, -0.096, 0]}>
                    <torusGeometry args={[0.093, 0.012, 8, 32]} />
                    <meshBasicMaterial {...surface} color={brass} />
                </mesh>
                <Band y={-0.215} r={0.054} h={0.088} />
                <Band y={-0.26} r={0.114} h={0.04} color="#ae7844" />
                <mesh position={[0, -0.308, 0]}>
                    <cylinderGeometry args={[0.11, 0.233, 0.067, 32]} />
                    <meshBasicMaterial {...surface} color="#81512b" />
                </mesh>
                <Band y={-0.343} r={0.235} h={0.034} />
                <Band y={-0.365} r={0.224} h={0.01} color="#e9b97c" />
                <Band y={-0.964} r={0.231} h={0.048} />
                <Band y={-0.93} r={0.224} h={0.018} color="#d6a572" />
                <Band y={-0.999} r={0.183} h={0.024} color="#462e1f" />
                <mesh position={[0, -0.644, 0]} renderOrder={2}>
                    <cylinderGeometry args={[0.215, 0.215, 0.565, 36, 1, true]} />
                    <shaderMaterial
                        transparent
                        depthWrite={false}
                        vertexShader="varying vec3 n; void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
                        fragmentShader={`varying vec3 n;void main(){
                        float gloss=pow(abs(n.x),8.)+.55*pow(max(0.,1.-abs(n.x+.62)),23.);
                        gl_FragColor=vec4(1.,.96,.87,.11+.85*gloss);
                    }`}
                    />
                </mesh>
                {[-1, 1].map((s) => (
                    <mesh key={s} position={[s * 0.214, -0.65, 0]}>
                        <cylinderGeometry args={[0.009, 0.009, 0.59, 6]} />
                        <meshBasicMaterial {...surface} color="#97643c" />
                    </mesh>
                ))}
                <Band y={-0.806} r={0.109} h={0.25} color="#ffe3b1" />
                <Band y={-0.683} r={0.11} h={0.028} color="#fff6e5" />
                <Band y={-0.65} r={0.009} h={0.044} />
                <group position={[0, -0.649, 0]}>
                    <Fire phase={index * 7} selected={selected} hover={hover} still={still} />
                    {visible && enabled && (
                        <Html center zIndexRange={[3, 2]}>
                            <button
                                ref={label}
                                className="roof-light"
                                aria-label={service.name}
                                aria-haspopup="dialog"
                                onPointerEnter={() => setHover(true)}
                                onPointerLeave={() => setHover(false)}
                                onClick={(event) => {
                                    setHover(false);
                                    if (scroll.canClick(event)) onChoose(index);
                                }}
                            >
                                <i className="roof-cloud" aria-hidden="true" style={{
                                    '--col': index % 3,
                                    '--row': Math.floor(index / 3),
                                }} />
                                <span>{service.name}</span>
                            </button>
                        </Html>
                    )}
                </group>
            </group>
        </group>
    );
}

export function Lanterns({ unit, aspect, services, selected, enabled, onChoose, still, scroll }) {
    const depth = 2.78;
    const focus = useRef({ index: null, amount: 0, flame: new THREE.Vector2() });
    useFrame((_, dt) => {
        const target = selected === null ? 0 : 1;
        if (selected !== null) focus.current.index = selected;
        const amount = still ? target : THREE.MathUtils.damp(focus.current.amount, target, 7, dt);
        focus.current.amount = Math.abs(target - amount) < 0.002 ? target : amount;
    }, -1);

    return (
        <group position={[0, 0, -depth]} scale={unit * depth}>
            <Cable aspect={aspect} />
            {lanternWindow(services, scroll.first).map((entry) => (
                <Lantern
                    key={entry.service.slug}
                    entry={entry}
                    aspect={aspect}
                    selected={selected === entry.index}
                    enabled={enabled}
                    onChoose={onChoose}
                    still={still}
                    scroll={scroll}
                    focus={focus}
                />
            ))}
            {enabled &&
                [-1, 1].map((direction) => (
                    <Html
                        key={direction}
                        center
                        zIndexRange={[3, 2]}
                        position={
                            aspect < 0.9
                                ? [direction * aspect * 0.17, -0.032, 0]
                                : [direction * aspect * 0.433, 0.15, 0]
                        }
                    >
                        <button
                            className="roof-step"
                            aria-label={direction < 0 ? 'Previous treatment' : 'Next treatment'}
                            onClick={(event) => {
                                if (scroll.canClick(event)) scroll.move(direction);
                            }}
                        >
                            <svg
                                viewBox="0 0 24 24"
                                width="21"
                                height="21"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.6"
                                aria-hidden="true"
                            >
                                <path
                                    d="M3 12h18m-7-7 7 7-7 7"
                                    transform={direction < 0 ? 'rotate(180 12 12)' : undefined}
                                />
                            </svg>
                        </button>
                    </Html>
                ))}
            <CandleShade aspect={aspect} focus={focus} />
        </group>
    );
}

function CandleShade({ aspect, focus }) {
    const uniforms = useMemo(
        () => ({
            amount: { value: 0 },
            aspect: { value: aspect },
            flame: { value: new THREE.Vector2() },
        }),
        [aspect],
    );
    const shade = useRef();
    useFrame(() => {
        const { amount, flame } = focus.current;
        shade.current.visible = amount > 0;
        const values = shade.current.material.uniforms;
        values.amount.value = amount;
        values.flame.value.copy(flame).divideScalar(1.1);
    });
    return (
        <mesh ref={shade} position={[0, 0, -0.04]} renderOrder={1}>
            <planeGeometry args={[aspect * 1.1, 1.1]} />
            <shaderMaterial
                transparent
                depthWrite={false}
                uniforms={uniforms}
                vertexShader={uvVertex}
                fragmentShader={twilight}
            />
        </mesh>
    );
}

// Woven floor lights by the water bowl.
export function Basket({ position, scale, still }) {
    const ribs = useMemo(() => {
        const rod = new THREE.CatmullRomCurve3(
            [
                [0.18, 0],
                [0.25, 0.25],
                [0.24, 0.45],
                [0.16, 0.65],
            ].map(([x, y]) => new THREE.Vector3(x, y, 0)),
        );
        const section = new THREE.TubeGeometry(rod, 14, 0.012, 5);
        return mergeGeometries(
            Array.from({ length: 24 }, (_, i) => section.clone().rotateY((i * Math.PI) / 12)),
        );
    }, []);
    return (
        <group position={position} scale={scale}>
            <mesh geometry={ribs} renderOrder={1}>
                <shaderMaterial
                    transparent
                    vertexShader="varying vec3 n;void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
                    fragmentShader="varying vec3 n;void main(){gl_FragColor=vec4(vec3(.62,.35,.15)*(.8-.53*n.x+.13*n.y),1.);}"
                />
            </mesh>
            <Band y={0.019} r={0.202} h={0.038} />
            <Band y={0.136} r={0.105} h={0.237} color="#ffdb94" />
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.65, 0]}>
                <torusGeometry args={[0.16, 0.018, 6, 32]} />
                <meshBasicMaterial {...surface} color={brass} />
            </mesh>
            <group position={[0, 0.25, 0]} scale={0.7}>
                <Fire phase={scale} still={still} />
            </group>
        </group>
    );
}
