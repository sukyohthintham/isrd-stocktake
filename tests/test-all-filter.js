/* v2.54.0 — ตัวกรอง "ทั้งหมด" ต้องเป็นทุกตัวจริง (รวมของเลิกขายที่ไม่อยู่ในรอบนับ)
   เพื่อดาวน์โหลด Template Note ได้ครบทีเดียว · ตัวกรองอื่นยังซ่อนของเลิกขายเหมือนเดิม */
const { puppeteer, CHROME, APP_URL } = require('./_env');

let pass = 0, fail = 0;
function check(name, ok, got) {
  if (ok) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + '  ->  ' + JSON.stringify(got)); }
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--allow-file-access-from-files']
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  await page.goto(APP_URL, { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 1200));

  const out = await page.evaluate(() => {
    window.toast = function () {};
    window.db.update = function () { return Promise.resolve(); };
    hideLogin();
    state.me = { uid: 'u1', name: 'แอดมิน', role: 'admin', branches: [] };
    state.counter = 'แอดมิน';

    /* 10 ขายปกติ · 5 เลิกขายไม่อยู่ในรอบ · 2 เลิกขายอยู่ในรอบ · 3 Not Product */
    var prod = {}, sys = {}, cnt = {};
    for (var i = 0; i < 10; i++) prod['P' + i] = { code: 'P' + i, name: 'เสื้อ' + i, category: 'เสื้อผ้า', type: 'product' };
    for (var j = 0; j < 5; j++) prod['DEAD' + j] = { code: 'DEAD' + j, name: 'เลิกขาย' + j, category: 'ปิดใช้งาน' };
    for (var k = 0; k < 2; k++) { prod['DEADR' + k] = { code: 'DEADR' + k, name: 'เลิกขายในรอบ' + k, category: 'ปิดใช้งาน' }; sys['DEADR' + k] = 5; }
    for (var m = 0; m < 3; m++) prod['NP' + m] = { code: 'NP' + m, name: 'ทรัพย์สิน' + m, category: 'ทรัพย์สินบริษัท', type: 'notProduct' };
    state.products = prod; state.systemQty = sys; state.counts = cnt;
    $('masterSearch').value = '';

    function rowsFrom(fn) {
      var captured = null;
      var realBuild = window.buildXlsx;
      window.buildXlsx = function (sheets) { captured = sheets; return new Blob(['x']); };
      var realCreate = document.createElement.bind(document);
      document.createElement = function (tag) { var el = realCreate(tag); if (tag === 'a') el.click = function () {}; return el; };
      try { fn(); } finally { window.buildXlsx = realBuild; document.createElement = realCreate; }
      return captured ? captured[0].rows.length - 1 : -1;
    }
    function count(f) { state.masterFilter = f; return masterRows(true).length; }

    var r = { total: Object.keys(prod).length,
      all: count('all'), inactive: count('inactive'), notProduct: count('notProduct'),
      nocost: count('nocost'), review: count('review') };
    state.masterFilter = 'all'; renderMaster();
    r.noteTplAll = rowsFrom(downloadNoteTemplate);
    r.hintAll = document.querySelector('[data-tplcount]').textContent;
    return r;
  });

  check('ตัวกรอง "ทั้งหมด" = ทุกตัวจริง 20 (รวมของเลิกขายที่ไม่อยู่ในรอบ)', out.all === 20, out.all);
  check('ดาวน์โหลด Template Note บน "ทั้งหมด" ได้ครบ 20 แถว (อัพเดต Note ทีเดียว)', out.noteTplAll === 20, out.noteTplAll);
  check('ตัวเลขใต้ปุ่มตรงกับ 20', out.hintAll === '20', out.hintAll);
  check('ตัวกรอง "ปิดใช้งาน" = ของเลิกขายทั้งหมด 7', out.inactive === 7, out.inactive);
  check('ตัวกรอง "Not Product" = 3', out.notProduct === 3, out.notProduct);
  check('ตัวกรอง "ยังไม่มีราคาต้นทุน" ยังซ่อนของเลิกขายไม่อยู่ในรอบ (15 ไม่ใช่ 20)', out.nocost === 15, out.nocost);
  check('ตัวกรอง "รอตรวจสอบ" ยังกรองของเลิกขายออก (0)', out.review === 0, out.review);

  console.log('\n--- console/page errors ---');
  console.log(errors.slice(0, 10).join('\n') || '(none)');
  check('ไม่มี error ในคอนโซลเลยสักข้อ', errors.length === 0, errors.slice(0, 3));
  console.log('\n==== ' + pass + ' passed, ' + fail + ' failed ====');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
