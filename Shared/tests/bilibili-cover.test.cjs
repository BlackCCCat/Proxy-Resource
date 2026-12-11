const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { inflateSync } = require('node:zlib');

const classic = readFileSync(path.join(__dirname, '../scripts/bilibili.cover.js'), 'utf8');
const egern = readFileSync(path.join(__dirname, '../scripts/bilibili.cover.egern.js'));
const root = 'https://app.bilibili.com/__bilibili_union/chapter/v1/BV1bY4y1v7Mb/564881041/';
const cover = second => root + second + '/0-10.png';
const cacheKey = 'BilibiliUnion.chapter-covers.v1';
const sprite = Uint8Array.from(Buffer.from(
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAQDAwMDAgQDAwMEBAQFBgoGBgUFBgwICQcKDgwPDg4MDQ0PERYTDxAVEQ0NExoTFRcYGRkZDxIbHRsYHRYYGRj/2wBDAQQEBAYFBgsGBgsYEA0QGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBj/wAARCAAYAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDyOiiivzc/ugKKKKAOBooor/RQ/wA4wooooA76iiiv86z/AEcCiiigDgaKKK/0UP8AOMKKKKAP/9k=',
    'base64',
));

function storyboard(host = 'bimp.hdslb.com') {
    return JSON.stringify({ code: 0, data: {
        img_x_len: 2, img_y_len: 1, img_x_size: 32, img_y_size: 24,
        index: [0, 0, 10], image: ['//' + host + '/videoshotpvhdboss/fixture.jpg'],
    } });
}

function pngColor(body) {
    const bytes = Buffer.from(body);
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16), 32);
    assert.equal(bytes.readUInt32BE(20), 24);
    assert.equal(bytes.subarray(37, 41).toString(), 'IDAT');
    const scanline = inflateSync(bytes.subarray(41, 41 + bytes.readUInt32BE(33)));
    return scanline[1] > scanline[3] ? 'red' : 'blue';
}

function classicHarness(platform, metadata = storyboard(), shouldFail = () => false) {
    const store = new Map();
    const calls = [];
    function run(url) {
        return new Promise((resolve, reject) => {
            const deadline = setTimeout(() => reject(new Error('封面脚本未结束')), 3500);
            vm.runInNewContext(classic, {
                Uint8Array, ArrayBuffer, setTimeout,
                ...(platform === 'loon' ? { $loon: 'iPhone' } : {}),
                ...(platform === 'stash' ? { $environment: { 'stash-build': '1' } } : {}),
                $request: { url, method: 'GET' },
                $httpClient: { get(options, callback) {
                    calls.push(options);
                    setTimeout(() => {
                        if (shouldFail(options)) callback('HTTP request timeout');
                        else callback(null, { status: 200 }, options['binary-mode'] ? sprite : metadata);
                    }, 10);
                } },
                $persistentStore: {
                    read: key => store.get(key),
                    write: (value, key) => { store.set(key, value); return true; },
                },
                $done({ response }) { clearTimeout(deadline); resolve(response); },
            });
        });
    }
    return { run, calls, store };
}

test('Surge 批量裁图并从本地缓存读取，缓存到期重新生成', async () => {
    const { run, calls, store } = classicHarness('surge');
    const start = Date.now();
    const [first, second] = await Promise.all([run(cover(0)), run(cover(10))]);
    assert.equal(first.status, 200);
    assert.equal(first.headers['content-type'], 'image/png');
    assert.equal(pngColor(first.body), 'red');
    assert.equal(pngColor(second.body), 'blue');
    assert.equal(calls.length, 2, '一份索引和一张拼图');
    assert.match(calls[1].url, /@64w_24h_0c\.jpg$/);
    const stored = JSON.parse(store.get(cacheKey));
    assert.equal(stored.length, 2);
    assert.ok(stored.every(entry => Math.abs(entry.expires - (start + 86400000)) < 1000));
    store.set(cacheKey, JSON.stringify(stored.map(entry => ({ ...entry, expires: 0 }))));
    assert.equal(pngColor((await run(cover(0))).body), 'red');
    assert.equal(calls.length, 3, '10 分钟内沿用拼图索引');
});

test('Loon 和 Stash 返回二进制封面，且使用各自的 HTTP 超时单位', async () => {
    for (const platform of ['loon', 'stash']) {
        const { run, calls } = classicHarness(platform);
        assert.equal(pngColor((await run(cover(10))).body), 'blue');
        assert.equal(calls[0].timeout, platform === 'loon' ? 1000 : 1);
        assert.equal(calls.every(call => !call['auto-cookie'] && !call['auto-redirect']), true);
    }
});

test('获取失败保留占位图，失败缓存 1 分钟且不访问非白名单地址', async () => {
    const { run, calls, store } = classicHarness('surge', storyboard('example.com'));
    assert.equal((await run(cover(0))).status, 404);
    assert.equal((await run(cover(0))).headers['cache-control'], 'no-store');
    assert.equal(calls.length, 1);
    const [failure] = JSON.parse(store.get(cacheKey));
    assert.equal(failure.png, null);
    assert.ok(Math.abs(failure.expires - (Date.now() + 60000)) < 1000);
});

test('拼图下载超时后重试一次，恢复后直接命中同批章节的封面缓存', async () => {
    let downloads = 0;
    const { run, calls } = classicHarness('surge', storyboard(), options => options['binary-mode'] && ++downloads === 1);
    const response = await run(cover(10));
    assert.equal(response.status, 200);
    assert.equal(pngColor(response.body), 'blue');
    assert.equal(pngColor((await run(cover(0) + '@320w_180h_1c.webp?source=chapter')).body), 'red');
    assert.equal(downloads, 2);
    assert.equal(calls.length, 3, '一份索引，两次拼图下载');
    assert.ok(calls[2].timeout <= 1.5);
});

test('两次超时只缓存当前章节失败，其他章节可以取图并补齐同批封面', async () => {
    let downloads = 0;
    const { run, store } = classicHarness('surge', storyboard(), options => options['binary-mode'] && ++downloads <= 2);
    assert.equal((await run(cover(0))).status, 404);
    const failures = JSON.parse(store.get(cacheKey));
    assert.equal(failures.length, 1);
    assert.match(failures[0].key, /:0$/);
    assert.equal(pngColor((await run(cover(10))).body), 'blue');
    assert.equal(pngColor((await run(cover(0))).body), 'red');
    assert.equal(downloads, 3);
});

test('Egern 原生请求脚本裁图并返回二进制响应', async () => {
    const { default: run } = await import('data:text/javascript;base64,' + egern.toString('base64'));
    const store = new Map();
    const calls = [];
    const response = await run({
        request: { url: cover(0) }, storage: { get: key => store.get(key), set: (key, data) => store.set(key, data) },
        http: { async get(url, options) {
            calls.push(options);
            return { status: 200, text: async () => storyboard(), arrayBuffer: async () => sprite.buffer };
        } },
        respond: result => result,
    });
    assert.equal(response.status, 200);
    assert.equal(pngColor(response.body), 'red');
    assert.equal(calls[0].timeout, 1000);
    assert.equal(calls[1].credentials, 'omit');
});
