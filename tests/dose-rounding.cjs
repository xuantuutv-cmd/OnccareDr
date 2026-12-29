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

// Capecitabine 1250 mg/m2 bid, BSA 1.7 -> cả ngày 4250 mg, tròn theo viên, sáng >= tối.
let r = w.computeDrugDose(d('Capecitabine', 1250, 'mg/m2 bid'), 1250, { bsa: 1.7 });
assert.strictEqual(r.dose, 4250);
assert.match(r.text, /^Capecitabine: 4250mg\/ngày = sáng (\d+)mg \+ tối (\d+)mg \(1250mg\/m2 bid\)$/);
const [, m, e] = r.text.match(/sáng (\d+)mg \+ tối (\d+)mg/).map(Number);
assert.strictEqual(m + e, 4250); assert.ok(m >= e);
// 1000 mg/m2 bid, BSA 1.63 -> 3260/ngày; kết quả là tổ hợp viên 500/150 gần nhất, lệch < 2%.
r = w.computeDrugDose(d('Capecitabine', 1000, 'mg/m2 bid'), 1000, { bsa: 1.63 });
assert.ok(Math.abs(r.dose - 3260) / 3260 < 0.02, String(r.dose));
const sp = w.splitCapecitabineDaily(3260);
for (const x of [sp.morning, sp.evening]) assert.strictEqual(x.mg, 500 * x.t500 + 150 * x.t150);
// Capecitabine 2000 mg/m2 (tổng/ngày, không bid).
r = w.computeDrugDose(d('Capecitabine', 2000), 2000, { bsa: 1.5 });
assert.strictEqual(r.dose, 3000);
// Capecitabine liều cố định giữ nguyên.
r = w.computeDrugDose(d('Capecitabine', 500, 'mg x 3 lần/ngày'), 500, { bsa: 1.5 });
assert.strictEqual(r.text, 'Capecitabine: 500mg (500mg x 3 lần/ngày)'); assert.strictEqual(r.rounded, false);

// Thuốc truyền theo bậc liều.
assert.strictEqual(w.computeDrugDose(d('Oxaliplatin', 130), 130, { bsa: 1.73 }).dose, 225);   // 224.9, bậc 5
assert.strictEqual(w.computeDrugDose(d('Irinotecan', 180), 180, { bsa: 1.73 }).dose, 310);    // 311.4, bậc 10
assert.strictEqual(w.computeDrugDose(d('Docetaxel', 75), 75, { bsa: 1.62 }).dose, 120);       // 121.5, bậc 5
assert.strictEqual(w.computeDrugDose(d('Vinorelbine', 25), 25, { bsa: 1.62 }).dose, 41);      // 40.5, bậc 1 (truyền)
assert.strictEqual(w.computeDrugDose(d('Paclitaxel', 4), 4, { bsa: 1.7 }).dose, 6.8);         // < 10 mg, bậc 0.1
assert.strictEqual(w.computeDrugDose(d('Oxaliplatin', 130), 130, { bsa: 1.73 }).text, 'Oxaliplatin: 225mg (130mg/m2)');
// Vinorelbine uống 60 mg/m2: bội số 10 mg.
assert.strictEqual(w.computeDrugDose(d('Vinorelbine', 60), 60, { bsa: 1.62 }).dose, 100);     // 97.2
// Kháng thể: tròn theo lọ nếu lệch <= 10%, nếu không theo bậc.
assert.strictEqual(w.computeDrugDose(d('Bevacizumab', 5, 'mg/kg'), 5, { weight: 62 }).dose, 300);   // 310 -> 3 lọ 100 (-3.2%)
assert.strictEqual(w.computeDrugDose(d('Trastuzumab', 6, 'mg/kg'), 6, { weight: 58 }).dose, 350);   // 348; lọ 300 lệch 13.8% -> bậc 10
assert.strictEqual(w.computeDrugDose(d('Trastuzumab', 8, 'mg/kg'), 8, { weight: 56 }).dose, 450);   // 448 -> 3 lọ 150 (+0.4%)
// Sai lệch mọi thuốc truyền theo bậc <= 5%.
for (let raw = 1; raw <= 3000; raw += 0.7) {
  const res = w.computeDrugDose(d('Oxaliplatin', raw), raw, { bsa: 1 });
  assert.ok(Math.abs(res.dose - raw) / raw <= 0.05 + 1e-9, `raw ${raw} -> ${res.dose}`);
}
// Liều cố định và mg/day giữ nguyên; tắt làm tròn thì như cũ (làm tròn mg nguyên).
assert.strictEqual(w.computeDrugDose(d('Pertuzumab', 420, 'mg'), 420, {}).dose, 420);
assert.strictEqual(w.computeDrugDose(d('Vinorelbine', 30, 'mg/day'), 30, {}).text, 'Vinorelbine: 30mg (30mg/day)');
assert.strictEqual(w.computeDrugDose(d('Oxaliplatin', 130), 130, { bsa: 1.73, round: false }).dose, 225);
assert.strictEqual(w.computeDrugDose(d('Irinotecan', 180), 180, { bsa: 1.73, round: false }).dose, 311);
assert.strictEqual(w.computeDrugDose(d('Capecitabine', 1250, 'mg/m2 bid'), 1250, { bsa: 1.7, round: false }).text, 'Capecitabine: 4250mg/ngày (1250mg/m2 bid)');
// Bật/tắt lưu trong trình duyệt, mặc định bật.
assert.strictEqual(w.isDoseRoundingOn(), true);
w.setDoseRounding(false); assert.strictEqual(w.isDoseRoundingOn(), false);
w.setDoseRounding(true); assert.strictEqual(w.isDoseRoundingOn(), true);

console.log('PASS: dose rounding (capecitabine whole-day by 500/150 tablets split morning>=evening; IV steps <=5%; mAb vial <=10%; oral vinorelbine 10 mg; fixed doses unchanged; toggle).');
