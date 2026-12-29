const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
const start = html.indexOf('        window.MARKER_REFERENCE = {');
const end = html.indexOf('        window.renderMarkerChart = function() {', start);
assert.ok(start > 0 && end > start);
const ctx = { window: {}, escapeHtml: s => String(s), formatDisplayDate: d => d.split('-').reverse().join('/') };
vm.createContext(ctx);
vm.runInContext(html.slice(start, end), ctx);
const w = ctx.window;

// 1 lần đo: có thẻ + bảng, không vẽ hình.
let out = w.buildMarkerCardsHtml([{ type: 'CEA', value: '3.20', date: '2026-10-01' }]);
assert.match(out, /<strong>CEA<\/strong><span>Bình thường ≤ 5 ng\/mL<\/span>/);
assert.doesNotMatch(out, /<svg/);

// Nhiều marker: mỗi marker một thẻ, theo thứ tự chuẩn; mới nhất ở trên; vượt ngưỡng tô đỏ; dấu "<" giữ nguyên.
out = w.buildMarkerCardsHtml([
  { type: 'CA 19-9', value: '40', date: '2026-11-01' },
  { type: 'CEA', value: '4.00', date: '2026-10-01' },
  { type: 'CEA', value: '9.50', date: '2026-12-01', unit: 'ng/mL', upperLimit: 5 },
  { type: 'CA-125', value: '0.50', date: '2026-12-01', sign: '<' },
  { type: 'CA 125', value: '12', date: '2026-11-01' },
  { type: 'CEA', value: 'abc', date: '2026-09-01' }
]);
const order = [...out.matchAll(/<strong>([^<]+)<\/strong>/g)].map(m => m[1]);
assert.deepStrictEqual(order, ['CEA', 'CA 19-9', 'CA 125']);
const cea = out.split('<div class="mk-card">')[1];
assert.ok(cea.indexOf('01/12/2026') < cea.indexOf('01/10/2026'), 'mới nhất trước');
assert.match(cea, /<td class="high">9.5<\/td>/);
assert.match(cea, /<td class="">4<\/td>/);
assert.match(cea, /<svg class="mk-trend"/);
assert.strictEqual((cea.match(/<circle/g) || []).length, 2); // giá trị "abc" bị bỏ
assert.strictEqual((cea.match(/class="high"\/>/g) || []).length, 1);
assert.match(out, /<td class="">&lt;0.5<\/td>|<td class="">\<0.5<\/td>/);

// SVG: đáy = 0, đỉnh = max(ngưỡng, giá trị) x 1,1; vạch ngưỡng ở đúng chỗ.
const svg = w.markerTrendSvg([0, 10], 5);
const max = 11, y = v => (44 - v / max * 44).toFixed(1);
assert.match(svg, new RegExp(`<line class="mk-uln" x1="0" x2="180" y1="${y(5)}" y2="${y(5)}"/>`));
assert.match(svg, new RegExp(`M0.0,${y(0)} L180.0,${y(10)}`));
assert.strictEqual(w.markerTrendSvg([3], 5), '');
assert.strictEqual(w.buildMarkerCardsHtml([]), '');
console.log('PASS: marker cards (OncoHub style: one card per marker, ULN dashed line, high points red, newest first, sign kept, >=2 points to draw).');
