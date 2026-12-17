import { pricePhoto } from '../../../../config/media';
import { useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

// The source photograph is a texture atlas. All coordinates below refer to
// the supplied 1774 by 887 image. The three layers travel at different speeds.
const vertex = `
varying vec2 vUv;
void main(){
    vUv=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragment = `
varying vec2 vUv;
uniform sampler2D atlas;
uniform float layer;
void main(){
    // Overscan for the banking camera. Extend only the outer sky and mist.
    vec2 p=(vec2(vUv.x,1.-vUv.y)-.5)*1.8+.5;
    p=1.-abs(1.-abs(p));
    if (layer<.5 && p.y>.50) discard;
    if (layer>.5 && p.y<.43) discard;
    if (layer>1.5 && p.y<.60) discard;
    vec2 q=p;
    float opacity=1.;
    float cover=0.;
    if(layer>.5 && layer<1.5){
        opacity=smoothstep(.445,.474,p.y);
        // Sample the empty valley below the wing along its former flight path.
        float x=abs(p.x-.5);
        float top=.596+.55*x;
        cover=(1.-smoothstep(.232,.263,x))*smoothstep(top-.054,top-.009,p.y)
            *(1.-smoothstep(.751,.804,p.y));
        q.y=.788+.32*(p.y-.69);
        q.x=.5+(p.x-.5)*.55;
    }else if(layer>1.5){
        float side=smoothstep(.07,.47,abs(p.x-.5));
        opacity=smoothstep(.895-.28*side,.95-.18*side,p.y);
        opacity*=smoothstep(.744,.806,p.y)+side*smoothstep(.23,.32,abs(p.x-.5));
        opacity=min(1.,opacity);
    }
    vec3 color=texture2D(atlas,vec2(p.x,1.-p.y)).rgb;
    if(cover>0.) color=mix(color,texture2D(atlas,vec2(q.x,1.-q.y)).rgb,cover);
    gl_FragColor=vec4(color,opacity);
    #include <colorspace_fragment>
}`;

// A folded delta wing with a raised spine. Project each vertex back onto
// the matching pixel so the Brampton lettering stays on the two wing faces.
function wingGeometry() {
    const geometry = new THREE.BufferGeometry();
    const positions = [],
        uv = [],
        indices = [];
    const points = [
        [887, 530, -0.23],
        [492, 640, 0.015],
        [671, 632, 0.008],
        [836, 625, 0],
        [887, 615, 0.022],
        [936, 625, 0],
        [1096, 632, 0.008],
        [1280, 640, 0.015],
        [866, 640, 0.03],
        [908, 640, 0.03],
        [887, 636, 0.05],
    ];
    for (const [x, y, z] of points) {
        positions.push((x - 887) / 788, (586 - y) / 788, z);
        uv.push(x / 1774, 1 - y / 887);
    }
    for (let i = 1; i < 7; i++) indices.push(0, i, i + 1);
    indices.push(3, 4, 8, 4, 10, 8, 4, 5, 10, 5, 9, 10, 8, 10, 9, 1, 8, 3, 5, 9, 7);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    return geometry;
}

const lightFragment = `
varying vec2 vUv;
uniform vec3 tint;
uniform float flatWidth;
void main(){
    vec2 p=abs(vUv-.5)*2.;
    float d=length(vec2(max(p.x-flatWidth,0.)*1.8,p.y));
    gl_FragColor=vec4(tint,(.42*exp(-5.*d*d)+.5*exp(-80.*d*d))*(1.-smoothstep(.55,1.,p.x)));
}`;
function Glow({ x, y, width, height, angle = 0, color = '#ff175e', flatWidth = 0.44 }) {
    const uniforms = useMemo(
        () => ({ tint: { value: new THREE.Color(color) }, flatWidth: { value: flatWidth } }),
        [color, flatWidth],
    );
    return (
        <mesh position={[x, y, 0.06]} rotation={[0, 0, angle]} renderOrder={5}>
            <planeGeometry args={[width, height]} />
            <shaderMaterial
                vertexShader={vertex}
                fragmentShader={lightFragment}
                uniforms={uniforms}
                transparent
                blending={THREE.AdditiveBlending}
                depthWrite={false}
            />
        </mesh>
    );
}

function initializeSky(map) {
    if (map.colorSpace === THREE.SRGBColorSpace) return;
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
}

export function NeonGlider() {
    const map = useTexture(pricePhoto('sunset.webp'), initializeSky);
    const geometry = useMemo(() => wingGeometry(), []);
    const width = useThree(({ size }) => Math.min(4.35, 4.35 * size.width / size.height));
    return (
        <group scale={width}>
            <mesh geometry={geometry}>
                <meshBasicMaterial map={map} fog={false} toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
            <Glow x={-0.377} y={-0.063} width={0.36} height={0.085} angle={0.046} />
            <Glow x={0.377} y={-0.063} width={0.36} height={0.085} angle={-0.046} />
            <Glow x={0} y={-0.065} width={0.12} height={0.105} />
        </group>
    );
}

// The sunset stays behind the original moving world. Leave enough overscan for
// the real camera to bank without exposing the edge of the photograph.
export default function FlightSky() {
    const map = useTexture(pricePhoto('sunset.webp'), initializeSky);
    const aspect = useThree(({ size }) => size.width / size.height);
    const height = 2 * Math.tan(Math.PI / 6);
    return (
        <group position={[0, 1.249, 6.07]} scale={[height / 1.05, height, 1]}>
            {[74, 66, 58].map((depth, layer) => (
                <mesh key={layer} position={[0, 0, -depth]} renderOrder={layer - 10}>
                    <planeGeometry args={[depth * 1.8 * Math.max(aspect * 1.04, 2.08), depth * 1.8 * 1.04]} />
                    <shaderMaterial
                        uniforms={{ atlas: { value: map }, layer: { value: layer } }}
                        vertexShader={vertex}
                        fragmentShader={fragment}
                        transparent
                        depthWrite={false}
                        toneMapped={false}
                    />
                </mesh>
            ))}
            <group position={[-Math.min(aspect * 0.45, 0.97) * 60, 1.5, -60]} scale={60}>
                <Glow x={0} y={0} width={0.24} height={0.17} color="#ff9952" flatWidth={0} />
            </group>
        </group>
    );
}
