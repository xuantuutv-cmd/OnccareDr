const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
const start = html.indexOf('        window.CUMULATIVE_DOSE_LIMITS = [');
const end = html.indexOf('        window.diffOncoHubWithPatient = function', start);
assert.ok(start > 0 && end > start);
const els = { detCumulativeBox: { classList: { add() {}, remove() {} } }, detCumulative: { innerHTML: '' } };
const ctx = { window: {}, escapeHtml: s => String(s), document: { getElementById: id => els[id] } };
vm.createContext(ctx);
vm.runInContext('const oncohubNorm = (v) => String(v ?? "").trim().toLowerCase();\n' + html.slice(start, end), ctx);
const show = (d) => { ctx.window.renderCumulativeDoses({ oncohubCumulativeDoses: [d] }); return els.detCumulative.innerHTML.replace(/\s+/g, ' '); };

let out = show({ drug: 'Oxaliplatin', total: 1084, unit: 'mg', perM2: 779, limitPerM2: 780, percent: 100 });
assert.match(out, /99% ngưỡng tham khảo 780/); assert.match(out, /gần ngưỡng/); assert.doesNotMatch(out, /vượt/);
out = show({ drug: 'Oxaliplatin', total: 1100, unit: 'mg', perM2: 780, limitPerM2: 780, percent: 100 });
assert.match(out, /100% .*đã đạt ngưỡng/);
out = show({ drug: 'Oxaliplatin', total: 1200, unit: 'mg', perM2: 800, limitPerM2: 780, percent: 103 });
assert.match(out, /103% .*đã vượt ngưỡng/);
out = show({ drug: 'Epirubicin', total: 300, unit: 'mg', perM2: 180, limitPerM2: 900, percent: 20 });
assert.match(out, /20% ngưỡng/); assert.doesNotMatch(out, /gần|vượt|đạt ngưỡng/);
out = show({ drug: 'Doxorubicin', total: 400, unit: 'mg' });   // chưa có perM2: chỉ tổng mg
assert.doesNotMatch(out, /ngưỡng tham khảo \d/);
console.log('PASS: cumulative display (99.9% not shown as exceeded, reached/exceeded labels, no threshold without perM2).');
