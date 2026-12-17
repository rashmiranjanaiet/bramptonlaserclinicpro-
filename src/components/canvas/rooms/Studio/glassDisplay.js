import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Vector2, Vector3 } from 'three';

// Reuse one continuous bevel across all six material groups. Make the radius
// on the large faces independent of the small depth of a phone or monitor.
export function makeShell([width, height, depth]) {
    const radius = Math.min(width, height) * 0.085;
    const profileDepth = Math.max(depth, radius * 3.1);
    const geometry = new RoundedBoxGeometry(width, height, profileDepth, 4, radius);
    geometry.scale(1, 1, depth / profileDepth);
    return geometry;
}

export function glassUniforms(item, maps, photo, backdrop, lit) {
    const [width, height, depth] = item.size;
    const ratio = photo.image.width / photo.image.height;
    const displayWidth = Math.min(width * 0.933, height * 0.896 * ratio);
    const radius = item.shell.parameters.radius;
    const common = {
        bevelRadius: { value: new Vector3(radius, radius, (radius * depth) / item.shell.parameters.depth) },
        halfSize: { value: new Vector3(width, height, depth).multiplyScalar(0.5) },
        displaySize: { value: new Vector2(displayWidth, displayWidth / ratio) },
        picture: { value: photo },
        environmentMap: { value: backdrop },
        isVideo: { value: !!backdrop.isVideoTexture },
        intensity: { value: lit ? 1.4 : 1 },
        phase: { value: item.index * 2.23 },
    };
    return maps.map((map, i) => ({
        ...common,
        engraving: { value: map },
        screenFace: { value: i === 4 },
        etched: { value: i !== 4 || item.device === 'phone' },
    }));
}

export const glassVertex = /* glsl */ `
    varying vec2 vUv;
    varying vec3 localPoint;
    varying vec3 surface;
    varying vec3 toEye;
    void main() {
        vUv=uv;
        localPoint=position;
        surface=normalMatrix*normal;
        vec4 viewed=modelViewMatrix*vec4(position,1.);
        toEye=-viewed.xyz;
        gl_Position=projectionMatrix*viewed;
    }
`;

export const glassFragment = /* glsl */ `
    varying vec2 vUv;
    varying vec3 localPoint;
    varying vec3 surface;
    varying vec3 toEye;
    uniform vec3 halfSize, bevelRadius;
    uniform vec2 displaySize;
    uniform sampler2D engraving, picture, environmentMap;
    uniform bool isVideo, screenFace, etched;
    uniform float phase, intensity;
    float bell(float x) { return exp(-x*x); }

    // The poster is uploaded as sRGB. The video sampler returns encoded RGB.
    vec3 lightAt(vec2 p) {
        vec4 texel=texture2D(environmentMap,clamp(p,.002,.998));
        return isVideo?texel.rgb:sRGBTransferOETF(texel).rgb;
    }

    void main(){
        vec3 n=normalize(surface);
        vec3 eye=normalize(toEye);
        vec3 ray=reflect(-eye,n);
        float grazing=pow(1.-clamp(dot(n,eye),0.,1.),3.);

        // Project through rose-tinted glass onto the same curved video wall.
        vec2 path=atan(eye.xy/eye.z);
        vec2 wall=.5-vec2(.466,.88)*path;
        vec2 bend=refract(-eye,n,1./1.49).xy+eye.xy;
        vec3 transmitted=lightAt(wall+bend*.13);
        vec3 reflected=lightAt(.5+.45*ray.xy);
        float light=dot(transmitted,vec3(.4,.4,.2));
        vec3 glass=mix(vec3(.308,.20,.29),vec3(.62,.385,.526),light);
        glass+=transmitted*.066+reflected*.099;
        glass+=.055*n.y+vec3(.055,.015,.048)*n.x;
        glass+=vec3(.27,.12,.22)*grazing;

        // Etch the existing hardware drawings into each panel. A small
        // displaced highlight picks up the inner edge of each port and vent.
        if(etched){
            float ink=1.-texture2D(engraving,vUv).r;
            float relief=1.-texture2D(engraving,vUv+vec2(.0018,-.003)).r;
            glass+=vec3(.29,.155,.24)*max(0.,relief-ink);
            glass*=1.-.88*smoothstep(0.,.82,ink);
        }
        // Contain the whole photograph inside the front panel.
        if(screenFace){
            vec2 screenUV=localPoint.xy/displaySize+.5;
            vec2 edge=abs(localPoint.xy)-.5*displaySize+.022;
            float border=length(max(edge,0.))+min(max(edge.x,edge.y),0.)-.022;
            float aa=max(fwidth(border),.0008);
            vec3 photo=sRGBTransferOETF(texture2D(picture,clamp(screenUV,.0,1.))).rgb;
            glass=mix(glass,photo*vec3(1.,.96,.978),1.-smoothstep(-aa,aa,border));
            glass+=vec3(.19,.12,.14)*bell(border/max(.003,aa));
        }

        // Distance to the closest of the twelve shared edges. This stays
        // continuous where a top face joins a side face.
        vec3 d=max(halfSize-abs(localPoint),0.)/bevelRadius;
        float rim=max(min(d.x,d.y),min(max(d.x,d.y),d.z));
        float corner=max(d.x,max(d.y,d.z));
        float glint=dot(localPoint,vec3(5.1,3.2,4.3))+phase+dot(eye,vec3(4.,2.,0.));
        float flare=pow(.5+.5*cos(glint),16.);
        float stripe=dot(ray,normalize(vec3(.72,.52,.45)));
        float strip=bell((stripe-.75)*24.)+.72*bell((stripe+.72)*32.);
        // Measure in radii, so the bright seam follows the 45-degree
        // meeting point of the two bevels even on the deep TV cases.
        float bevel=exp(-max(0.,rim-.3)*2.85);
        float line=bell((rim-.318)/max(.138,.55*fwidth(rim)));
        float hot=flare+strip+.94*bell(corner/.76);
        float internal=bell((rim-.84)/.07);

        glass+=vec3(.11,.08,.15)*strip;
        glass+=intensity*vec3(1.,.08,.36)*bevel*(.66+.8*hot);
        glass+=intensity*vec3(1.,.60,.84)*line*(.71+hot);
        glass+=vec3(1.,.86,.93)*hot*bevel;
        glass+=vec3(.46,.09,.25)*flare*exp(-rim*.95);
        glass+=vec3(.32,.17,.2)*internal*(.26+hot);
        gl_FragColor=sRGBTransferEOTF(vec4(clamp(glass,.0,1.),1.));
        #include <colorspace_fragment>
    }
`;

// Soft spill around the bevels without adding a bloom pass to the corridor.
// Eight points are depth-tested so only the visible corners cast a glow.
export const glowVertex = /* glsl */ `
    uniform vec3 halfSize;
    uniform vec3 bevelRadius;
    uniform float pixelHeight;
    varying float luminosity;
    void main(){
        vec3 corner=position*(halfSize-.4*bevelRadius);
        vec4 viewed=modelViewMatrix*vec4(corner,1.);
        luminosity=.24+.28*abs(dot(normalize(normalMatrix*position),normalize(viewed.xyz)));
        gl_PointSize=clamp(pixelHeight*.23/-viewed.z,2.,180.);
        gl_Position=projectionMatrix*viewed;
    }
`;
export const glowFragment = /* glsl */ `
    varying float luminosity;
    uniform float intensity;
    void main(){
        vec2 p=gl_PointCoord-.5;
        float r=dot(p,p);
        float halo=.47*exp(-r*21.)+.75*exp(-r*185.);
        gl_FragColor=vec4(1.,.13,.43,halo*luminosity*intensity);
    }
`;
