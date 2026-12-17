import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import sharp from 'sharp';
import { preferCompact } from '../src/utils/network.js';

test('data saving, slow links and unknown speeds use compact media', () => {
    assert.equal(preferCompact({ saveData: true, downlink: 20 }), true);
    assert.equal(preferCompact({ effectiveType: '3g', downlink: 8 }), true);
    assert.equal(preferCompact({ downlink: 5 }), true);
    assert.equal(preferCompact(), true);
    assert.equal(preferCompact({ downlink: 10 }), false);
});

test('entry script throughput informs media selection without a probe', () => {
    const entry = { transferSize: 64000, encodedBodySize: 63700, responseStart: 20, responseEnd: 220 };
    assert.equal(preferCompact({ downlink: 10 }, entry), true);
    assert.equal(preferCompact(undefined, { ...entry, responseEnd: 60 }), false);
    assert.equal(preferCompact({ downlink: 10 }, { ...entry, transferSize: 0 }), false);
});

test('every compact file has a full version with matching image dimensions', async () => {
    const files = readdirSync('src/media-lite', { recursive: true }).filter(path => /\.(webp|mp4)$/.test(path));
    assert.ok(files.length);
    for (const file of files) {
        const normal = 'public/' + file;
        assert.ok(existsSync(normal), normal);
        if (!file.endsWith('.webp')) continue;
        const a = await sharp(normal).metadata();
        const b = await sharp('src/media-lite/' + file).metadata();
        assert.deepEqual([b.width, b.height, b.hasAlpha], [a.width, a.height, a.hasAlpha], file);
    }
});

test('local media paths resolve', () => {
    const check = path => assert.ok(existsSync('public' + path), path);
    for (const file of ['../index.html', ...readdirSync('src', { recursive: true })]) {
        if (!/\.(jsx?|scss|html|json)$/.test(file)) continue;
        const source = readFileSync('src/' + file, 'utf8');
        for (const [, path] of source.matchAll(/['"](\/[\w./-]+\.(?:webp|avif|png|jpe?g|gif|mp[34]|pdf|woff2?|ttf|svg))['"]/g)) check(path);
    }
});

test('the study catalogue matches the published files and all photos decode', async () => {
    const topics = JSON.parse(readFileSync('src/config/clinicalStudies.json', 'utf8'));
    const papers = topics.flatMap(topic => topic.items.map(item => item.file));
    const photos = topics.flatMap(topic => (topic.groups || []).flatMap(group => group.files));
    const root = 'public/clinical-studies/';
    for (const [dir, files] of [['pdf', papers], ['photos', photos]]) {
        const published = readdirSync(root + dir).filter(name => !name.startsWith('.'));
        assert.deepEqual(new Set(published), new Set(files), dir);
    }
    for (const file of photos) {
        await sharp(root + 'photos/' + file).raw().toBuffer();
    }
});
