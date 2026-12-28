// Kiểm tra đọc dữ liệu OncoHub từ Firestore: tìm theo mã y tế hiện hành và mã cũ,
// chỉ điền ô trống, không đổi thông tin hành chính của hồ sơ đã có.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const start = html.indexOf("        window.ONCOHUB_COLLECTION = 'oncohubChemo';");
const end = html.indexOf('        /**\n         * Lưu riêng thông tin hành chính');
assert(start > 0 && end > start, 'Không tìm thấy khối hàm OncoHub');
const source = html.slice(start, end);

function makeElement(value = '') {
    return { value, options: [], disabled: false, classList: { add() {}, remove() {} }, innerHTML: '', focus() {} };
}

function makeContext(remoteDocs, elements) {
    const toasts = [];
    const queried = [];
    const context = {
        window: {
            showToast: (msg) => toasts.push(msg),
            getPatientPreviousIds: (p) => (p && p.previousPatientIds) || [],
            patientMatchesId: (p, c) => String(p.patientId) === String(c) || ((p && p.previousPatientIds) || []).includes(String(c))
        },
        document: { getElementById: (id) => elements[id] || null },
        cachedPatientsList: [],
        db: {},
        escapeHtml: (v) => String(v),
        collection: (_db, name) => ({ name }),
        where: (field, op, value) => ({ field, op, value }),
        query: (col, w) => ({ col, ...w }),
        getDocs: async (q) => {
            queried.push(`${q.col.name}:${q.field}${q.op}${q.value}`);
            return {
                docs: remoteDocs
                    .filter(d => (q.op === '==' ? d.data[q.field] === q.value : (d.data[q.field] || []).includes(q.value)))
                    .map(d => ({ id: d.id, data: () => d.data }))
            };
        },
        console
    };
    vm.createContext(context);
    vm.runInContext(source, context);
    return { w: context.window, toasts, queried };
}

(async () => {
    const remote = [
        { id: 'r-old', data: { medicalId: '11111111', updatedAt: '2026-10-01T00:00:00Z', name: 'Cũ' } },
        { id: 'r-new', data: { medicalId: '22222222', previousMedicalIds: ['11111111'], updatedAt: '2026-12-01T00:00:00Z', name: 'Mới' } }
    ];

    // Tìm theo cả mã cũ: gom 2 hồ sơ, không trùng lặp, mới nhất lên đầu, đúng collection.
    const { w, queried } = makeContext(remote, {});
    const found = await w.findOncoHubRecords(['11111111', '22222222', '', '11111111']);
    assert.strictEqual(found.map(r => r.id).join(','), 'r-new,r-old');
    assert(queried.every(q => q.startsWith('oncohubChemo:')));
    assert.strictEqual((await w.findOncoHubRecords([])).length, 0);
    assert.strictEqual(w.formatOncoHubDate('2027-01-15'), '15/01/2027');

    // Hồ sơ đã có: không đổi họ tên/mã; chỉ điền chiều cao/cân nặng còn trống.
    const els = {
        editDocId: makeElement('doc1'),
        npId: makeElement('22222222'),
        npName: makeElement(''),
        npGender: makeElement(''),
        npBirthYear: makeElement(''),
        npHeight: makeElement(''),
        npWeight: makeElement('60'),
        npDiagnosis: makeElement('C50.9 Ung thư vú'),
        npTNMT: makeElement('T1')
    };
    const ctx = makeContext([], els);
    ctx.w._oncohubLastRecord = { medicalId: '22222222', name: 'Tên OncoHub', gender: 'Nam', birthYear: 1960, height: 160, weight: 55, icd: 'C34.1', diagnosis: 'Phổi', tnm: { T: 'T3' } };
    ctx.w.applyOncoHubToForm();
    assert.strictEqual(els.npName.value, '');
    assert.strictEqual(els.npHeight.value, '160');
    assert.strictEqual(els.npWeight.value, '60');
    assert.strictEqual(els.npDiagnosis.value, 'C50.9 Ung thư vú');
    assert.strictEqual(els.npTNMT.value, 'T1');
    assert.match(ctx.toasts.at(-1), /Chiều cao/);

    // Hồ sơ mới: điền thông tin hành chính; mã y tế sai định dạng thì bỏ qua.
    const newEls = { ...Object.fromEntries(Object.keys(els).map(k => [k, makeElement('')])) };
    const ctx2 = makeContext([], newEls);
    ctx2.w._oncohubLastRecord = { medicalId: 'ABC', name: 'Tên OncoHub', gender: 'Nữ', birthYear: 1970 };
    ctx2.w.applyOncoHubToForm();
    assert.strictEqual(newEls.npId.value, '');
    assert.strictEqual(newEls.npName.value, 'Tên OncoHub');
    assert.strictEqual(newEls.npGender.value, 'Nữ');
    assert.strictEqual(newEls.npBirthYear.value, '1970');

    // Phân loại đồng bộ: cũ đổi mã -> cập nhật; mới -> tạo; trùng tên/giới/năm sinh -> gợi ý cùng người.
    const patients = [
        { id: '11111111', patientId: '11111111', name: 'Nguyễn  Văn A', gender: 'Nam', birthYear: 1960, height: '160', weight: '55', diagnosis: 'C50.9 Ung thư vú' },
        { id: '33333333', patientId: '44444444', previousPatientIds: ['33333333'], name: 'Trần Thị B', gender: 'Nữ', birthYear: 1970 },
        { id: '55555555', patientId: '55555555', name: 'Lê Văn C', gender: 'Nam', birthYear: 1950 }
    ];
    const recs = [
        { id: 'rec_1', medicalId: '22222222', previousMedicalIds: ['11111111'], name: 'nguyễn văn a', gender: 'Nam', birthYear: 1960, height: 162, weight: 55, updatedAt: 't1' },
        { id: 'rec_2', medicalId: '33333333', name: 'Trần Thị B', gender: 'Nữ', birthYear: 1970, updatedAt: 't1' },
        { id: 'rec_3', medicalId: '66666666', name: 'Lê Văn C', gender: 'Nam', birthYear: 1950, updatedAt: 't1' },
        { id: 'rec_4', medicalId: '77777777', name: 'Phạm D', gender: 'Nữ', birthYear: 1980, updatedAt: 't1' },
        { id: 'rec_5', medicalId: '55555555', name: 'Lê Văn C', gender: 'Nam', birthYear: 1950, updatedAt: 't1' }
    ];
    const sync = makeContext([], {}).w;
    const items = sync.classifyOncoHubRecords(recs, patients, {});
    const byRec = Object.fromEntries(items.map(i => [i.rec.id, i]));
    // rec_1: khớp qua mã cũ; đổi mã + chiều cao; họ tên chỉ khác hoa thường/khoảng trắng -> không đổi; chẩn đoán đã có -> không đổi.
    assert.strictEqual(byRec.rec_1.status, 'update');
    assert.strictEqual(byRec.rec_1.patient.id, '11111111');
    assert.strictEqual(byRec.rec_1.changes.map(c => c.field).join(','), 'patientId,height');
    // rec_2: OncoHub còn dùng mã mà OncoCare đã đổi đi -> không quay về mã cũ, không có gì để cập nhật.
    assert(!byRec.rec_2);
    // rec_3: mã khác hẳn nhưng cùng họ tên/giới/năm sinh -> bệnh nhân mới, có gợi ý cùng người.
    assert.strictEqual(byRec.rec_3.status, 'new');
    assert.strictEqual(byRec.rec_3.suspect.id, '55555555');
    assert.strictEqual(byRec.rec_3.suspectChanges[0].field, 'patientId');
    // rec_4: bệnh nhân mới hoàn toàn.
    assert.strictEqual(byRec.rec_4.status, 'new');
    assert.strictEqual(byRec.rec_4.suspect, null);
    // rec_5: giống hệt -> không hiện.
    assert(!byRec.rec_5);
    // Bỏ qua: không hiện lại cho đến khi OncoHub gửi bản mới hơn.
    assert(!sync.classifyOncoHubRecords([recs[3]], patients, { rec_4: 't1' }).length);
    assert.strictEqual(sync.classifyOncoHubRecords([{ ...recs[3], updatedAt: 't2' }], patients, { rec_4: 't1' }).length, 1);

    // Liều tích lũy + độc tính: đề xuất cập nhật; ghép không ghi đè; sau khi áp dụng thì không còn khác biệt.
    const cp = { id: '88888888', patientId: '88888888', name: 'BN thử', gender: 'Nam', birthYear: 1960,
        toxicityAssessments: [{ date: '2026-12-01', items: [{ organ: 'Buồn nôn', grade: 2 }] }] };
    const crec = { id: 'rec_9', medicalId: '88888888', name: 'BN thử', gender: 'Nam', birthYear: 1960, updatedAt: 't9',
        cumulativeDoses: [{ drug: 'Oxaliplatin', total: 680, unit: 'mg' }, { drug: 'Capecitabine', total: 0, unit: 'mg' }],
        toxicity: [
            { date: '2026-12-01', cycleNumber: 2, items: [{ term: 'buồn nôn', grade: 3 }, { term: 'Giảm bạch cầu hạt (ANC)', grade: 2 }] },
            { date: '2026-12-15', cycleNumber: null, items: [{ term: 'Tiêu chảy', grade: 1 }, { term: 'Lỗi', grade: 9 }] }
        ] };
    const cch = sync.diffOncoHubWithPatient(crec, cp);
    assert.strictEqual(cch.map(c => c.field).join(','), 'oncohubCumulativeDoses,toxicityAssessments');
    assert.strictEqual(cch[1].count, 2); // buồn nôn cùng ngày đã có -> không thêm; độ 9 bị bỏ
    assert.strictEqual(sync.normalizeOncoHubCumulative(crec.cumulativeDoses).length, 1); // bỏ thuốc tổng 0
    const added = sync.newOncoHubToxicityItems(crec, cp);
    const merged = sync.mergeOncoHubToxicity(cp.toxicityAssessments, added);
    assert.strictEqual(merged.length, 2);
    assert.strictEqual(merged[0].items.length, 2);
    assert.strictEqual(merged[0].items[0].grade, 2); // mục OncoCare giữ nguyên độ 2
    assert.strictEqual(merged[1].source, 'oncohub');
    assert.strictEqual(cp.toxicityAssessments[0].items.length, 1); // không sửa mảng gốc
    const applied = { ...cp, toxicityAssessments: merged, oncohubCumulativeDoses: sync.normalizeOncoHubCumulative(crec.cumulativeDoses) };
    assert.strictEqual(sync.diffOncoHubWithPatient(crec, applied).length, 0);
    assert.strictEqual(sync.CUMULATIVE_DOSE_LIMITS.find(l => l.match.test('Oxaliplatin')).limit, 780);
    assert.strictEqual(sync.CUMULATIVE_DOSE_LIMITS.find(l => l.match.test('Doxorubicin')).limit, 550);

    // 0.5.36: perM2/percent giữ nguyên, nhắc nhở, marker thêm không ghi đè, tên chuẩn hóa.
    const n36 = sync.normalizeOncoHubCumulative([{ drug: 'Oxaliplatin', total: 1300, unit: 'mg', perM2: 702, priorPerM2: 85, limitPerM2: 780, percent: 90 }]);
    assert.strictEqual(n36[0].perM2, 702); assert.strictEqual(n36[0].percent, 90); assert.strictEqual(n36[0].priorPerM2, 85);
    assert.strictEqual(sync.normalizeOncoHubAlerts([{ level: 'stop', text: ' Ngừng ' }, { level: 'x', text: 'Hỏi tê bì' }, { text: '' }]).map(a => a.level + ':' + a.text).join(','), 'stop:Ngừng,warn:Hỏi tê bì');
    const mp = { ...applied, markers: [{ type: 'CEA', value: '4.00', date: '2026-11-01' }] };
    const mrec = { ...crec, cumulativeAlerts: [{ level: 'warn', text: 'Hỏi tê bì' }], markers: [
        { date: '2026-11-01', name: 'CEA', value: 9, unit: 'ng/mL', upperLimit: 5, high: true },
        { date: '2026-12-01', name: 'CEA', value: 6.5, unit: 'ng/mL', upperLimit: 5, high: true },
        { date: '2026-12-01', name: 'CA-125', value: 0.5, unit: 'U/mL', upperLimit: 35, sign: '<' },
        { date: 'sai', name: 'PSA', value: 1 } ] };
    const mch = sync.diffOncoHubWithPatient(mrec, mp);
    assert.strictEqual(mch.map(c => c.field).join(','), 'oncohubCumulativeAlerts,markers');
    const mk = sync.newOncoHubMarkers(mrec, mp);
    assert.strictEqual(mk.length, 2);
    assert.strictEqual(mk[1].type, 'CA 125'); assert.strictEqual(mk[1].sign, '<'); assert.strictEqual(mk[1].value, '0.50');
    const mergedMk = sync.mergeOncoHubMarkers(mp.markers, mk);
    assert.strictEqual(mergedMk[0].value, '4.00'); // giá trị OncoCare cùng ngày giữ nguyên
    assert.strictEqual(sync.diffOncoHubWithPatient(mrec, { ...mp, markers: mergedMk, oncohubCumulativeAlerts: sync.normalizeOncoHubAlerts(mrec.cumulativeAlerts) }).length, 0);

    console.log('PASS: OncoHub 0.5.36 perM2/alerts/markers merge; cumulative doses + toxicity merge (no overwrite, dedupe per day, invalid grade skipped, idempotent); sync classify (update via old ID, no revert to old ID, suspect same person, new, unchanged hidden, ignore until newer); OncoHub lookup by current/old ID; dedupe and newest first; fill empty fields only; existing admin info untouched.');
})().catch((err) => { console.error(err); process.exit(1); });
