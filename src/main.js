import { PDFDocument, PDFName, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import formB64 from '../assets/CIT50_form.pdf';
import fontB64 from '../assets/Sarabun-Regular.ttf';
import FM from '../assets/fieldmap.json';

/* =============== ตัวช่วย =============== */
const N = x => { const v = parseFloat(String(x ?? '').replace(/,/g, '')); return isFinite(v) ? v : 0; };
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (n, dash = true) => { n = +n || 0; if (dash && Math.abs(n) < 0.005) return '-'; const s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return n < 0 ? '(' + s + ')' : s; };
const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;
function tinOK(t) { t = String(t || '').replace(/\D/g, ''); if (t.length !== 13) return false; let s = 0; for (let i = 0; i < 12; i++) s += (+t[i]) * (13 - i); return (11 - s % 11) % 10 === +t[12]; }
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

/* =============== โครงรายการตามแบบ ภ.ง.ด.50 ฉบับทางการ (ธ.ค. 2566) =============== */
const rows = {};
const IN = (k, label, o = {}) => ({ k, label, in: true, ...o });
const F = (k, label, f, o = {}) => ({ k, label, f, calc: true, ...o });
const V = (sh, k, col) => val(sh, k, col);

rows.s3 = [
  IN('1', 'สินค้าคงเหลือ ณ วันเริ่มรอบระยะเวลาบัญชี'),
  IN('2', 'ซื้อสินค้า'),
  F('3', 'ต้นทุนผลิต/ต้นทุนการให้บริการ (จากรายการที่ 4 ข้อ 17)', c => V('s4', '17', c)),
  IN('4', 'ค่าแห่งกู๊ดวิลล์ ค่าแห่งลิขสิทธิ์ หรือสิทธิอย่างอื่น'),
  IN('5', 'ค่าใช้จ่ายอื่นๆ ในการซื้อสินค้า'),
  F('6', 'รวม 3. ถึง 5.', c => V('s3', '3', c) + V('s3', '4', c) + V('s3', '5', c)),
  F('7', 'รวม (1. + 2. + 6.)', c => V('s3', '1', c) + V('s3', '2', c) + V('s3', '6', c)),
  IN('8', 'หัก สินค้าคงเหลือ ณ วันสุดท้ายของรอบระยะเวลาบัญชี'),
  F('9', 'ต้นทุนขายหรือรายจ่ายเพื่อคำนวณกำไรขั้นต้น (7. - 8.)', c => V('s3', '7', c) - V('s3', '8', c), { bold: true }),
];
rows.s4 = [
  IN('1', 'วัตถุดิบ และวัสดุคงเหลือ ณ วันเริ่มรอบระยะเวลาบัญชี'),
  IN('2', 'ซื้อวัตถุดิบ และวัสดุ'),
  IN('3', 'ค่าใช้จ่ายอื่นๆ ในการซื้อวัตถุดิบ และวัสดุ'),
  F('4', 'รวม 1. ถึง 3.', c => V('s4', '1', c) + V('s4', '2', c) + V('s4', '3', c)),
  IN('5', 'หัก วัตถุดิบ และวัสดุคงเหลือ ณ วันสุดท้ายของรอบระยะเวลาบัญชี'),
  F('6', 'ต้นทุนวัตถุดิบ และวัสดุใช้ไป (4. - 5.)', c => V('s4', '4', c) - V('s4', '5', c)),
  IN('7', 'งานระหว่างทำ หรือสินค้าระหว่างผลิตคงเหลือ ณ วันเริ่มรอบระยะเวลาบัญชี'),
  IN('8', 'เงินเดือน และค่าจ้างแรงงาน'),
  IN('9', 'ค่าแห่งกู๊ดวิลล์ ค่าแห่งลิขสิทธิ์ หรือสิทธิอย่างอื่น'),
  IN('10', 'ค่าเชื้อเพลิงหรือพลังงาน'),
  IN('11', 'ค่าภาชนะบรรจุ ค่าหีบห่อ'),
  IN('12', 'ค่าสึกหรอและค่าเสื่อมราคา'),
  IN('13', 'ค่าใช้จ่ายในการผลิต/การให้บริการ อื่นๆ'),
  F('14', 'รวม 8. ถึง 13.', c => [8, 9, 10, 11, 12, 13].reduce((a, k) => a + V('s4', String(k), c), 0)),
  F('15', 'รวม (6. + 7. + 14.)', c => V('s4', '6', c) + V('s4', '7', c) + V('s4', '14', c)),
  IN('16', 'หัก งานระหว่างทำ หรือสินค้าระหว่างผลิตคงเหลือ ณ วันสุดท้ายของรอบระยะเวลาบัญชี'),
  F('17', 'ต้นทุนผลิต/ต้นทุนการให้บริการ (15. - 16.)', c => V('s4', '15', c) - V('s4', '16', c), { bold: true }),
];
rows.s5 = [
  IN('1', 'กำไรจากการจำหน่ายทรัพย์สิน'), IN('2', 'กำไรจากอัตราแลกเปลี่ยนเงินตรา'), IN('3', 'ดอกเบี้ยรับ'),
  IN('4', 'เงินปันผลหรือส่วนแบ่งกำไร'), IN('5', 'เงินชดเชยค่าภาษีอากร'), IN('6', 'รายได้อื่นที่นอกเหนือจาก 1. ถึง 5.'),
  F('7', 'รวม 1. ถึง 6.', c => [1, 2, 3, 4, 5, 6].reduce((a, k) => a + V('s5', String(k), c), 0), { bold: true }),
];
rows.s6 = [
  IN('1', 'ขาดทุนจากการจำหน่ายทรัพย์สิน'), IN('2', 'ขาดทุนจากอัตราแลกเปลี่ยนเงินตรา'), IN('3', 'ต้นทุนทางการเงิน'),
  IN('4', 'รายจ่ายอื่นที่นอกเหนือจาก 1. ถึง 3.'),
  F('5', 'รวม 1. ถึง 4.', c => [1, 2, 3, 4].reduce((a, k) => a + V('s6', String(k), c), 0), { bold: true }),
];
const s7n = ['รายจ่ายเกี่ยวกับพนักงาน', 'ค่าตอบแทนกรรมการ', 'ค่าไฟฟ้า ค่าประปา ค่าโทรศัพท์', 'ค่าพาหนะ รายจ่ายในการเดินทาง ค่าที่พัก', 'ค่าระวาง ค่าขนส่ง', 'ค่าเช่า', 'ค่าซ่อมแซม', 'ค่ารับรอง', 'ค่านายหน้า ค่าโฆษณา ค่าส่งเสริมการขาย', 'ค่าภาษีธุรกิจเฉพาะ (รวมรายได้ส่วนท้องถิ่น)', 'ค่าภาษีอากรอื่นๆ', 'ต้นทุนทางการเงิน', 'ค่าทำบัญชี', 'ค่าสอบบัญชี', 'เงินที่บริจาคแก่พรรคการเมือง', 'รายจ่ายเพื่อการกุศลสาธารณะฯ', 'รายจ่ายเพื่อการศึกษาหรือเพื่อการกีฬา', 'ค่าธรรมเนียมในการให้คำแนะนำและปรึกษา', 'ค่าธรรมเนียมอื่นๆ', 'หนี้สูญ', 'ค่าสึกหรอและค่าเสื่อมราคาของทรัพย์สิน', 'รายจ่ายอื่นที่นอกเหนือจาก 1. ถึง 21.', 'รายจ่ายอื่นหักได้ 2 เท่าไม่เกินร้อยละ 10 ของกำไรสุทธิ'];
rows.s7 = s7n.map((n, i) => IN(String(i + 1), n)).concat([
  F('24', 'รวม 1. ถึง 23.', c => s7n.reduce((a, _, i) => a + V('s7', String(i + 1), c), 0), { bold: true })]);
rows.s8 = [
  IN('1', 'ภาษีเงินได้บริษัทหรือห้างหุ้นส่วนนิติบุคคล'), IN('2', 'ค่ารับรอง'), IN('3', 'หนี้สูญ'), IN('4', 'เงินสำรอง'),
  F('5', 'รายจ่ายตามรายการที่ 7 ข้อ 23 (ดึงจากรายการที่ 7 อัตโนมัติ)', c => V('s7', '23', c)),
  IN('6', 'รายจ่ายที่ไม่ให้ถือเป็นรายจ่ายฯ อื่นๆ'),
  F('7', 'รวม 1. ถึง 6.', c => [1, 2, 3, 4, 5, 6].reduce((a, k) => a + V('s8', String(k), c), 0), { bold: true }),
];
rows.s2 = [
  IN('1', 'รายได้โดยตรงจากการประกอบกิจการ'),
  F('2', 'หัก ต้นทุนขายหรือรายจ่ายเพื่อคำนวณกำไรขั้นต้น (จากรายการที่ 3 ข้อ 9)', c => V('s3', '9', c)),
  F('3', 'กำไรขั้นต้น / ขาดทุนขั้นต้น (1. - 2.)', c => V('s2', '1', c) - V('s2', '2', c)),
  F('4', 'บวก รายได้อื่น (จากรายการที่ 5 ข้อ 7)', c => V('s5', '7', c)),
  F('5', 'รวม (3. + 4.)', c => V('s2', '3', c) + V('s2', '4', c)),
  F('6', 'หัก รายจ่ายอื่น (จากรายการที่ 6 ข้อ 5)', c => V('s6', '5', c)),
  F('7', 'รวม (5. - 6.)', c => V('s2', '5', c) - V('s2', '6', c)),
  F('8', 'หัก รายจ่ายในการขายและบริหาร (จากรายการที่ 7 ข้อ 24)', c => V('s7', '24', c)),
  F('9', 'กำไรสุทธิ / ขาดทุนสุทธิ ตามบัญชีกำไรขาดทุน (7. - 8.)', c => V('s2', '7', c) - V('s2', '8', c), { bold: true }),
  IN('10', 'บวก รายได้ที่ให้ถือเป็นรายได้ตามประมวลรัษฎากร'),
  F('11', 'บวก รายจ่ายที่ไม่ให้ถือเป็นรายจ่ายตามประมวลรัษฎากร (จากรายการที่ 8 ข้อ 7)', c => V('s8', '7', c)),
  F('12', 'รวม (9. + 10. + 11.)', c => V('s2', '9', c) + V('s2', '10', c) + V('s2', '11', c)),
  IN('13', 'หัก รายได้ที่ได้รับการยกเว้นภาษีเงินได้ หรือรายจ่ายที่มีสิทธิหักได้เพิ่มขึ้น (จากใบแนบรายได้ที่ได้รับการยกเว้นฯ ข้อ 5)'),
  F('14', 'รวม (12. - 13.)', c => V('s2', '12', c) - V('s2', '13', c)),
  F('15', 'หัก ขาดทุนสุทธิที่มีสิทธินำมาหักตามกฎหมาย (ดึงจากตารางขาดทุนสะสมด้านล่าง)', c => Math.max(0, Math.min(V('s2', '14', c), lossTot(c)))),
  F('16', 'รวม (14. - 15.)', c => V('s2', '14', c) - V('s2', '15', c)),
  IN('17', 'บวก รายจ่ายส่วนที่เกินร้อยละ 10 ของกำไรสุทธิ'),
  IN('18', 'บวก รายจ่ายเพื่อการกุศลสาธารณะฯ ส่วนที่เกินร้อยละ 2 ของกำไรสุทธิ'),
  IN('19', 'บวก รายจ่ายเพื่อการศึกษาหรือเพื่อการกีฬา ส่วนที่เกินร้อยละ 2 ของกำไรสุทธิ'),
  F('20', 'รวม (16. + 17. + 18. + 19.) / ถ้าขาดทุน (16. - 17. - 18. - 19.)', c => V('s2', '16', c) + V('s2', '17', c) + V('s2', '18', c) + V('s2', '19', c)),
  F('21', 'กำไรสุทธิที่ต้องเสียภาษี / ขาดทุนสุทธิ', c => V('s2', '20', c), { bold: true, onlyD: true }),
];
const TABLES = ['s2', 's3', 's4', 's5', 's6', 's7', 's8'];
const TITLES = {
  cover: 'หน้า 1 ข้อมูลผู้เสียภาษี', s2: 'รายการที่ 2 รายได้ รายจ่าย กำไรหรือขาดทุนสุทธิ',
  s3: 'รายการที่ 3 ต้นทุนขายหรือรายจ่ายเพื่อคำนวณกำไรขั้นต้น', s4: 'รายการที่ 4 ต้นทุนผลิต/ต้นทุนการให้บริการ', s5: 'รายการที่ 5 รายได้อื่น',
  s6: 'รายการที่ 6 รายจ่ายอื่น', s7: 'รายการที่ 7 รายจ่ายในการขายและบริหาร', s8: 'รายการที่ 8 รายจ่ายที่ไม่ให้ถือเป็นรายจ่ายตามประมวลรัษฎากร',
  loss: 'ขาดทุนสะสมยกมา (ใช้หักในรายการที่ 2 ข้อ 15)', s1: 'รายการที่ 1 คำนวณภาษี', s9: 'รายการที่ 9 งบดุล และเอกสารแนบ', notice: 'แบบแจ้งข้อความของกรรมการ / ผู้สอบบัญชี',
};
const ORDER = ['cover', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 'loss', 's1', 's9', 'notice'];

const CASES = [
  ['gen', 'กรณีทั่วไป อัตรา 20%', 0.2], ['sme', 'ลดอัตรา: SMEs (ขั้นบันได 0% / 15% / 20%)', null],
  ['r15', 'ลดอัตรา: ร้อยละ 15', 0.15], ['r10', 'ลดอัตรา: ร้อยละ 10', 0.10], ['r8', 'ลดอัตรา: ร้อยละ 8', 0.08], ['r5', 'ลดอัตรา: ร้อยละ 5', 0.05], ['r3', 'ลดอัตรา: ร้อยละ 3', 0.03],
  ['oth', 'ลดอัตรา: อื่นๆ ที่มีระบุ (กรอกอัตรา)', 0], ['rev', 'เสียภาษีจากยอดรายรับ ร้อยละ 0.5 (ได้รับอนุมัติจากกรมสรรพากร)', 0.005],
];
const D2 = [['15', '(1) ภาษีเงินได้ที่ได้รับยกเว้นตาม พ.ร.ฎ. (ฉบับที่ 18) หรือ (ฉบับที่ 463)'], ['16', '(2) ภาษีเงินได้ที่ได้รับยกเว้นตาม พ.ร.ฎ. (ฉบับที่ 300)'], ['17', '(3) ภาษีเงินได้หัก ณ ที่จ่าย และภาษีที่บุคคลอื่นเสียแทน'], ['18', '(4) ภาษีที่ชำระแล้วตามแบบ ภ.ง.ด.51'], ['19', '(5) ภาษีในส่วนที่ได้รับการลดหย่อนอัตราไม่เกินร้อยละ 50 ของอัตราปกติ'], ['21', '(6) ภาษีที่ชำระแล้วตามแบบ ภ.ง.ด.50 (กรณียื่นเพิ่มเติม)']];
const BS = [['H', 'สินทรัพย์'], ['G', '1. สินทรัพย์หมุนเวียน'], ['a1', '(1) เงินสดและรายการเทียบเท่าเงินสด'], ['a2', '(2) ลูกหนี้การค้า - สุทธิ'], ['a3', '(3) สินค้าคงเหลือ'], ['a4', '(4) สินทรัพย์หมุนเวียนอื่น (นอกจากที่ระบุใน (1) ถึง (3))'],
  ['G', '2. สินทรัพย์ไม่หมุนเวียน'], ['a5', '(1) เงินให้กู้ยืมระยะยาวแก่บุคคลหรือกิจการที่เกี่ยวข้องกัน/กรรมการ/ผู้ถือหุ้นและพนักงาน'], ['a6', '(2) ที่ดิน และอาคารซึ่งหักค่าสึกหรอและค่าเสื่อมราคาแล้ว'], ['a7', '(3) ทรัพย์สินอื่นซึ่งหักค่าสึกหรอและค่าเสื่อมราคาแล้ว'], ['a8', '(4) สิทธิการเช่าและหรือสิทธิการใช้ทรัพย์สิน'], ['a9', '(5) สินทรัพย์ไม่หมุนเวียนอื่น (นอกจากที่ระบุใน (1) ถึง (4))'], ['TA', 'รวมสินทรัพย์'],
  ['H', 'หนี้สินและส่วนของผู้ถือหุ้น/ผู้เป็นหุ้นส่วน'], ['G', '1. หนี้สินหมุนเวียน'], ['l1', '(1) เงินเบิกเกินบัญชีและเงินกู้ยืมระยะสั้นจากสถาบันการเงิน'], ['l2', '(2) เจ้าหนี้การค้า'], ['l3', '(3) เงินกู้ยืม'], ['l4', '(4) หนี้สินหมุนเวียนอื่น (นอกจากที่ระบุใน (1) ถึง (3))'],
  ['G', '2. หนี้สินไม่หมุนเวียน'], ['l5', '(1) เงินกู้ยืมระยะยาว'], ['l6', '(2) หนี้สินไม่หมุนเวียนอื่น'], ['TL', 'รวมหนี้สิน'],
  ['G', '3. ส่วนของผู้ถือหุ้น/ผู้เป็นหุ้นส่วน'], ['e1', '(1) ทุนที่ออกและชำระแล้ว'], ['e2', '(2) อื่นๆ'], ['e3', '(3) กำไรสะสม / (ขาดทุนสะสม)'], ['TE', 'รวมส่วนของผู้ถือหุ้น/ผู้เป็นหุ้นส่วน'], ['TLE', 'รวมหนี้สินและส่วนของผู้ถือหุ้น/ผู้เป็นหุ้นส่วน']];
const NOTICE = ['กิจการขายสินค้า บริการ หรือทรัพย์สิน ให้กู้ยืมเงิน หรือให้เช่าทรัพย์สิน โดยไม่มีค่าตอบแทนหรือมีแต่ต่ำกว่าราคาตลาด อันถือได้ว่าเป็นสาระสำคัญโดยชัดแจ้ง', 'กิจการซื้อทรัพย์สิน รวมทั้งรายจ่ายเพื่อซื้อทรัพย์สินดังกล่าว และค่าบริการในราคาที่เกินปกติ อันถือได้ว่าเป็นสาระสำคัญโดยชัดแจ้ง', 'กิจการตั้งเจ้าหนี้หรือลูกหนี้โดยไม่มีตัวตน หรือมีตัวตน แต่จำนวนเกินความเป็นจริง อันถือได้ว่าเป็นสาระสำคัญโดยชัดแจ้ง', 'กิจการเกิดผลขาดทุนสุทธิติดต่อกันเกินกว่า 3 รอบระยะเวลาบัญชี แต่มีการขยายกิจการ'];
const STATUS = ['บริษัทหรือห้างฯ ที่ตั้งขึ้นตามกฎหมายไทย', 'บริษัทหรือห้างฯ ที่ตั้งขึ้นตามกฎหมายของต่างประเทศและกระทำกิจการในประเทศไทย', 'นิติบุคคลอื่นที่ตั้งขึ้นตามกฎหมายของต่างประเทศ', 'กิจการของรัฐบาลต่างประเทศ หรือองค์การของรัฐบาลต่างประเทศ', 'กิจการร่วมค้า', 'กิจการอื่นนอกจาก (1) ถึง (5) (ต้องกรอกใบแนบสถานภาพ)'];

/* =============== สถานะ + คำนวณ =============== */
const KEY = 'pnd50-official-v1';
function blank() { return { d: {}, cover: { status: '1', ftype: '1', disc: 'no' }, s1: { case: 'gen' }, loss: [...Array(5)].map(() => ({ p: '', c: '', d: '', e: '', f: '' })), bs: {}, att: {}, nt: {}, sig: {}, cur: 'cover' }; }
function load() { try { const j = JSON.parse(localStorage.getItem(KEY)); if (j) return Object.assign(blank(), j); } catch (e) { } return blank(); }
let st = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } };
const cache = {};
function val(sh, k, col) {
  if (col === 'e') return val(sh, k, 'c') + val(sh, k, 'd');
  const id = sh + '|' + k + '|' + col; if (id in cache) return cache[id];
  const r = rows[sh].find(x => x.k === k); let v = 0;
  if (r.in) v = N(st.d[sh + '.' + k]?.[col]); else if (r.f) v = r.f(col);
  return cache[id] = v;
}
const lossTot = col => st.loss.reduce((a, r) => a + N(col === 'c' ? r.e : r.f), 0);
function tax() {
  const o = {}, cs = st.s1.case || 'gen';
  const net = val('s2', '21', 'd');
  o.profit = Math.max(0, net); o.lossAmt = Math.max(0, -net); o.rev = N(st.s1.rev);
  o.base = cs === 'rev' ? o.rev : o.profit;
  if (cs === 'sme') o.tax = Math.max(0, Math.min(o.base, 1e6) - 3e5) * 0.15 + Math.max(0, o.base - 1e6) * 0.2;
  else { const c = CASES.find(x => x[0] === cs); const rate = cs === 'oth' ? N(st.s1.rate) / 100 : c[2]; o.tax = o.base * rate; }
  o.tax = r2(o.tax);
  o.d = D2.map(([k]) => N(st.s1['d' + k])); o.dsum = o.d.reduce((a, b) => a + b, 0);
  o.add = Math.max(0, r2(o.tax - o.dsum)); o.over = Math.max(0, r2(o.dsum - o.tax));
  o.sur = N(st.s1.sur); o.pay = o.add + o.sur; o.total = o.pay > 0 ? o.pay : o.over; o.isPay = o.add > 0 || o.sur > 0 || o.over === 0;
  return o;
}
function bsCalc() {
  const g = k => N(st.bs[k]);
  const TA = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9'].reduce((a, k) => a + g(k), 0);
  const TL = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6'].reduce((a, k) => a + g(k), 0);
  const e3 = st.bs.e3r === 'loss' ? -Math.abs(g('e3')) : g('e3');
  const TE = g('e1') + g('e2') + e3;
  return { TA, TL, TE, TLE: TL + TE, diff: r2(TA - (TL + TE)), e3 };
}

/* =============== หน้าจอ =============== */
function nav() {
  $('#nav').innerHTML = ORDER.map(id => `<a data-id="${id}" class="${st.cur === id ? 'on' : ''}">${esc(TITLES[id])}</a>`).join('');
  $('#nav').querySelectorAll('a').forEach(a => a.onclick = () => { st.cur = a.dataset.id; save(); render(); window.scrollTo(0, 0); });
}
const mIn = (path, v) => `<input class="money" inputmode="decimal" data-p="${path}" value="${esc(v || '')}" placeholder="0.00">`;
function getp(p) { let o = st; for (const k of p.split('.')) { if (o == null) return ''; o = o[k]; } return o ?? ''; }
function setp(p, v) { const a = p.split('.'); let o = st; for (let i = 0; i < a.length - 1; i++) { if (o[a[i]] == null) o[a[i]] = {}; o = o[a[i]]; } o[a[a.length - 1]] = v; }
const fld = (path, label, type = 'text', ph = '') => `<label>${label}</label><input class="txt" type="${type}" data-p="${path}" value="${esc(getp(path))}" placeholder="${ph}">`;
const sel = (path, label, opts, re) => { const v = getp(path); return `<label>${label}</label><select data-p="${path}" ${re ? 'data-re="1"' : ''}>${opts.map(([k, t]) => `<option value="${k}" ${String(v) === String(k) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`; };

function render() {
  nav(); const id = st.cur; let h = `<h2>${esc(TITLES[id])}</h2>`;
  if (id === 'cover') h += coverHTML(); else if (TABLES.includes(id)) h += tableHTML(id); else if (id === 'loss') h += lossHTML();
  else if (id === 's1') h += taxHTML(); else if (id === 's9') h += bsHTML(); else h += noticeHTML();
  const i = ORDER.indexOf(id);
  h += `<div class="nav2"><button ${i ? '' : 'disabled'} data-go="${i - 1}">← ก่อนหน้า</button><button ${i < ORDER.length - 1 ? '' : 'disabled'} data-go="${i + 1}">ถัดไป →</button></div>`;
  $('#main').innerHTML = h;
  $('#main').querySelectorAll('[data-go]').forEach(b => b.onclick = () => { st.cur = ORDER[+b.dataset.go]; save(); render(); window.scrollTo(0, 0); });
  bind(); refresh();
}
function coverHTML() {
  return `<p class="sub">กรอกตามหน้าแรกของแบบ ภ.ง.ด.50 · ข้อมูลบันทึกในเบราว์เซอร์นี้อัตโนมัติ</p><div class="form2">
  ${fld('cover.name', 'ชื่อ (บริษัท/ห้างหุ้นส่วนนิติบุคคล)')}
  <label>เลขประจำตัวผู้เสียภาษีอากร (13 หลัก)</label><div><input class="txt" data-p="cover.tin" maxlength="13" inputmode="numeric" value="${esc(st.cover.tin || '')}"><span id="tinchk"></span></div>
  ${fld('cover.a_bld', 'ที่ตั้ง: อาคาร')}${fld('cover.a_room', 'ห้องเลขที่')}${fld('cover.a_floor', 'ชั้นที่')}${fld('cover.a_village', 'หมู่บ้าน')}${fld('cover.a_no', 'เลขที่')}${fld('cover.a_moo', 'หมู่ที่')}${fld('cover.a_soi', 'ตรอก/ซอย')}${fld('cover.a_junction', 'แยก')}${fld('cover.a_road', 'ถนน')}${fld('cover.a_tambon', 'ตำบล/แขวง')}${fld('cover.a_amphoe', 'อำเภอ/เขต')}${fld('cover.a_prov', 'จังหวัด')}${fld('cover.a_zip', 'รหัสไปรษณีย์')}${fld('cover.tel', 'โทรศัพท์')}${fld('cover.web', 'ชื่อเว็บไซต์')}${fld('cover.email1', 'อีเมลของผู้ประกอบการ')}${fld('cover.email2', 'อีเมลของผู้ทำบัญชี')}
  ${fld('cover.from', 'รอบระยะเวลาบัญชี ตั้งแต่วันที่', 'date')}${fld('cover.to', 'ถึงวันที่', 'date')}
  ${sel('cover.ftype', 'ประเภทการยื่น', [['1', '(1) ยื่นปกติ'], ['2', '(2) ยื่นเพิ่มเติม'], ['3', '(3) ชำระล่วงหน้า']])}${fld('cover.ftype_n', 'ยื่นเพิ่มเติมครั้งที่')}
  ${sel('cover.status', 'สถานภาพของบริษัทหรือห้างฯ', STATUS.map((t, i) => [String(i + 1), `(${i + 1}) ${t}`]))}
  ${fld('cover.biz1', 'กิจการที่ประกอบ ลำดับ 1 (เรียงตามรายได้)')}${fld('cover.isic1', 'รหัส ISIC ลำดับ 1')}${fld('cover.biz2', 'กิจการที่ประกอบ ลำดับ 2')}${fld('cover.isic2', 'รหัส ISIC ลำดับ 2')}${fld('cover.biz3', 'กิจการที่ประกอบ ลำดับ 3')}${fld('cover.isic3', 'รหัส ISIC ลำดับ 3')}
  ${sel('cover.disc', 'มีความสัมพันธ์กันตามมาตรา 71 ทวิ (Disclosure Form)', [['no', 'ไม่มี/มี แต่รายได้ไม่เกินสองร้อยล้านบาท'], ['yes', 'มี (รายได้เกินสองร้อยล้านบาท ต้องกรอกรายงานประจำปี)']])}</div>
  <div class="sum" id="sumcover"></div>`;
}
function tableHTML(sh) {
  let h = `<p class="sub">หน่วย: บาท · คอลัมน์ 1 = กิจการที่ได้รับยกเว้นภาษีเงินได้ · 2 = กิจการที่ต้องเสียภาษีเงินได้ · 3 = รวม · ช่องสีเหลือง = กรอก ช่องสีเทา = คำนวณอัตโนมัติ · เลขข้อตรงกับแบบของกรมสรรพากร</p><table class="t"><tr><th>ข้อ</th><th>รายการ</th><th>1 ยกเว้นภาษี</th><th>2 ต้องเสียภาษี</th><th>3 รวม</th></tr>`;
  for (const r of rows[sh]) {
    const cells = ['c', 'd'].map(c => r.onlyD && c === 'c' ? '<td class="num"></td>' : r.in ? `<td class="num">${mIn('d.' + sh + '.' + r.k + '.' + c, st.d[sh + '.' + r.k]?.[c])}</td>` : `<td class="num" data-v="${sh}|${r.k}|${c}"></td>`).join('');
    h += `<tr class="${r.calc ? 'calc' : ''}"><td class="no">${r.k}</td><td>${esc(r.label)}</td>${cells}<td class="num" data-v="${sh}|${r.k}|e" style="font-weight:600"></td></tr>`;
  }
  h += '</table>';
  if (sh === 's2') h += `<div class="sum" id="sum2"></div><p class="hint">ข้อ 3, 9, 21 ถ้าเป็นผลขาดทุน ระบบจะติ๊กช่อง "ขาดทุน" ตามแบบและพิมพ์ตัวเลขเป็นจำนวนบวก (ตามวิธีกรอกของกรมสรรพากร) · ข้อ 13 กรอกยอดจากใบแนบรายได้ที่ได้รับการยกเว้นฯ · ข้อ 17–19 กรอกส่วนที่เกินเพดานที่คำนวณแล้ว</p>`;
  return h;
}
function lossHTML() {
  let h = `<p class="sub">ขาดทุนสุทธิที่ปรับปรุงตามประมวลรัษฎากรแล้ว ยกมาหักได้ไม่เกิน 5 รอบ · ผลรวม "ใช้หักในรอบนี้" จะถูกนำไปหักในรายการที่ 2 ข้อ 15 (ไม่เกินกำไรสุทธิ) · ตารางนี้เป็นตัวช่วยคำนวณ ใบแนบขาดทุนสุทธิตัวจริงต้องกรอกแยกต่างหาก</p>
  <table class="t"><tr><th>#</th><th>รอบระยะเวลาบัญชี</th><th>ขาดทุนยกมา<br>ยกเว้น/สิทธิประโยชน์</th><th>ขาดทุนยกมา<br>ที่ต้องเสียภาษี</th><th>ใช้หักรอบนี้<br>ยกเว้น</th><th>ใช้หักรอบนี้<br>ที่ต้องเสียภาษี</th><th>ตรวจสอบ</th></tr>`;
  st.loss.forEach((r, i) => { h += `<tr><td class="no">${i + 1}</td><td><input class="txt" data-p="loss.${i}.p" value="${esc(r.p)}" placeholder="เช่น 1 ม.ค.65 - 31 ธ.ค.65"></td>` + ['c', 'd', 'e', 'f'].map(c => `<td class="num" style="width:120px">${mIn('loss.' + i + '.' + c, r[c])}</td>`).join('') + `<td data-chk="${i}" style="color:var(--bad);font-size:12px"></td></tr>`; });
  return h + `<tr class="calc"><td></td><td>รวม</td><td class="num" data-t11="c"></td><td class="num" data-t11="d"></td><td class="num" data-t11="e"></td><td class="num" data-t11="f"></td><td></td></tr></table>`;
}
function taxHTML() {
  const cs = st.s1.case || 'gen';
  const row = (l, c, cl = '') => `<tr class="${cl}"><td>${l}</td><td class="num" style="width:${cl === 'sel' ? 440 : 170}px">${c}</td></tr>`;
  let h = `<p class="sub">หน่วย: บาท · ข้อ 1 ดึงจากรายการที่ 2 ข้อ 21 อัตโนมัติ</p><table class="t">`;
  h += row('1. (1) กำไรสุทธิที่ต้องเสียภาษี / (2) ขาดทุนสุทธิ (จากรายการที่ 2 ข้อ 21)', '<span data-s1="net"></span>', 'calc');
  h += row('1. (3) รายรับก่อนหักรายจ่าย (กรณีเสียภาษีจากยอดรายรับ)', mIn('s1.rev', st.s1.rev));
  h += row('2. การคำนวณภาษี — เลือกกรณี', `<select data-p="s1.case" data-re="1">${CASES.map(c => `<option value="${c[0]}" ${c[0] === cs ? 'selected' : ''}>${esc(c[1])}</option>`).join('')}</select>`, 'sel');
  if (cs === 'oth') h += row('อัตราภาษี (%) ที่กฎหมายกำหนดสำหรับกรณีนี้', mIn('s1.rate', st.s1.rate));
  h += row('ฐานภาษี', '<span data-s1="base"></span>', 'calc') + row('ภาษีที่คำนวณได้', '<span data-s1="tax"></span>', 'calc');
  h += `<tr class="grp"><td colspan="2">3. หัก</td></tr>`;
  for (const [k, l] of D2) h += row(esc(l), mIn('s1.d' + k, st.s1['d' + k]));
  h += row('รวมภาษีที่หักได้ (1) ถึง (6)', '<span data-s1="dsum"></span>', 'calc');
  h += row('4. คงเหลือภาษีที่ชำระเพิ่มเติม', '<span data-s1="add"></span>', 'calc') + row('&nbsp;&nbsp;&nbsp;คงเหลือภาษีที่ชำระไว้เกิน', '<span data-s1="over"></span>', 'calc');
  h += row('5. บวก เงินเพิ่ม (ถ้ามี)', mIn('s1.sur', st.s1.sur));
  h += row('6. รวมภาษีที่ชำระเพิ่มเติม', '<span data-s1="pay"></span>', 'calc') + row('&nbsp;&nbsp;&nbsp;รวมภาษีที่ชำระไว้เกิน', '<span data-s1="over"></span>', 'calc');
  return h + '</table><p class="hint">ข้อ (4) ในแบบระบุ ภ.ง.ด.51 (ภาษีที่ชำระล่วงหน้ากลางปี) · SMEs: กำไร 300,000 บาทแรกยกเว้น ส่วนเกิน 300,000–1,000,000 อัตรา 15% ส่วนเกิน 1,000,000 อัตรา 20% · ระบบเลือกช่อง "บาท" ในส่วนสกุลเงินให้อัตโนมัติ (ยังไม่รองรับสกุลเงินอื่น)</p>';
}
function bsHTML() {
  let h = `<p class="sub">หน่วย: บาท · ผลรวมและการตรวจสมดุลคำนวณอัตโนมัติ</p><table class="t"><tr><th>รายการ</th><th>จำนวนเงิน (บาท)</th></tr>`;
  for (const [k, l] of BS) {
    if (k === 'H') h += `<tr class="grp"><td colspan="2" style="text-align:center">${esc(l)}</td></tr>`;
    else if (k === 'G') h += `<tr class="grp"><td colspan="2">${esc(l)}</td></tr>`;
    else if (/^[ale]\d$/.test(k)) {
      const extra = k === 'e3' ? ` <select data-p="bs.e3r" style="width:auto;display:inline-block"><option value="profit" ${st.bs.e3r !== 'loss' ? 'selected' : ''}>กำไรสะสม</option><option value="loss" ${st.bs.e3r === 'loss' ? 'selected' : ''}>ขาดทุนสะสม</option></select>` : '';
      h += `<tr><td>${esc(l)}${extra}</td><td class="num">${mIn('bs.' + k, st.bs[k])}</td></tr>`;
    } else h += `<tr class="calc"><td style="text-align:right">${esc(l)}</td><td class="num" data-bs="${k}"></td></tr>`;
  }
  h += `<tr><td>ทุนจดทะเบียน (บาท)</td><td class="num">${mIn('bs.reg', st.bs.reg)}</td></tr>
  <tr class="calc"><td>ตรวจสอบ: สินทรัพย์ - (หนี้สิน + ส่วนของผู้ถือหุ้น)</td><td class="num" data-bs="diff"></td></tr><tr><td>ผลการตรวจสอบ</td><td class="num" id="bschk"></td></tr></table>
  <h2 style="margin-top:20px;font-size:16px">รายละเอียดเอกสารแนบ ภ.ง.ด.50 (จำนวนแผ่น)</h2><div class="form2">
  ${fld('att.1', '1. ใบแนบ ภ.ง.ด.50')}${fld('att.2', '2. บัญชีงบดุล')}${fld('att.3', '3. บัญชีทำการ และบัญชีกำไรขาดทุน')}${fld('att.4', '4. งบกระแสเงินสด')}${fld('att.5', '5. รายงานประจำปี')}${fld('att.6', '6. รายงานของผู้ตรวจสอบและรับรองบัญชี')}
  ${sel('bs.aud', '   ลักษณะรายงานผู้สอบบัญชี', [['', '-'], ['1', '(1) ไม่มีเงื่อนไข'], ['2', '(2) มีเงื่อนไข'], ['3', '(3) ไม่แสดงความเห็น'], ['4', '(4) ไม่ถูกต้อง'], ['5', '(5) ไม่มีข้อยกเว้น (รายงานตรวจสอบและรับรองบัญชี)'], ['6', '(6) มีข้อยกเว้น (รายงานตรวจสอบและรับรองบัญชี)']])}
  ${fld('att.7', '7. รายงานประจำปี Disclosure Form (ม.71 ทวิ)')}${fld('att.8t', '8. อื่นๆ (ระบุ)')}${fld('att.8a', '   จำนวนแผ่น')}</div>`;
  return h;
}
function noticeHTML() {
  let h = `<p class="sub">แบบแจ้งข้อความของกรรมการ หรือผู้เป็นหุ้นส่วน หรือผู้จัดการ (หน้า 7) และคำรับรองกรรมการ (หน้า 1)</p><table class="t"><tr><th>#</th><th>ข้อความที่แจ้ง</th><th style="width:96px">มี / ไม่มี</th><th style="width:30%">เพราะ</th></tr>`;
  const yn = (p, v) => `<select data-p="${p}"><option value=""></option><option value="1" ${v === '1' ? 'selected' : ''}>มี</option><option value="2" ${v === '2' ? 'selected' : ''}>ไม่มี</option></select>`;
  NOTICE.forEach((t, i) => { h += `<tr><td class="no">${i + 1}</td><td>${esc(t)}</td><td>${yn('nt.q' + i, st.nt['q' + i] || '')}</td><td><input class="txt" data-p="nt.r${i}" value="${esc(st.nt['r' + i] || '')}"></td></tr>`; });
  h += `<tr><td class="no">5</td><td>การหักภาษี ณ ที่จ่าย และนำส่งภาษี กิจการได้ดำเนินการครบถ้วนแล้วหรือไม่</td><td><select data-p="nt.q4"><option value=""></option><option value="1" ${st.nt.q4 === '1' ? 'selected' : ''}>ครบถ้วนแล้ว</option><option value="2" ${st.nt.q4 === '2' ? 'selected' : ''}>ไม่ครบ</option></select></td><td><input class="txt" data-p="nt.r4" value="${esc(st.nt.r4 || '')}" placeholder="เหตุผลถ้าไม่ครบ"></td></tr></table>
  <h3 style="margin:18px 0 6px;font-size:15px">ผู้ลงชื่อ (ใช้ทั้งหน้า 1 และหน้า 7)</h3><div class="form2">
  ${fld('sig.n1', 'ผู้ลงชื่อคนที่ 1 (กรรมการ/ผู้จัดการ)')}${fld('sig.p1', 'ตำแหน่ง')}${fld('sig.n2', 'ผู้ลงชื่อคนที่ 2 (ถ้ามี)')}${fld('sig.p2', 'ตำแหน่ง')}${fld('sig.date', 'วันที่ลงชื่อ', 'date')}</div>
  <h3 style="margin:18px 0 6px;font-size:15px">ส่วนของผู้ตรวจสอบและรับรองบัญชี / ผู้ทำบัญชี (ไม่บังคับ)</h3><div class="form2">
  ${fld('sig.aud_name', 'ชื่อผู้ตรวจสอบและรับรองบัญชี')}${fld('sig.aud_tin', 'เลขประจำตัวผู้เสียภาษี (ผู้สอบบัญชี)')}${fld('sig.aud_reg', 'ทะเบียนเลขที่')}${fld('sig.audfirm_tin', 'เลขประจำตัวผู้เสียภาษี (สำนักงานสอบบัญชี)')}${fld('sig.aud_date', 'วันที่ในรายงาน', 'date')}
  ${fld('sig.a_find1', 'ความเห็นเพิ่มเติม (ข้อ 1) บรรทัด 1')}${fld('sig.a_find2', 'บรรทัด 2')}${fld('sig.a_other1', 'กรณีอื่นๆ (ข้อ 2) บรรทัด 1')}${fld('sig.a_other2', 'บรรทัด 2')}${fld('sig.a_sig', 'ลงชื่อผู้ตรวจสอบ (ชื่อตัวบรรจง)')}${fld('sig.a_date', 'วันที่ (ส่วนผู้ตรวจสอบ)', 'date')}
  ${fld('sig.acc_name', 'ชื่อผู้ทำบัญชี')}${fld('sig.acc_tin', 'เลขประจำตัวผู้เสียภาษี (ผู้ทำบัญชี)')}${fld('sig.accfirm_tin', 'เลขประจำตัวผู้เสียภาษี (สำนักงานทำบัญชี)')}</div>`;
  return h;
}
function bind() {
  document.querySelectorAll('#main [data-p]').forEach(el => {
    const p = el.dataset.p, isMoney = el.classList.contains('money');
    const upd = () => {
      const v = el.value;
      if (p.startsWith('d.')) { const a = p.split('.'); const key = a[1] + '.' + a[2]; (st.d[key] = st.d[key] || {})[a[3]] = v; } else setp(p, v);
      save(); if (p === 'cover.tin') tinMsg(); if (el.dataset.re) render(); else refresh();
    };
    el.addEventListener('input', upd); el.addEventListener('change', upd);
    if (isMoney) {
      el.addEventListener('blur', () => { if (el.value.trim() === '') return; el.value = N(el.value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); upd(); });
      el.addEventListener('focus', () => { el.value = el.value.replace(/,/g, ''); if (/^0(\.0+)?$/.test(el.value)) el.value = ''; el.select(); });
    }
  });
}
function tinMsg() { const e = $('#tinchk'); if (!e) return; const t = st.cover.tin || ''; e.innerHTML = !t ? '' : tinOK(t) ? ' <span class="badge ok">เลขถูกต้อง</span>' : ' <span class="badge bad">เลข 13 หลักไม่ผ่านการตรวจ</span>'; }
function refresh() {
  for (const k in cache) delete cache[k];
  document.querySelectorAll('[data-v]').forEach(td => { const [sh, k, c] = td.dataset.v.split('|'); td.textContent = money(val(sh, k, c)); });
  const o = tax(), b = bsCalc(), net = val('s2', '21', 'd');
  document.querySelectorAll('[data-s1]').forEach(e => { const k = e.dataset.s1; e.textContent = k === 'net' ? (net < 0 ? 'ขาดทุนสุทธิ ' + money(-net) : 'กำไรสุทธิ ' + money(net, false)) : money(o[k]); });
  document.querySelectorAll('[data-bs]').forEach(e => e.textContent = money(b[e.dataset.bs]));
  const bc = $('#bschk'); if (bc) { const ok = Math.abs(b.diff) < 0.005; bc.innerHTML = `<span class="badge ${ok ? 'ok' : 'bad'}">${ok ? 'งบดุลสมดุล' : 'งบดุลไม่สมดุล - โปรดตรวจสอบ'}</span>`; }
  ['c', 'd', 'e', 'f'].forEach(c => { const e = document.querySelector(`[data-t11="${c}"]`); if (e) e.textContent = money(st.loss.reduce((a, r) => a + N(r[c]), 0)); });
  st.loss.forEach((r, i) => { const e = document.querySelector(`[data-chk="${i}"]`); if (e) e.textContent = (N(r.e) > N(r.c) || N(r.f) > N(r.d)) ? 'ใช้เกินยอดยกมา' : ''; });
  const sm = id => { const e = $(id); if (!e) return; const ok = Math.abs(b.diff) < 0.005; e.innerHTML = `<div><small>${net < 0 ? 'ขาดทุนสุทธิ' : 'กำไรสุทธิที่ต้องเสียภาษี'}</small><b>${money(Math.abs(net), false)}</b></div><div><small>ภาษีที่คำนวณได้</small><b>${money(o.tax, false)}</b></div><div><small>ภาษีที่ชำระเพิ่มเติม (รวมเงินเพิ่ม)</small><b>${money(o.pay, false)}</b></div><div><small>ภาษีที่ชำระไว้เกิน</small><b>${money(o.over, false)}</b></div><div><small>ตรวจสอบงบดุล</small><b class="${ok ? '' : 'bad'}" style="font-size:15px">${ok ? 'งบดุลสมดุล' : 'ไม่สมดุล'}</b></div>`; };
  sm('#sumcover'); sm('#sum2'); tinMsg();
}

/* =============== สร้าง PDF บนแบบทางการ =============== */
function buildFill() {
  // คืนรายการคำสั่งวาด: {t:'text'|'comb'|'amt'|'int'|'chk', key, v}
  const c = st.cover, o = tax(), b = bsCalc(), out = [];
  const T = (key, v) => { if (v !== '' && v != null) out.push({ key, v: String(v) }); };
  const amt = (key, v) => { v = r2(Math.abs(+v || 0)); if (v > 0) out.push({ key, a: v }); };
  const chk = (key, which) => out.push({ key, chk: String(which) });
  const date = (pre, iso) => { if (!/^\d{4}-\d\d-\d\d$/.test(iso || '')) return; const [y, m, d] = iso.split('-'); const K = x => (FM.fields[pre + '_' + x] ? pre + '_' + x : pre + x); T(K('d'), d); T(K('m'), m); T(K('y'), String(+y + 543)); };
  const digits = s => String(s || '').replace(/\D/g, '');
  // ---------- หน้า 1
  T('name', c.name); T('tin', digits(c.tin));
  ['a_bld', 'a_room', 'a_floor', 'a_village', 'a_no', 'a_moo', 'a_soi', 'a_junction', 'a_road', 'a_tambon', 'a_amphoe', 'a_prov', 'tel', 'web', 'email1', 'email2'].forEach(k => T(k, c[k]));
  T('a_zip', digits(c.a_zip)); date('from', c.from); date('to', c.to);
  chk('ftype', c.ftype || '1'); if (c.ftype === '2') T('ftype_n', digits(c.ftype_n));
  chk('status' + (c.status || '1'), 'x');
  T('biz1a', c.biz1); T('biz2a', c.biz2); T('biz3a', c.biz3); T('isic1', digits(c.isic1)); T('isic2', digits(c.isic2)); T('isic3', digits(c.isic3));
  chk(c.disc === 'yes' ? 'disc_yes' : 'disc_no', 'x');
  const pi = Math.floor(o.pay + 1e-9), ps = Math.round((o.pay - pi) * 100), vi = Math.floor(o.over + 1e-9), vs = Math.round((o.over - vi) * 100);
  if (o.pay > 0) { T('pay_int', String(pi)); T('pay_sat', String(ps).padStart(2, '0')); }
  if (o.over > 0) { T('over_int', String(vi)); T('over_sat', String(vs).padStart(2, '0')); }
  const s = st.sig; ['n1', 'p1', 'n2', 'p2'].forEach((k, i) => { T('cert_' + ['n1', 'p1', 'n2', 'p2'][i], s[k]); });
  date('cert', s.date);
  if (o.over > 0) { T('refund_n1', s.n1); T('refund_p1', s.p1); T('refund_n2', s.n2); T('refund_p2', s.p2); date('refund', s.date); }
  T('aud_name', s.aud_name); T('aud_tin', digits(s.aud_tin)); T('aud_reg', digits(s.aud_reg)); T('audfirm_tin', digits(s.audfirm_tin)); date('aud', s.aud_date);
  T('acc_name', s.acc_name); T('acc_tin', digits(s.acc_tin)); T('accfirm_tin', digits(s.accfirm_tin));
  // ---------- หน้า 2 รายการที่ 1
  chk('cur', '1');
  const net = val('s2', '21', 'd'), cs = st.s1.case || 'gen';
  if (cs === 'rev') { chk('t1', '3'); amt('t1_amt', o.rev); } else if (net < 0) { chk('t1', '2'); amt('t1_amt', -net); } else { chk('t1', '1'); amt('t1_amt', net); }
  if (cs === 'gen') chk('case', '1'); else if (cs === 'rev') chk('case', '3');
  else { chk('case', '2'); chk('red', { sme: '1', r15: '2', r10: '3', r8: '4', r5: '5', r3: '6', oth: '7' }[cs]); }
  amt('t_tax', o.tax); o.d.forEach((v, i) => amt('t_d' + (i + 1), v)); amt('t_dsum', o.dsum);
  const addPay = o.pay > 0 || o.over === 0;
  chk('t4', addPay ? '1' : '2'); amt('t4_amt', addPay ? o.add : o.over); amt('t5_amt', o.sur);
  chk('t6', addPay ? '1' : '2'); amt('t6_amt', addPay ? o.pay : o.over);
  // ---------- หน้า 3–5 ตารางสามคอลัมน์
  for (const sh of TABLES) for (const r of rows[sh]) {
    if (sh === 's2' && r.k === '21') { amt('s2.21.e', val('s2', '21', 'd')); continue; }
    for (const col of ['c', 'd', 'e']) amt(`${sh}.${r.k}.${col}`, val(sh, r.k, col));
  }
  chk('s2r3', val('s2', '3', 'e') < 0 ? 'loss' : 'profit'); chk('s2r9', val('s2', '9', 'e') < 0 ? 'loss' : 'profit'); chk('s2r21', net < 0 ? 'loss' : 'profit');
  // ---------- หน้า 6 งบดุล
  ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9', 'l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'e1', 'e2'].forEach(k => amt('bs_' + k, N(st.bs[k])));
  amt('bs_e3', N(st.bs.e3)); chk('bs_e3r', st.bs.e3r === 'loss' ? 'loss' : 'profit');
  amt('bs_TA', b.TA); amt('bs_TL', b.TL); amt('bs_TE', b.TE); amt('bs_TLE', b.TLE);
  if (N(st.bs.reg) > 0) T('bs_reg', N(st.bs.reg).toLocaleString('en-US', { minimumFractionDigits: 2 }));
  const a = st.att; ['1', '2', '3', '4', '5', '6', '7'].forEach(k => T('att' + k, digits(a[k]))); T('att8a_t', a['8t']); T('att8a', digits(a['8a']));
  const au = st.bs.aud; if (au >= '1' && au <= '4') chk('aud1', au); else if (au === '5' || au === '6') chk('aud2', au === '5' ? '1' : '2');
  // ---------- หน้า 7
  T('n_name', c.name); date('n_f', c.from); date('n_t', c.to);
  const nt = st.nt;
  for (let i = 1; i <= 4; i++) { if (nt['q' + (i - 1)]) chk('q' + i, nt['q' + (i - 1)]); T('q' + i + 'r', nt['r' + (i - 1)]); }
  if (nt.q4) { chk('q5', nt.q4); if (nt.q4 === '2') { T('q5r1', nt.r4); } }
  T('n_sig1', s.n1); T('n_pos1', s.p1); T('n_sig2', s.n2); T('n_pos2', s.p2); date('n_s', s.date);
  T('a_find1', s.a_find1); T('a_find2', s.a_find2); T('a_other1', s.a_other1); T('a_other2', s.a_other2); T('a_sig', s.a_sig); date('a', s.a_date);
  return out;
}
// n_f/n_t รวมวันที่หน้า 7 ใช้ชื่อคีย์ n_fd,n_fm,n_fy,n_td... ตาม fieldmap

async function makePdf() {
  const doc = await PDFDocument.load(b64(formB64));
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(b64(fontB64), { subset: true });
  // ลบปุ่ม "ล้างข้อมูล" และช่องข้อความ เหลือเฉพาะกรอบติ๊ก/วงกลมที่เป็นส่วนที่มองเห็นของแบบ แล้วตัด AcroForm ออก
  for (const pg of doc.getPages()) pg.node.delete(PDFName.of('Annots'));   // ตัดปุ่ม/ช่องกรอก/ช่องติ๊กของเดิมออกทั้งหมด แล้ววาดช่องติ๊กใหม่ตามตำแหน่งเดิม
  doc.catalog.delete(PDFName.of('AcroForm'));
  const pages = doc.getPages(), fm = FM.fields, ink = rgb(0.05, 0.1, 0.35);
  const draw = (pg, str, x, y, size) => pages[pg - 1].drawText(str, { x, y, size, font, color: ink });
  const wid = (s, size) => font.widthOfTextAtSize(s, size);
  const mid = (rect, size) => rect[1] + (rect[3] - rect[1]) / 2 - size * 0.34;
  const tick = (pg, rect) => {
    const [x0, y0, x1, y1] = rect, w = x1 - x0, h = y1 - y0, p = pages[pg - 1];
    const L = (a, b, c, d) => p.drawLine({ start: { x: a, y: b }, end: { x: c, y: d }, thickness: 1.5, color: ink });
    L(x0 + w * .2, y0 + h * .5, x0 + w * .42, y0 + h * .22); L(x0 + w * .42, y0 + h * .22, x0 + w * .85, y0 + h * .82);
  };
  const warn = [];
  for (const e of Object.values(fm)) if (e.kind === 'radio') for (const r of Object.values(e.opts)) {
    pages[e.page - 1].drawRectangle({ x: r[0] + .5, y: r[1] + .5, width: r[2] - r[0] - 1, height: r[3] - r[1] - 1, color: rgb(1, 1, 1), borderColor: rgb(.25, .25, .25), borderWidth: .9 });
  }
  for (const it of buildFill()) {
    const e = fm[it.key]; if (!e) { warn.push(it.key); continue; }
    const pg = e.page;
    if (it.chk != null) {
      if (e.kind === 'radio') {
        let v = it.chk; if (v === 'profit' || v === 'loss') { const P = v === 'profit'; v = it.key === 's2r3' ? (P ? '0' : '1') : it.key === 's2r9' ? (P ? '1' : '0') : (P ? 'Choice1' : 'Choice2'); }
        const r = e.opts[v] || e.opts['Choice' + (it.key === 'red' && v === '7' ? '17' : v)];
        if (r) tick(pg, r); else warn.push(it.key + ':' + it.chk);
      }
      else tick(pg, e.rect);
    } else if (it.a != null) {
      const d = it.a.toFixed(2).replace('.', ''), cl = e.cells; if (d.length > cl.length) { warn.push(it.key + ' overflow'); continue; }
      const size = 10, y = mid(e.rect, size), off = cl.length - d.length;
      for (let i = 0; i < d.length; i++) { const [a, b] = cl[off + i]; draw(pg, d[i], (a + b) / 2 - wid(d[i], size) / 2, y, size); }
    } else if (e.cells && e.cells.length > 1 && (e.kind === 'comb' || e.kind === 'int')) {
      const s = it.v, cl = e.cells, size = 10, y = mid(e.rect, size);
      const right = e.kind === 'int'; const use = s.slice(0, cl.length); const off = right ? cl.length - use.length : 0;
      for (let i = 0; i < use.length; i++) { const [a, b] = cl[off + i]; draw(pg, use[i], (a + b) / 2 - wid(use[i], size) / 2, y, size); }
    } else if (e.cells && e.cells.length === 1) { const size = 10; draw(pg, it.v, e.rect[2] - 4 - wid(it.v, size), mid(e.rect, size), size); }
    else {
      let size = e.size || 10; const maxW = e.rect[2] - e.rect[0] - 4;
      while (size > 6 && wid(it.v, size) > maxW) size -= 0.5;
      const right = it.key === 'bs_reg' || /^att\d[ab]?$/.test(it.key); const w = wid(it.v, size);
      draw(pg, it.v, right ? e.rect[2] - 3 - w : e.rect[0] + 2, mid(e.rect, size), size);
    }
  }
  if (warn.length) console.warn('ข้ามช่อง:', warn);
  doc.setTitle('แบบแสดงรายการภาษีเงินได้นิติบุคคล ภ.ง.ด.50'); doc.setProducer('PND50 app');
  return doc.save();
}
function toast(t, ms = 2500) { const d = document.createElement('div'); d.className = 'msg'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), ms); }
$('#bPdf').onclick = async () => {
  const b = $('#bPdf'); b.disabled = true; const old = b.textContent; b.textContent = 'กำลังสร้าง…';
  try {
    for (const k in cache) delete cache[k];
    const bytes = await makePdf(); const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const nm = 'ภงด50_' + (st.cover.name || 'แบบ').replace(/\s+/g, '_') + '.pdf';
    const pv = document.createElement('div'); pv.className = 'pv';
    pv.innerHTML = `<div class="bar"><b>ตัวอย่าง PDF</b><a class="btn" href="${url}" download="${esc(nm)}" style="background:#ffd54a;color:#3b2d00;text-decoration:none;padding:7px 14px;border-radius:8px">ดาวน์โหลด PDF</a><button id="pvx">ปิด</button></div><iframe src="${url}"></iframe>`;
    document.body.appendChild(pv); pv.querySelector('#pvx').onclick = () => pv.remove();
  } catch (e) { console.error(e); alert('สร้าง PDF ไม่สำเร็จ: ' + e.message); }
  b.disabled = false; b.textContent = old;
};
window.__makePdf = makePdf; window.__st = () => st; window.__setSt = v => { st = Object.assign(blank(), v); save(); render(); };

/* =============== ไฟล์ข้อมูล =============== */
$('#bSave').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(st, null, 1)], { type: 'application/json' })); a.download = 'pnd50-data.json'; a.click(); };
$('#bOpen').onclick = () => $('#fileIn').click();
$('#fileIn').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { st = Object.assign(blank(), JSON.parse(t)); save(); render(); } catch (err) { alert('ไฟล์ไม่ถูกต้อง'); } }); e.target.value = ''; };
$('#bClear').onclick = () => { if (confirm('ล้างข้อมูลทั้งหมดที่กรอกไว้?')) { st = blank(); save(); render(); } };
render();
