const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { gzipSync, gunzipSync } = require('node:zlib');

const requestScript = readFileSync(path.join(__dirname, '../scripts/bilibili.protobuf.request.js'), 'utf8');
const responseScript = readFileSync(path.join(__dirname, '../scripts/bilibili.protobuf.response.js'), 'utf8');

// Serialized ViewProgress messages for BV1bY4y1v7Mb / CID 564881041.
const requestBody = '08d7f891b0021091cdad8d02';
const chronos = '12440a086f726967696e616c122468747470733a2f2f6578616d706c652e696e76616c69642f6f726967696e616c2e7a69701a126f726967696e616c2d7369676e6174757265';
const phone = {
    route: 'viewunite.v1.View',
    original: chronos + '220109',
    marked: '0a3312310a0c0802180f2206e6ada3e789870a0e0802100f18212206e5b9bfe5918a0a0f0802102118a7052206e6ada3e789871801' + chronos,
};
const pad = {
    route: 'view.v1.View',
    original: '0a0109' + chronos,
    marked: chronos + '220c0802180f2206e6ada3e78987220e0802100f18212206e5b9bfe5918a220f0802102118a7052206e6ada3e789873001',
};

function grpc(hex, compressed = false) {
    const payload = Buffer.from(hex, 'hex');
    const message = compressed ? gzipSync(payload) : payload;
    const header = Buffer.alloc(5);
    header[0] = Number(compressed);
    header.writeUInt32BE(message.length, 1);
    return Uint8Array.from(Buffer.concat([header, message]));
}

function harness(t, platform = 'surge') {
    const store = new Map();
    const calls = [];
    const posts = [];
    const lookup = { cid: '564881041', category: 'sponsor', actionType: 'skip', segment: [15, 33], videoDuration: 679 };

    function run(script, request, airborne, response, mockResult) {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('Surge script did not call $done')), 2000);
            t.after(() => clearTimeout(timer));
            vm.runInNewContext(script, {
                URL, TextDecoder, TextEncoder, Uint8Array, ArrayBuffer,
                console,
                $request: request,
                $response: response,
                $argument: platform === 'loon' ? { airborne } : JSON.stringify({ airborne }),
                ...(platform === 'loon' ? { $loon: 'iPhone' } : {}),
                ...(platform === 'stash' ? { $environment: { 'stash-build': '1' } } : {}),
                $utils: { ungzip: body => Uint8Array.from(gunzipSync(body)) },
                $persistentStore: {
                    read: key => store.get(key) ?? null,
                    write: (data, key) => { store.set(key, data); return true; },
                },
                $httpClient: {
                    post(options, callback) {
                        posts.push(options);
                        const fixture = options.url.includes('viewunite') ? phone : pad;
                        callback(null, { status: 200, headers: {}, h2_trailers: { 'grpc-status': '0' } }, grpc(fixture.original));
                    },
                    get(options, callback) {
                        calls.push(options);
                        if (mockResult instanceof Error) callback(mockResult);
                        else callback(null, { status: 200 }, JSON.stringify(mockResult ?? [lookup]));
                    },
                },
                $done(result) { clearTimeout(timer); resolve(result); },
            }, { timeout: 1000 });
        });
    }

    async function exercise(fixture, id, airborne = '1', result, responseID = id) {
        const request = {
            id, method: 'POST', headers: {},
            url: 'https://grpc.biliapi.net/bilibili.app.' + fixture.route + '/ViewProgress',
        };
        const pass = await run(requestScript, { ...request, body: grpc(requestBody, fixture === pad) }, airborne);
        assert.equal(Object.keys(pass).length, 0, '原始播放请求正常转发');
        const response = { status: 200, headers: {}, body: grpc(fixture.original) };
        const rewritten = await run(responseScript, { ...request, id: responseID }, airborne, response, result);
        assert.ok(rewritten.body, '响应继续返回');
        return Buffer.from(rewritten.body).toString('hex');
    }

    return { exercise, run, calls, posts, lookup };
}

test('写入手机和平板章节并保留 Chronos，重复播放命中缓存', async t => {
    const { exercise, calls } = harness(t);
    assert.equal(await exercise(phone, 'request-1'), Buffer.from(grpc(phone.marked)).toString('hex'));
    assert.equal(await exercise(pad, 'request-2'), Buffer.from(grpc(pad.marked)).toString('hex'));
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://bsb.prts.cc/api/skipSegments?videoID=BV1bY4y1v7Mb&cid=564881041&category=sponsor');
    assert.equal(calls[0].timeout, 1);
    assert.equal(Object.keys(calls[0].headers).length, 0);
});

test('关闭、请求未关联、查询超时和 CID 不匹配时保留原有响应处理', async t => {
    const { exercise, calls, lookup } = harness(t);
    const cleaned = Buffer.from(grpc(chronos)).toString('hex');
    assert.equal(await exercise(phone, 'disabled', '0'), cleaned);
    assert.equal(await exercise(phone, 'original-id', '1', undefined, 'unrelated-id'), cleaned);
    assert.equal(calls.length, 0);
    assert.equal(await exercise(phone, 'timeout', '1', new Error('timeout')), cleaned);
    assert.equal(await exercise(phone, 'other-cid', '1', [{ ...lookup, cid: '1' }]), cleaned);
    assert.equal(calls.length, 2);
});

function progressRequest(fixture = phone) {
    return { method: 'POST', headers: {}, body: grpc(requestBody),
        url: 'https://grpc.biliapi.net/bilibili.app.' + fixture.route + '/ViewProgress' };
}

test('Loon 支持开关布尔值并保留 gRPC trailer，只向哔哩哔哩发一次请求', async t => {
    const { run, calls, posts } = harness(t, 'loon');
    const request = progressRequest();
    const { response } = await run(requestScript, request, true);
    assert.equal(response.h2_trailers['grpc-status'], '0');
    assert.deepEqual(response.body, grpc(phone.marked));
    assert.equal(posts.length, 1);
    assert.equal(posts[0].url, request.url);
    assert.equal(posts[0].alpn, 'h2');
    assert.equal(calls[0].timeout, 1000);
});

test('Stash 通过请求头精确配对，保留原请求且不重发', async t => {
    const { run, calls, posts } = harness(t, 'stash');
    const request = progressRequest();
    request.headers['user-agent'] = 'Bili';
    const patched = await run(requestScript, request, true);
    assert.equal(patched.headers['user-agent'], 'Bili');
    assert.match(patched.headers['x-bilibili-union-request'], /^stash-/);
    assert.equal(patched.body, undefined);
    const response = { status: 200, headers: {}, body: grpc(phone.original) };
    const original = await run(responseScript, { ...request, body: undefined }, true, response);
    assert.deepEqual(original.body, grpc(chronos));
    assert.equal(calls.length, 0);
    const marked = await run(responseScript, { ...request, ...patched, body: undefined }, true, response);
    assert.deepEqual(marked.body, grpc(phone.marked));
    assert.equal(calls.length, 1);
    assert.equal(posts.length, 0);
});

test('Egern 原生 ctx 支持 gzip ViewProgress、章节回退和二进制本地响应', async () => {
    const source = readFileSync(path.join(__dirname, '../scripts/bilibili.egern.js'));
    const { default: run } = await import('data:text/javascript;base64,' + source.toString('base64'));
    const buffer = bytes => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const incoming = progressRequest();
    const store = new Map();
    let requests = 0;
    const ctx = {
        env: { handler: 'protobuf', airborne: 'true' },
        request: { ...incoming, headers: new Headers(), arrayBuffer: async () => buffer(grpc(requestBody, true)) },
        response: { status: 200, headers: new Headers(), arrayBuffer: async () => buffer(grpc(phone.original, true)) },
        storage: { get: key => store.get(key), set: (key, value) => store.set(key, value) },
        compress: { gunzip: async bytes => Uint8Array.from(gunzipSync(bytes)) },
        http: { async get(url, options) {
            requests++;
            assert.match(url, /cid=564881041/);
            assert.equal(options.timeout, 1000);
            return { status: 200, text: async () => JSON.stringify([
                { cid: '564881041', category: 'sponsor', actionType: 'skip', segment: [15, 33], videoDuration: 679 },
            ]) };
        } },
    };
    assert.deepEqual((await run(ctx)).body, grpc(phone.marked));
    assert.deepEqual((await run({ ...ctx, request: { ...ctx.request, body: null } })).body, grpc(chronos));
    assert.equal(requests, 1);
    const mock = await run({ env: { grpcMock: '0000000000' }, respond: response => response });
    assert.deepEqual(mock.body, grpc(''));
    assert.equal(mock.headers['grpc-status'], '0');
});
