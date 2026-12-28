// Kiểm tra đổi mã BN (số y tế): mã cũ được giữ, tra cứu được, không cho dùng mã của hồ sơ khác.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const start = html.indexOf('        window.getPatientPreviousIds = function');
const end = html.indexOf('        window.renderPreviousPatientIds = function');
assert(start > 0 && end > start, 'Không tìm thấy khối hàm đổi mã BN');
const source = html.slice(start, end);

function makeContext(cachedPatientsList, remoteDocs = []) {
    const context = {
        window: {},
        cachedPatientsList,
        currentUser: { email: 'tester@example.test' },
        db: {},
        collection: () => ({}),
        where: (field, op, value) => ({ field, op, value }),
        query: (_c, w) => w,
        getDocs: async (w) => ({
            docs: remoteDocs
                .filter(d => (w.op === '==' ? d.data[w.field] === w.value : (d.data[w.field] || []).includes(w.value)))
                .map(d => ({ id: d.id, data: () => d.data }))
        }),
        doc: (_db, _col, id) => ({ id }),
        getDoc: async (ref) => {
            const found = remoteDocs.find(d => d.id === ref.id);
            return { id: ref.id, exists: () => !!found, data: () => found?.data };
        }
    };
    vm.createContext(context);
    vm.runInContext(source, context);
    return context.window;
}

(async () => {
    const w = makeContext([]);

    // Đổi mã lần 1: mã cũ vào previousPatientIds, có nhật ký.
    const p1 = { patientId: '11111111', name: 'BN thử' };
    const change1 = w.buildPatientIdChangeFields(p1, '22222222');
    assert.deepStrictEqual([...change1.previousPatientIds], ['11111111']);
    assert.strictEqual(change1.patientIdChangeLog.length, 1);
    assert.strictEqual(change1.patientIdChangeLog[0].from, '11111111');
    assert.strictEqual(change1.patientIdChangeLog[0].to, '22222222');
    assert.strictEqual(change1.patientIdChangeLog[0].changedBy, 'tester@example.test');

    // Không đổi mã -> không thêm gì.
    assert.strictEqual(Object.keys(w.buildPatientIdChangeFields(p1, "11111111")).length, 0);

    // Đổi tiếp, rồi đổi về mã cũ: mã đang dùng không nằm trong danh sách mã cũ.
    const p2 = { ...p1, patientId: '22222222', ...change1 };
    const change2 = w.buildPatientIdChangeFields(p2, '33333333');
    assert.deepStrictEqual([...change2.previousPatientIds], ['11111111', '22222222']);
    const p3 = { ...p2, patientId: '33333333', ...change2 };
    const back = w.buildPatientIdChangeFields(p3, '11111111');
    assert.deepStrictEqual([...back.previousPatientIds], ['22222222', '33333333']);
    assert.strictEqual(back.patientIdChangeLog.length, 3);

    // Tra cứu theo mã cũ và mã hiện hành.
    assert(w.patientMatchesId(p3, '33333333'));
    assert(w.patientMatchesId(p3, '11111111'));
    assert(w.patientMatchesId(p3, '22222222'));
    assert(!w.patientMatchesId(p3, '44444444'));

    // Trùng mã: mã cũ của hồ sơ khác (trong cache) bị chặn; hồ sơ của chính mình thì không.
    const cache = [{ id: '11111111', patientId: '33333333', previousPatientIds: ['11111111', '22222222'], name: 'A' }];
    const wc = makeContext(cache);
    assert((await wc.findPatientIdConflict('22222222', 'other')).id === '11111111');
    assert((await wc.findPatientIdConflict('11111111', 'other')).id === '11111111');
    assert.strictEqual(await wc.findPatientIdConflict('22222222', '11111111'), null);
    assert.match(wc.describePatientIdConflict(cache[0], '22222222'), /mã cũ/);

    // Trùng trên Firestore (không có trong cache): theo previousPatientIds và theo document ID.
    const remote = [{ id: '55555555', data: { patientId: '66666666', previousPatientIds: ['55555555'], name: 'B' } }];
    const wr = makeContext([], remote);
    assert((await wr.findPatientIdConflict('55555555', null)).id === '55555555');
    assert((await wr.findPatientIdConflict('66666666', null)).id === '55555555');
    assert.strictEqual(await wr.findPatientIdConflict('77777777', null), null);

    console.log('PASS: change keeps old IDs; change log; change back; search by old ID; conflict with current/old/doc ID; own record allowed.');
})().catch((err) => { console.error(err); process.exit(1); });
