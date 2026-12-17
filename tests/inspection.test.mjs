import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { route, sampleInspection } from '../src/components/canvas/inspection/route.js';
import { clinicDoors } from '../src/config/clinicDoors.js';
import { exitDoorAhead } from '../src/config/clinicTour.js';

test('both web models carry the rig and animation clips used by the cast', () => {
    for (const name of ['AnimeAvatar', 'NavyAvatar']) {
        const data = readFileSync('public/avatars/' + name + '.glb');
        assert.equal(data.toString('ascii', 0, 4), 'glTF');
        assert.equal(data.readUInt32LE(8), data.length);
        const model = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
        const names = new Set(model.skins[0].joints.map(i => model.nodes[i].name));
        for (const bone of ['Spine', 'Chest', 'Head', 'Neck']) assert.ok(names.has(bone), bone);
        for (const side of ['Left', 'Right']) {
            for (const bone of ['Arm', 'ForeArm', 'Hand', 'Eye', 'Index1', 'Little3']) {
                assert.ok(names.has(side + bone), side + bone);
            }
        }
        for (const clip of ['Walk', 'Idle']) assert.ok(model.animations.some(c => c.name === clip));
    }
});

test('the cast gestures, visits every room, and walks through the exit', () => {
    const welcome = route[0];
    assert.equal(welcome.sample(4).cue[2], 'teacher');
    assert.equal(welcome.sample(6).cue[2], 'guide');
    const visits = route.filter(scene => scene.kind === 'room');
    assert.deepEqual(visits.map(r => r.stop.id), clinicDoors.map(d => d.roomId));
    for (const room of visits) {
        assert.equal(room.sample(4).door, room.stop.id);
        assert.equal(room.sample(1).cue[2], 'guide');
        assert.ok(room.sample(4).teacher.think);
        const latch = room.sample(6.98);
        assert.ok(latch.teacher.grip && latch.press > 0);
        assert.equal(latch.open, 0);
        assert.ok(Math.abs(room.sample(12).teacher.glance) > .2);
        const normal = room.stop.at(0, 1).sub(room.stop.at(0, 0));
        for (let t = 0; t < room.duration; t += .05) {
            const frame = room.sample(t);
            const depth = frame.teacher.pos.clone().sub(room.stop.at(0, 0)).dot(normal);
            if (depth <= .15) assert.ok(frame.open > Math.PI / 2);
        }
        assert.equal(room.sample(room.duration).open, 0);
    }
    const exit = route.at(-1);
    assert.equal(exit.sample(1).exitOpen, false);
    const last = exit.sample(exit.duration);
    assert.ok(last.exitOpen);
    assert.ok(last.teacher.pos.z < exitDoorAhead(0) && last.guide.pos.z < exitDoorAhead(0));
});

test('each path joins up and the cast stays clear of the welcome presenter', () => {
    for (const aspect of [.46, 1.78]) {
        const intro = sampleInspection(5, aspect);
        assert.ok(intro.guide.pos.x > 1 && intro.teacher.pos.x > intro.guide.pos.x);
        let time = 0;
        for (const scene of route) {
            if (time) {
                const previous = sampleInspection(time - .001, aspect);
                const next = sampleInspection(time + .001, aspect);
                for (const role of ['teacher', 'guide']) {
                    assert.ok(previous[role].pos.distanceTo(next[role].pos) < .001);
                    assert.ok(Math.cos(previous[role].yaw - next[role].yaw) > .999);
                }
            }
            for (let t = 0; t < scene.duration; t += .1) {
                const frame = sampleInspection(time + t, aspect);
                assert.ok(frame.teacher.pos.distanceTo(frame.guide.pos) > .55);
                if (frame.cue) assert.equal(frame.cue.length, 3);
                assert.equal(frame.shot, undefined);
            }
            time += scene.duration;
        }
        assert.equal(sampleInspection(time + 1), null);
        assert.equal(sampleInspection(time + 9).cue[2], 'teacher');
    }
});
