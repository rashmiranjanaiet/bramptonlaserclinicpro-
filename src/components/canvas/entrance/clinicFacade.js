import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from 'three';

// The original photograph is the texture atlas. All landmarks here are measured
// in its 1558 × 1009 pixel space. The sill lines up with the corridor floor.
export const UNIT = 1.95 / (800 - 504);
export const DISTANCE = 6 / UNIT;
export const origin = (x, y, z = 0) => [(x - 784) * (1 - z / DISTANCE), (504 - y) * (1 - z / DISTANCE), z];
const ground = y => DISTANCE * (1 - 296 / (y - 504));
const rectangle = ([l,t,r,b]) => [[l,t],[r,t],[r,b],[l,b]];

// Build a single draw call per rigid part. Projective UVs keep the texture
// registered across sloping surfaces, including the floor and recessed window.
class Part {
    vertices = [];
    coords = [];
    indices = [];
    constructor(pivot = [0,0,0]) { this.pivot = pivot; }

    face(points, depth, uv = points, surface = 0) {
        const base = this.vertices.length / 3;
        points.forEach(([x,y], i) => {
            const z = Array.isArray(depth) ? depth[i] : depth;
            const [a,b] = origin(x,y,z);
            const [u,v] = uv[i];
            const q = 1 - z / DISTANCE;
            this.vertices.push(a - this.pivot[0], b - this.pivot[1], z - this.pivot[2]);
            this.coords.push(u*q, v*q, q, surface);
        });
        const tris = points.length === 4 ? [[0,1,2],[0,2,3]] :
            ShapeUtils.triangulateShape(points.map(([x,y]) => new Vector2(x,y)), []);
        for (const tri of tris) this.indices.push(...tri.map(i => i + base));
    }

    rect(box, z, source = box, surface = 0) {
        this.face(rectangle(box), z, rectangle(source), surface);
    }

    bevel(outer, inner, near, far, surface = 1) {
        const a = rectangle(outer), b = rectangle(inner);
        for (let i = 0; i < 4; i++) {
            const j = (i+1) % 4;
            const points = [a[i],a[j],b[j],b[i]];
            this.face(points, [near,near,far,far], points, surface);
        }
    }

    build() {
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new Float32BufferAttribute(this.vertices, 3));
        geometry.setAttribute('atlas', new Float32BufferAttribute(this.coords, 4));
        geometry.setIndex(this.indices);
        return { geometry, position: this.pivot };
    }
}

function wall() {
    const wall = new Part();
    // A clear opening all the way through to the existing corridor.
    wall.rect([0,0,1558,270],0);
    // Red lacquer lettering stands proud of the brick, with a darker return.
    wall.rect([504,54,1220,268],3,undefined,6);
    wall.rect([504,54,1220,268],6,undefined,7);
    wall.rect([0,270,475,801],0);
    wall.rect([1092,270,1558,316],0);
    wall.rect([1092,316,1181,611],0);
    wall.rect([1494,316,1558,611],0);
    wall.rect([1092,610,1558,801],0);

    // Door jambs and a projecting lintel with three downlights.
    wall.bevel([474,269,1094,801],[485,292,1082,800],7,31);
    wall.bevel([485,292,1082,800],[495,303,1072,799],31,5);

    // Window casing, reveal, inset product shelves and projecting sill.
    wall.bevel([1179,315,1496,611],[1192,332,1484,598],2,30);
    wall.bevel([1192,332,1484,598],[1198,340,1478,593],30,6);
    wall.rect([1198,340,1478,593],6,undefined,2);
    wall.rect([1198,340,1271,593],14,undefined,2);
    wall.rect([1272,535,1421,593],12,undefined,2);
    wall.rect([1420,340,1478,593],14,undefined,2);
    // Returned wall and roof for tall and ultra-wide viewports.
    wall.rect([-1900,-1500,3458,0],[681,681,0,0],undefined,5);
    // Full-height foreground pillars frame the garden on panoramic screens.
    wall.rect([-1900,-600,6,1350],405,undefined,4);
    wall.rect([1553,-600,3458,1350],405,undefined,4);
    return wall.build();
}

function leaf(left) {
    const l = left ? 495 : 784, r = left ? 784 : 1072;
    const pivot = origin(left ? l : r,550,6);
    const door = new Part(pivot);
    // Outer brass rails and inset frosted pane. Reserve the grip separately.
    const glass = [l+16,320,r-16,778];
    door.bevel([l,303,r,800], glass, 7, 3);
    // Sample the unobstructed brass rail for the side behind the cherry tree.
    if (left) {
        for (let i = 0; i < door.coords.length; i+=4) {
            door.coords[i] = 1567 * door.coords[i+2] - door.coords[i];
        }
    }
    // Keep the brass opaque on both sides. A single double-sided pane below
    // prevents a second alpha blend from hiding the corridor.
    const count = door.vertices.length / 3;
    const front = door.indices.slice();
    for (let i = 0; i < count; i++) {
        const [x,y,z] = door.vertices.slice(3*i,3*i+3);
        door.vertices.push(x,y,-12-z);
    }
    door.coords.push(...door.coords);
    door.indices.push(...front.map(i => i + count));
    for (let i=0; i<16; i+=4) {
        const base = door.vertices.length/3;
        for (const corner of [i,i+1,i+1+count,i+count]) {
            door.vertices.push(...door.vertices.slice(corner*3,corner*3+3));
        }
        door.coords.push(786,332,1,1, 786,762,1,1, 797,762,1,1, 797,332,1,1);
        door.indices.push(base,base+1,base+2,base,base+2,base+3);
    }
    const pane = new Part(pivot);
    pane.rect(glass,3, left ? [525,320,755,778] : [814,320,1056,778],3);
    return { frame: door.build(), pane: pane.build() };
}

function landscape() {
    const lawn = new Part();
    // The ground is a true horizontal plane at the same elevation as the hall.
    const end = ground(2100);
    lawn.rect([0,800,1558,2100],[0,0,end,end],undefined,8);

    return lawn.build();
}

function garden() {
    const garden = new Part();
    // Flowers rise above the solid timber box. Its boards lean back to the
    // wall and the side returns toward the pavement.
    garden.face([[1098,661],[1126,640],[1158,641],[1175,626],[1213,641],[1244,623],[1301,634],[1325,626],[1359,644],[1405,616],[1440,626],[1491,623],[1558,644],[1558,732],[1121,732]],66);
    garden.face([[1119,725],[1153,739],[1153,831],[1119,818]],[15,88,88,15]);
    garden.rect([1153,730,1558,831],88,undefined,1);
    garden.rect([1120,724,1558,740],[54,54,88,88]);
    // Raised planting beds, boulders and the cat sit in front of the brick.
    garden.face([[0,681],[57,636],[99,698],[139,642],[209,589],[246,610],[279,646],[328,639],[369,680],[349,816],[0,830]],70);
    garden.face([[0,819],[50,803],[119,816],[169,834],[240,812],[317,794],[336,847],[173,880],[124,893],[12,900],[0,894]],104);
    garden.face([[321,847],[333,839],[332,811],[341,790],[361,754],[367,728],[369,698],[391,706],[406,706],[425,695],[423,723],[426,742],[418,759],[425,778],[419,818],[419,841],[437,854],[430,858],[412,852],[397,857],[373,854],[347,852]],137);
    // Footlights stand upright even when the camera crosses the path.
    for (const [l,t,r,b] of [[457,787,484,851],[1096,787,1122,851],[223,833,272,961],[1302,838,1352,969]]) {
        garden.rect([l,t,r,b],ground(b)+1,undefined,1);
    }
    return garden.build();
}

function cherry() {
    const trunk = new Part();
    trunk.face([[0,329],[75,358],[86,316],[155,339],[140,414],[287,333],[287,357],[172,430],[145,492],[150,559],[122,649],[130,747],[158,806],[91,823],[54,803],[0,814]],92);
    // Branches have separate pivots and depths. Wind rotates them around
    // the forks while the roots and the wall behind them remain still.
    const branch = (points,x,y,z) => {
        const part = new Part(origin(x,y,z));
        part.face(points,z,points,9);
        return part.build();
    };
    const crown = branch([[0,0],[450,0],[425,48],[469,63],[453,96],[426,109],[390,120],[424,132],[438,166],[409,192],[356,205],[321,182],[307,228],[266,210],[236,270],[207,306],[123,390],[94,467],[0,408]],91,438,131);
    const spray = branch([[66,442],[124,354],[178,268],[223,239],[280,219],[343,209],[377,231],[408,184],[452,205],[480,206],[498,246],[537,259],[495,270],[427,271],[417,311],[426,326],[400,342],[372,396],[308,375],[268,409],[245,378],[181,457],[139,470]],110,432,157);
    const lantern = branch([[281,338],[292,338],[291,443],[313,454],[316,469],[336,497],[333,552],[312,563],[311,577],[286,587],[263,576],[260,563],[240,548],[237,498],[254,469],[260,452],[283,445]],286,342,161);
    return { trunk: trunk.build(), crown, spray, lantern };
}

export function buildEntrance() {
    const left = leaf(true);
    const right = leaf(false);
    return {
        wall: wall(), left: left.frame, right: right.frame,
        leftPane: left.pane, rightPane: right.pane,
        path: landscape(), garden: garden(), ...cherry(),
    };
}
