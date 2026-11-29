const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync('index.html', 'utf8');

// OC-01: save flow must not recalculate after reading the actual dose.
const addStart = html.indexOf('window.addNewCycleFromForm =');
const addEnd = html.indexOf('window.handlePatientFormSubmit =', addStart);
const addSection = html.slice(addStart, addEnd > addStart ? addEnd : addStart + 12000);
assert.ok(addSection.includes('let doseInput = document.getElementById(\'npDoseInput\').value'));
assert.ok(!/let doseInput[\s\S]{0,500}calculateBSAandDoses\(\)/.test(addSection));
assert.ok(addSection.includes('doseInput: isPostponed ? undefined : doseInput'));

// OC-02/03: TNM cleanup is idempotent and preserves a standalone manual stage.
const tnmStart = html.indexOf('window.stripTnmSuffix =');
const tnmEnd = html.indexOf('window.handleProtocolWeekChange =', tnmStart);
const tnmCode = html.slice(tnmStart, tnmEnd);
const fields = {};
const element = id => fields[id] ||= { value: '', textContent: '—', disabled: false,
  set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html || ''; } };
const context = { window: {}, document: { getElementById: element } };
require('node:vm').createContext(context);
require('node:vm').runInContext(tnmCode, context);
assert.equal(context.window.stripTnmSuffix('Ung thư vú - cT1 N0 M0 - Giai đoạn IIA'), 'Ung thư vú');
assert.equal(context.window.stripTnmSuffix('Ung thư vú - Giai đoạn IIA'), 'Ung thư vú - Giai đoạn IIA');
element('npDiagnosis').value = 'Ung thư vú - cT1 N0 M0 - Giai đoạn IIA';
 element('npTNMPrefix').value = 'c'; element('npTNMT').value = 'T1'; element('npTNMN').value = 'N0'; element('npTNMM').value = 'M0'; element('npTNMStage').textContent = 'IIA';
for (let i = 0; i < 100; i++) context.window.syncDiagnosisWithTNM();
assert.equal(element('npDiagnosis').value, 'Ung thư vú - cT1N0M0 - Giai đoạn IIA');

// OC-17/OC-08: targeted source guards remain present.
assert.ok(html.includes('let unsubscribePatientsRealtime = null;'));
assert.ok(html.includes('stopPatientsRealtimeListener({ clearState: true });'));
assert.ok(!html.includes('const targetSnapshot = await getDoc(targetRef);'));
assert.ok(tnmCode.includes('replaceChildren'));
assert.ok(html.includes('const batch = writeBatch(db);'));
assert.ok(html.includes('batch.commit();'));
console.log('PASS: actual-dose preservation; idempotent TNM; manual stage preservation; listener lifecycle; atomic audit write; safe TNM options; redundant user read removed.');
// XSS regression: option values are assigned through textContent, never HTML interpolation.
assert.ok(!/function tnmOptionList[\s\S]{0,900}innerHTML\s*=/.test(html));
assert.ok(html.includes("markerSelect.replaceChildren();"));
assert.ok(!/markerSelect\.innerHTML\s*=/.test(html));
assert.ok(html.includes("window._capturePatientWriteContext = function()"));
assert.ok(html.includes("window._verifyPatientWriteContext = function("));
assert.ok(html.includes("const writeContext = options.writeContext || window._capturePatientWriteContext?.();"));
assert.ok(html.includes("const writeContext = window._capturePatientWriteContext?.();"));
assert.ok(html.includes("const baseDiag = window.stripTnmSuffix ? window.stripTnmSuffix(diag) : diag;"));
assert.ok(html.includes("const generatedStart = new RegExp"));
assert.ok(html.includes("(?:T|N|M)(?:x|is|[0-4][a-z0-9]*)?"));
assert.ok(html.includes("return match ? String(text).trim().slice(0, match.index).trim()"));
assert.ok(!html.includes("let previous = '';"));
assert.ok(html.includes("T(?:x|is|0|[1-4][a-z0-9]*)"));
assert.ok(/colorectal: \{[^\n]*N: \[[^\]]*Nx/.test(html));
assert.ok(/gastric: \{[^\n]*M: \[[^\]]*Mx/.test(html));
assert.ok(/breast: \{[^\n]*N: \[[^\]]*Nx/.test(html));
assert.ok(/liver: \{[^\n]*M: \[[^\]]*Mx/.test(html));
assert.ok(html.includes("if (M !== 'M0') return '';"));
