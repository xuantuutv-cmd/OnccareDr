const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
const start = html.indexOf('        /* ===== Làm tròn liều hóa trị =====');
const end = html.indexOf('        window.calculateBSAandDoses = function() {');
assert.ok(start > 0 && end > start, 'dose rounding block not found');
const store = {};
const ctx = { window: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, escapeHtml: s => String(s), document: { getElementById: () => null } };
vm.createContext(ctx);
vm.runInContext(html.slice(start, end), ctx);
const w = ctx.window;
const d = (drug, std, unit = 'mg/m2') => ({ drug, std, unit });

const t = (drug, std, opts, unit) => w.computeDrugDose(d(drug, std, unit), std, opts);

// Capecitabine: chỉ có viên 500 mg -> tổng cả ngày là bội số 500, chia sáng >= tối.
let r = t('Capecitabine', 1000, { bsa: 1.69 }, 'mg/m2 bid');      // 3380/ngày
assert.strictEqual(r.text, 'Capecitabine: 3500mg/ngày = sáng 2000mg + tối 1500mg (1000mg/m2 bid)');
assert.match(r.note, /Sáng 4 viên 500; tối 3 viên 500/);
r = t('Capecitabine', 1250, { bsa: 1.7 }, 'mg/m2 bid');           // 4250: hòa -> chọn liều chia đều
assert.strictEqual(r.dose, 4000);
assert.strictEqual(t('Capecitabine', 2000, { bsa: 1.5 }).dose, 3000); // 2000 mg/m2/ngày
for (let bsa = 1.2; bsa <= 2.3; bsa += 0.01) {
  const x = t('Capecitabine', 1000, { bsa }, 'mg/m2 bid');
  assert.strictEqual(x.dose % 500, 0);
  const [, m, e] = x.text.match(/sáng (\d+)mg \+ tối (\d+)mg/).map(Number);
  assert.ok(m >= e && m - e <= 500 && m + e === x.dose);
  assert.ok(Math.abs(x.dose - 2000 * bsa) <= 250 + 1e-9);
}
r = t('Capecitabine', 500, {}, 'mg x 3 lần/ngày');
assert.strictEqual(r.text, 'Capecitabine: 500mg (500mg x 3 lần/ngày)'); assert.strictEqual(r.rounded, false);

// Thuốc truyền: tròn số lọ có sẵn nếu lệch <= 5%.
assert.strictEqual(t('Oxaliplatin', 85, { bsa: 1.2 }).dose, 100);       // 102 -> 1 lọ 100
assert.strictEqual(t('Oxaliplatin', 130, { bsa: 1.55 }).dose, 200);     // 201.5 -> 2 lọ 100
assert.strictEqual(t('Docetaxel', 75, { bsa: 1.62 }).dose, 120);        // 80 + 2x20
assert.strictEqual(t('Paclitaxel', 175, { bsa: 1.7 }).dose, 300);       // 1 lọ 300
assert.strictEqual(t('Epirubicin', 90, { bsa: 1.62 }).dose, 150);       // 3 lọ 50
assert.strictEqual(t('Doxorubicin', 60, { bsa: 1.62 }).dose, 100);      // 2 lọ 50
assert.strictEqual(t('Cyclophosphamide', 600, { bsa: 1.62 }).dose, 1000);
// Không có tổ hợp lọ trong 5%: theo bậc liều và gợi ý lọ cần pha.
r = t('Oxaliplatin', 130, { bsa: 1.69 });                               // 219.7
assert.strictEqual(r.text, 'Oxaliplatin: 220mg (130mg/m2)');
assert.match(r.note, /pha 2 lọ 100 \+ 1 lọ 50 \(dư 30 mg\)/);
r = t('Paclitaxel', 80, { bsa: 1.7 });                                  // tuần: 136
assert.strictEqual(r.dose, 135); assert.match(r.note, /pha 1 lọ 300/);
assert.strictEqual(t('Paclitaxel', 4, { bsa: 1.7 }).dose, 6.8);         // < 10 mg, bậc 0.1
// Vinorelbine uống: viên 20 và 80 mg. Truyền: theo bậc.
r = t('Vinorelbine', 60, { bsa: 1.62 });
assert.strictEqual(r.dose, 100); assert.match(r.note, /1 viên 80 \+ 1 viên 20/);
for (let bsa = 1.2; bsa <= 2.3; bsa += 0.01) assert.strictEqual(t('Vinorelbine', 80, { bsa }).dose % 20, 0);
assert.strictEqual(t('Vinorelbine', 25, { bsa: 1.62 }).dose, 41);
// Kháng thể: tròn lọ nếu lệch <= 10%.
assert.strictEqual(t('Bevacizumab', 5, { weight: 62 }, 'mg/kg').dose, 300);   // 310 -> 3 lọ 100
assert.strictEqual(t('Trastuzumab', 8, { weight: 56 }, 'mg/kg').dose, 450);   // 448 -> 3 lọ 150
r = t('Trastuzumab', 6, { weight: 58 }, 'mg/kg');                            // 348: 300 lệch 13.8%
assert.strictEqual(r.dose, 350); assert.match(r.note, /pha 3 lọ 150/);
// Mọi thuốc truyền: lệch <= 5% (kháng thể <= 10%).
for (const drug of ['Oxaliplatin', 'Irinotecan', 'Docetaxel', 'Paclitaxel', 'Epirubicin', 'Doxorubicin', 'Cisplatin', 'Cyclophosphamide', 'Gemcitabine']) {
  for (let raw = 1; raw <= 2500; raw += 1.3) {
    const x = t(drug, raw, { bsa: 1 });
    assert.ok(Math.abs(x.dose - raw) / raw <= 0.05 + 1e-9, `${drug} ${raw} -> ${x.dose}`);
  }
}
// Liều cố định giữ nguyên; tắt làm tròn như cũ.
assert.strictEqual(t('Pertuzumab', 420, {}, 'mg').dose, 420);
assert.strictEqual(t('Vinorelbine', 30, {}, 'mg/day').text, 'Vinorelbine: 30mg (30mg/day)');
assert.strictEqual(t('Irinotecan', 180, { bsa: 1.73, round: false }).dose, 311);
assert.strictEqual(t('Capecitabine', 1250, { bsa: 1.7, round: false }, 'mg/m2 bid').text, 'Capecitabine: 4250mg/ngày (1250mg/m2 bid)');
// Bật/tắt lưu trong trình duyệt, mặc định bật.
assert.strictEqual(w.isDoseRoundingOn(), true);
w.setDoseRounding(false); assert.strictEqual(w.isDoseRoundingOn(), false);
w.setDoseRounding(true); assert.strictEqual(w.isDoseRoundingOn(), true);

console.log('PASS: dose rounding by hospital formulary (capecitabine whole-day 500 mg tablets split morning>=evening; vial rounding <=5%/mAb <=10% else step + vial plan; oral vinorelbine 20/80; fixed doses unchanged; toggle).');
