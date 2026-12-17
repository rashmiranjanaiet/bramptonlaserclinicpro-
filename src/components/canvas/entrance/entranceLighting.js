import { DoubleSide, ShaderMaterial } from 'three';

// The clinic artwork already contains the baseline lighting. Add localized
// changes in linear light, with separate reflections on metal, glass and tile.
export function entranceLighting(photo, sharedUniforms = null) {
    const glass = sharedUniforms !== null;
    return new ShaderMaterial({
        side: DoubleSide,
        transparent: glass,
        forceSinglePass: glass,
        depthWrite: !glass,
        uniforms: sharedUniforms || {
            photo: { value: photo },
            clock: { value: 0 },
            hover: { value: 0 },
            view: { value: 0 },
            glassOpacity: { value: 0.5 },
        },
        vertexShader: `
            attribute vec4 atlas;
            varying vec4 vAtlas;
            void main() {
                vAtlas = atlas;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
            }
        `,
        fragmentShader: `
            uniform sampler2D photo;
            uniform float clock, hover, view, glassOpacity;
            // Surface codes follow the mesh builder. The fourth component is
            // constant per face, while the first three hold projective UVs.
            // 0 brick, 1 metal, 2 shop, 3 frost, 4 pillar, 5 roof,
            // 6/7 lettering, 8 path, 9 blossom branches and pendant.
            varying vec4 vAtlas;
            float pool(vec2 uv, vec2 radius) {
                vec2 d = uv / radius;
                return max(0.,1.-dot(d,d));
            }
            void main() {
                vec2 px = vAtlas.xy / vAtlas.z;
                vec2 uv = px;
                // Continue adjacent masonry behind the swinging pendant and cord.
                if (vAtlas.w < .5 && px.y>356. && px.y<589.) {
                    float halfWidth = 6. + 46.*smoothstep(438.,470.,px.y);
                    float edge = abs(px.x-286.);
                    if (edge < halfWidth) uv.x += 2.*sign(px.x-286.)*(halfWidth-edge);
                }
                if (vAtlas.w>7.5 && vAtlas.w<8.5) {
                    // Map the bare flagstones along the perspective lines of the
                    // walkway. The original printed prompt is outside these UVs.
                    float d = px.y-800.;
                    d += smoothstep(193.,240.,d)*(6.*sin(px.x*.028)+3.*sin(px.x*.072));
                    float centre = 787.+.054*d;
                    float radius = 204.+1.32*d;
                    float span = (px.x-centre)/radius;
                    if (abs(span)<1. || d>208.) {
                        float y;
                        if (d<89.) {
                            y = 802.+d*.56;
                        } else if (d<156.) {
                            y = 853.-(d-89.)*.74;
                            span = -span;
                        } else if (d<=208.) {
                            y = 959.+(d-156.)*.92;
                        } else {
                            float f = (d-208.)/87.;
                            // Continue the path in perspective past the first course.
                            y = 1007.-48.*fract(f);
                            span = (mod(floor(f),2.)==0. ? -span : span)*.81;
                        }
                        uv = vec2(787.+.054*(y-800.)+span*(204.+1.32*(y-800.)),y);
                    }
                }
                vec3 rgb = texture2D(photo, vec2(uv.x / 1558., 1. - uv.y / 1009.)).rgb;
                vec3 col = sRGBTransferEOTF(vec4(rgb,1.)).rgb;
                float kind = vAtlas.w;
                float t = clock;
                vec3 warm = vec3(1.,.49,.14);
                float drift = .5 + .5 * sin(t * .92);
                float sparkle = .56 + .26 * sin(t*1.63) + .18 * sin(t*2.41);
                float x = px.x, y = px.y;
                if (kind>8.5) {
                    col *= 1. + .022*sin(t*.7 + px.x*.04);
                } else if (kind>7.5) {
                    float seam = min(abs(px.y-889.),abs(px.y-956.));
                    float road = 1.-smoothstep(308.,325.,abs(x-792.));
                    col *= 1.-.37*road*(1.-smoothstep(.2,2.6,seam));
                    float course = y-1008. + smoothstep(993.,1040.,y)*(6.*sin(x*.028)+3.*sin(x*.072));
                    float joint = abs(mod(course+43.5,87.)-43.5);
                    col *= 1.-.41*smoothstep(-5.,-2.,course)*(1.-smoothstep(.2,3.,joint));
                    col *= 1.-smoothstep(1010.,1520.,y)*.4;
                } else if (kind>5.5) {
                    if (rgb.g>.42 || rgb.r-rgb.g<.23) discard;
                    col *= kind<6.5 ? .56 : 1.1 + .14 * drift;
                } else if (kind>4.5) {
                    // A slatted timber overhang appears on taller screens.
                    vec2 roof = vec2(x-784., -y)/(1.-y/504.);
                    float seam = fract(roof.x/33.);
                    float shine = smoothstep(.0,.13,seam)*smoothstep(.0,.085,1.-seam);
                    vec3 timber = vec3(.47,.19,.074)*(.88+.13*sin(roof.x*.36) + .04*sin(roof.x*8.));
                    col = timber*(.28+.66*shine)*(.35+.65*exp(y*.006));
                    col += warm * (.84*exp(.038*y)+.37*exp(-.11*abs(roof.y-32.)));
                    float glint = length(vec2(abs(roof.x)-245.,(roof.y-156.)*1.9));
                    col += warm * (.46*exp(-glint*.022) + 2.*(1.-smoothstep(13.,15.,glint)));
                } else if (kind>3.5) {
                    float distanceIn = max(6.-x,x-1553.);
                    float groove = fract(distanceIn/27.);
                    float face = smoothstep(.0,.12,groove)*smoothstep(.0,.1,1.-groove);
                    float light = pow(abs(y-493.)/502.,2.);
                    float grain = .023*sin(x*5.+.28*sin(y*.032))+.012*sin(x*21.);
                    col = vec3(.55,.228,.092)*(.84+grain+.13*cos(x*.21))*(.3+.7*face)*(.33+.73*light);
                    col += warm * exp(-distanceIn*.038)*(.33+light*.66);
                    if (distanceIn<11.) col = vec3(.74,.39,.12)*(.52+.42*cos(distanceIn*.79)+light);
                    float strip = abs(distanceIn-88.);
                    float lampHeight = 1.-smoothstep(147.,153.,abs(y-495.));
                    col += warm * (.62*exp(-strip*.019)*pool(vec2(0.,y-495.),vec2(1.,380.)) +
                        2.*lampHeight*(1.-smoothstep(7.,10.,strip)));

                } else if (kind>2.5) {
                    float sheen = pool(vec2(x - 784. + y*.27 - view*130. - drift*680. + 160.,0.),vec2(135.,1.));
                    col += (.042 * sheen + hover*.042) * vec3(1.,.91,.78);
                    float edge = 1.-smoothstep(0.,118.,abs(x-784.));
                    col += edge * hover * warm * .23;
                } else if (kind>1.5) {
                    float pane = pool(vec2(x + y*.34 - 1480. - view * 90. - drift*95.,0.),vec2(78.,1.));
                    col += vec3(.045,.033,.032) * pane;
                    col += warm * pool(px - vec2(1341.,445.),vec2(91.,82.)) * (.10*drift);
                } else if (kind>.5) {
                    float gleam = pool(vec2(x - 800. + y*.24 - view*220. - drift*1000. + 438.,0.),vec2(63.,1.));
                    col += vec3(.24,.15,.055) * gleam * (.4+hover);
                }
                if (y >= 0. && y < 272.) {
                    float off = min(min(abs(x-583.),abs(x-832.)), min(abs(x-1070.),abs(x-1409.)));
                    float lamp = pool(vec2(off,y-44.),vec2(40.+y*.46,169.));
                    col += warm * lamp * (.065 + .11 * sin(t*1.06 + x*.008));
                } else if (y >= 272. && y < 600.) {
                    col += warm * pool(px-vec2(286.,521.), vec2(76.,91.)) * (.21 * sparkle);
                    float spot = min(abs(x-773.),min(abs(x-588.),abs(x-967.)));
                    col += warm * pool(vec2(spot,y-313.),vec2(56.,96.)) * (.12*drift + hover*.13);
                } else {
                    float off = min(min(abs(x-249.),abs(x-1327.)), min(abs(x-470.),abs(x-1109.)));
                    col += warm * pool(vec2(off,y-863.),vec2(62.,126.)) * (.16 * sparkle);
                    float front = min(abs(x-1216.),abs(x-1464.));
                    col += warm * pool(vec2(front,y-762.),vec2(48.,76.)) * (.085 * drift);
                }
                float alpha = (kind > 2.5 && kind < 3.5) ? glassOpacity : 1.;
                gl_FragColor = vec4(max(col,vec3(0.)),alpha);
                #include <colorspace_fragment>
            }
        `,
    });
}
