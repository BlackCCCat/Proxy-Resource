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

function harness(t) {
    const store = new Map();
    const calls = [];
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
                $argument: JSON.stringify({ airborne }),
                $utils: { ungzip: body => Uint8Array.from(gunzipSync(body)) },
                $persistentStore: {
                    read: key => store.get(key) ?? null,
                    write: (data, key) => { store.set(key, data); return true; },
                },
                $httpClient: {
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

    return { exercise, calls, lookup };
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
