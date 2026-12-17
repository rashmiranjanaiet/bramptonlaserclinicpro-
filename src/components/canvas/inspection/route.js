import { CatmullRomCurve3, Vector3, MathUtils } from 'three';
import { clinicDoors, DOOR_TILT, DOOR_Z_SPAN, FIRST_SEGMENT_Z, WALL_X_OUTER } from '../../../config/clinicDoors.js';
import { exitDoorAhead } from '../../../config/clinicTour.js';

const { PI, sin, cos, atan2 } = Math;
const { smoothstep } = MathUtils;
const ease = (t, a, b) => smoothstep(t, a, b);
const angle = (a, b, u) => a + atan2(sin(b - a), cos(b - a)) * u;
const pulse = (t, a, b, fade = .45) => ease(t, a, a + fade) * (1 - ease(t, b - fade, b));
export const floor = -1.75;
const point = (x, z, y = floor) => new Vector3(x, y, z);
const actor = (pos, yaw) => ({ pos, yaw, stride: 0, walk: 0 });
const exitZ = exitDoorAhead(0);

// Preserve the timing of the original hand and head gestures independently
// of the visitor's position. Each interval names the actor who gestures.
const gestures = {
    gallery: [[2.1, 5.26, 'teacher'], [5.5, 9.6, 'guide']],
    studio: [[3.7, 7.86, 'teacher']],
    about: [[4.6, 8.6, 'teacher']],
    contact: [[3.2, 7.3, 'guide']],
};
const gestureAt = (t, intervals) => intervals?.find(([a, b]) => t >= a && t < b);

// Coordinates in front of a mirrored door. u runs along the wall towards
// the latch and v measures distance out from the centre of the threshold.
function station(def, index) {
    const s = def.side === 'left' ? 1 : -1;
    const yaw = s * (PI / 2 - DOOR_TILT);
    const z = FIRST_SEGMENT_Z + def.relativeZ + .005;
    const x = -s * (WALL_X_OUTER - (DOOR_Z_SPAN - .01) * Math.tan(DOOR_TILT) / 2);
    const at = (u, v, y) => point(x + s * u * cos(yaw) + v * sin(yaw), z - s * u * sin(yaw) + v * cos(yaw), y);
    return {
        id: def.roomId, index, s, z, yaw, at,
        teacher: actor(at(.12, .51), yaw - s * 1.18),
        guide: actor(at(-1.06, .86), yaw + s * 1.47),
    };
}

const stops = clinicDoors.map(station);
// Meet to the right, several metres behind the original welcome presenter.
const start = {
    z: 1.2,
    teacher: actor(point(3, 1.09), -1.08),
    guide: actor(point(1.90, 1.27), 1.09),
};
const end = {
    teacher: actor(point(.43, exitZ + 1.44), -1.8),
    guide: actor(point(-.53, exitZ + 1.55), 1.85),
};

// Uniform travel along a rounded path. Distance drives the walk clip so the
// stride follows the character even when the frame rate changes.
function path(from, through, to) {
    const curve = new CatmullRomCurve3([from.pos, ...through, to.pos]);
    const length = curve.getLength();
    return { length, sample(t, duration) {
        const ramp = Math.min(duration / 3, .68);
        const u = MathUtils.clamp(t, 0, duration);
        const lead = Math.min(u, duration - u);
        const d = lead < ramp ? lead * lead / (2 * ramp) : lead - ramp / 2;
        const fraction = d / (duration - ramp);
        const progress = u < duration / 2 ? fraction : 1 - fraction;
        const pos = curve.getPointAt(progress);
        const direction = curve.getTangentAt(progress);
        const walk = ease(lead, 0, ramp);
        const yaw = angle(u < duration / 2 ? from.yaw : to.yaw, atan2(direction.x, direction.z), walk);
        return { pos, yaw, walk, stride: progress * length };
    }};
}

function travel(from, to) {
    const target = to.z ?? exitZ + 1;
    const origin = from.z;
    const side = to.s ?? 1;
    const lead = path(from.teacher, [
        point(.48 * side, origin - 2.6), point(.41 * side, target + 3.6),
        point(-.39 * side, target + 1.43),
    ], to.teacher);
    const follow = path(from.guide, [
        point(-.66 * side, origin - 1.6), point(-.65 * side, target + 3.57),
    ], to.guide);
    const duration = Math.max(lead.length, follow.length) / 1.34 + 1;
    return { kind: 'walk', duration, to, sample(t) {
        const teacher = lead.sample(t, duration - .48);
        const guide = follow.sample(t - .42, duration - .42);
        teacher.glance = .36 * pulse(t, 1.5, 4.2) - .4 * side * pulse(t, 4, 6.6);
        teacher.pitch = -.27 * pulse(t, 1.6, duration - 2.4, 1);
        guide.glance = -side * .37 * pulse(t, 2, duration - 1);
        return { teacher, guide, cue: gestureAt(t, gestures[to.id]),
            approaching: t > duration - 2.4 ? to.id : null };
    }};
}

const welcome = { kind: 'welcome', duration: 10.6, sample(t) {
    const teacher = pathIn.sample(t, 3.45);
    const guide = guideIn.sample(t - .44, 2.7);
    teacher.pitch = -.18 * pulse(t, .5, 2.8);
    guide.nod = pulse(t, 5.95, 7.25);
    teacher.nod = pulse(t, 8.52, 9.7);
    return {
        teacher, guide,
        cue: gestureAt(t, [[3.32, 5.84, 'teacher'], [5.97, 8.53, 'guide'], [8.63, 10.55, 'teacher']]),
    };
}};
const pathIn = path(actor(point(2.88, -2.08), -.24), [point(3.03, .11)], start.teacher);
const guideIn = path(actor(point(1.25, -.91), .26), [], start.guide);

function inspect(stop) {
    const { s, at, yaw, id, index } = stop;
    const enter = path(actor(stop.teacher.pos, yaw - s * PI), [at(0, -.33)], actor(at(.04, -1.46), yaw - s * PI));
    const leave = path(actor(at(.04, -1.46), yaw), [at(.05, -.56)], actor(stop.teacher.pos, yaw));
    const intervals = [[.06, 3.17, 'guide'], [3.2, 6.39, 'teacher'], [10.97, 14.69, index === 0 ? 'teacher' : 'guide']];
    return { kind: 'room', duration: 20.6, stop, sample(t) {
        const guide = { ...stop.guide };
        const teacher = t < 13 ? enter.sample(t - 7.98, 2.32) : leave.sample(t - 16.33, 2.29);
        const turn = ease(t, 4.7, 6.19);
        const thinking = pulse(t, 2.08, 5.74, .73);
        if (t < 7.98) teacher.yaw = angle(stop.teacher.yaw, yaw - s * PI, turn);
        if (t >= 13 && t < 16.33) teacher.yaw = yaw - s * PI * (1 - ease(t, 15.1, 16.33));
        if (t > 18.62) teacher.yaw = angle(yaw, stop.teacher.yaw, ease(t, 18.62, 20.12));
        teacher.think = thinking;
        teacher.glance = s * (-.8 * pulse(t, .52, 2.35) + .13 * thinking + .31 * pulse(t, 9, 11.1));
        teacher.pitch = -.39 * pulse(t, 1.04, 2.62) + .15 * thinking + .33 * pulse(t, 5.86, 8.14);
        teacher.nod = pulse(t, 19.31, 20.56);
        guide.point = pulse(t, .26, 3.32);
        guide.side = s;
        guide.yaw += s * (.73 * pulse(t, .28, 2.68) + .54 * pulse(t, 6.21, 18.2));
        guide.glance = -s * .4 * pulse(t, 2.7, 5.72);
        const swing = ease(t, 7.02, 8.53) * (1 - ease(t, 18.14, 19.64));
        const press = .38 * pulse(t, 6.63, 8.15, .31);
        const open = swing * 1.79;
        const reach = pulse(t, 5.97, 7.93, .54);
        if (reach) {
            const hinge = id === 'studio' ? .543 : .526;
            const lever = hinge + .45 - .105 * cos(press);
            teacher.grip = at(-hinge + lever * cos(open), .085 - lever * sin(open), -.68 - .105 * sin(press));
            teacher.reach = reach;
            teacher.side = -s;
        }
        // Catch the trailing edge on the way out and let the closer finish.
        const pull = pulse(t, 16.72, 17.96, .42);
        if (pull) {
            teacher.grip = at(-.6, -.84, -.62);
            teacher.reach = pull;
            teacher.side = -s;
        }
        // Look around inside the room while the guide waits in the hall.
        teacher.glance += s * (.49 * pulse(t, 10.43, 12.6, .81) - .58 * pulse(t, 12.55, 15.11, .93));
        teacher.pitch -= .24 * pulse(t, 11.14, 14.8, .94);
        return { teacher, guide, door: id, open, press, cue: gestureAt(t, intervals) };
    }};
}

const finale = { kind: 'exit', duration: 9.85, sample(t) {
    const teacher = pathOut.sample(t - 5.68, 3.75);
    const guide = guideOut.sample(t - 6.2, 3.59);
    teacher.pitch = -.35 * pulse(t, 0, 2.18);
    teacher.nod = pulse(t, 2.28, 3.46);
    return { teacher, guide, exitOpen: t >= 4.34,
        cue: gestureAt(t, [[.06, 2.74, 'guide'], [2.82, 5.59, 'teacher']]) };
}};
const pathOut = path(end.teacher, [], actor(point(.38, exitZ - 2.6), PI));
const guideOut = path(end.guide, [], actor(point(-.38, exitZ - 2.34), -PI));

export const route = [welcome];
for (let i = 0; i < stops.length; i++) {
    route.push(travel(stops[i - 1] ?? start, stops[i]), inspect(stops[i]));
}
route.push(travel(stops.at(-1), end), finale);

// Once the cast have left through the far doors, start another lap without
// moving the visitor, changing routes or downloading the avatars again.
const duration = route.reduce((total, scene) => total + scene.duration, 0);
export function sampleInspection(elapsed, aspect = 1.6) {
    const lap = elapsed % (duration + 5);
    let time = lap;
    for (const scene of route) {
        if (time < scene.duration) {
            const frame = scene.sample(time);
            frame.time = time;
            // Leave space for the presenter on desktop and keep both
            // people on screen on phones. Rejoin the same physical path.
            if (lap < 14) {
                const offset = .71 * (1 - ease(aspect, .47, .75)) * (1 - ease(lap, 10.6, 14));
                frame.teacher.pos.x -= offset;
                frame.guide.pos.x -= offset;
            }
            frame.visibility = ease(lap, 0, .75) * (scene.kind === 'exit' ? 1 - ease(time, 9, 9.85) : 1);
            return frame;
        }
        time -= scene.duration;
    }
    return null;
}
