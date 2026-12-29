const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
// Mọi hàm được gọi trong renderHistoryTimeline phải có định nghĩa trong index.html.
const start = html.indexOf('        function formatHistoryTimestamp(isoString) {');
assert.ok(start > 0, 'formatHistoryTimestamp must be defined in index.html');
const end = html.indexOf('        window.renderHistoryTimeline = ', start);
const ctx = {}; vm.createContext(ctx);
vm.runInContext(html.slice(start, end) + '\nthis.f = formatHistoryTimestamp;', ctx);
const d = new Date(2026, 11, 29, 8, 5);
assert.strictEqual(ctx.f(d.toISOString()), '08:05 - 29/12/2026');
assert.strictEqual(ctx.f(''), 'N/A');
assert.strictEqual(ctx.f('không phải ngày'), 'không phải ngày');
console.log('PASS: history timeline timestamp formatter defined and formats HH:mm - dd/MM/yyyy.');
