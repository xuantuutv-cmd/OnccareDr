import assert from 'assert';
import { extractFilteredToxicityEvents as extract } from '../components/toxicity/toxicityStatsHelper.js';

const patients = [{
  id: 'p1', patientId: '11111111', name: 'BN thử', protocol: 'CapeOx',
  toxicityAssessments: [
    { date: '2026-12-01', items: [{ organ: 'Buồn nôn', grade: 2 }, { organ: 'Lỗi', grade: 9 }, { organ: 'Lỗi 2', grade: 2.5 }] },
    { date: '2026-12-01', items: [{ organ: 'Tiêu chảy', grade: 3 }] },  // cùng ngày, không recordedAt
    { date: '01/12/2026', items: [{ organ: 'Mệt', grade: 1 }] }         // ngày sai định dạng
  ]
}];

// Không lọc ngày: bỏ độ 9 và 2.5; hai lần cùng ngày được đếm riêng; ngày sai dạng vẫn tính.
let r = extract(patients, {});
assert.deepStrictEqual(r.events.map(e => e.organ), ['Buồn nôn', 'Tiêu chảy', 'Mệt']);
assert.strictEqual(r.assessmentsCount, 3);
assert.strictEqual(r.patientsCount, 1);

// Có lọc ngày: ngày sai dạng bị loại.
r = extract(patients, { startDate: '2026-11-01', endDate: '2026-12-31' });
assert.deepStrictEqual(r.events.map(e => e.organ), ['Buồn nôn', 'Tiêu chảy']);
assert.strictEqual(r.assessmentsCount, 2);

console.log('PASS: toxicity stats (CTCAE 1-5 only, same-day assessments counted separately, invalid dates excluded from date filter).');
