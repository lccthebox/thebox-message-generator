// 2027 아카데미 수강료 조정: 2026-12-10까지 결제는 기존 금액, 2026-12-11(한국 시간) 결제부터 1개월·1과목당 +10,000원.
// 실행: node tests/academy-price-2027.test.cjs [index.html]
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) new vm.Script(match[1]);

function block(start, end) {
  const i = html.indexOf(start);
  const j = html.indexOf(end, i + start.length);
  assert(i >= 0 && j > i, `missing boundary: ${start}`);
  return html.slice(i, j);
}

// 가격표 정의만 모아 주소의 priceYear로 해를 정해 실행한다.
function load(search) {
  const context = vm.createContext({ location: { search }, URLSearchParams });
  vm.runInContext(
    block('// ── 2027 아카데미 수강료 조정 ──', '// 스터디 플랜 옵션') +
    block('const DEFAULT_PRICE_TEXT = {', 'const DEFAULT_SECTIONS_BY_TYPE') +
    block('const FT_PACKAGES =', 'const _today =') +
    block('const FT_COURTNEY_EXTRA =', 'function ftFeeGetCourtneySurcharge') +
    block('const FEE_TABLE =', 'const feeEls=') +
    block('const RF_PRICES=', '\nconst rfEls=') +
    `;applyAcad2027Prices();
    globalThis.t = { year: ACAD_PRICE_YEAR, getYear: getAcadPriceYear, acad: ACAD_PRICES, calcMsg: calcAcadMsgAmount,
      text: DEFAULT_PRICE_TEXT, packages: FT_PACKAGES, calcFt: ftCommonCalc, fee: FEE_TABLE, rf: RF_PRICES };`,
    context,
  );
  return context.t;
}

// 바뀌는 날짜: 한국 시간 2026-12-11 00:00
const y = load('').getYear;
assert.equal(y(new Date('2026-12-10T14:59:59Z'), ''), 2026, '한국 시간 12/10 23:59:59는 기존 금액');
assert.equal(y(new Date('2026-12-10T15:00:00Z'), ''), 2027, '한국 시간 12/11 00:00부터 새 금액');
assert.equal(y(new Date('2027-03-01T00:00:00Z'), '?priceYear=2026'), 2026, '주소로 2026년 금액 고정');
assert.equal(y(new Date('2026-12-06T00:00:00Z'), '?priceYear=2027'), 2027, '주소로 2027년 금액 미리 보기');

const old = load('?priceYear=2026');
const neu = load('?priceYear=2027');
assert.equal(old.year, 2026);
assert.equal(neu.year, 2027);

// 2026년 금액은 그대로
assert.deepEqual({ ...old.acad.groupA }, { new8: 170000, new16: 300000, resit8: 165000, resit16: 290000 });
assert.equal(old.rf.academy.courtney.new.p24, 596000);
assert.equal(old.packages.find(p => p.key === 'ft3').baseTotal, 288500);

// 메시지 금액: 1개월 +1만, 2개월·2과목 +2만, 코트니 4달 +4만, 트렌드 오픽 재수강은 절반
const expected = {
  groupA:    { new8:180000, new16:320000, resit8:175000, resit16:310000 },
  zhaili:    { new8:170000, new16:300000, resit8:165000, resit16:290000 }, // 1개월만 +2만 (2026-12-23)
  james:     { new8:200000, new16:330000, resit8:195000, resit16:320000 }, // 16회는 +1만 (2026-12-30)
  chris:     { new8:190000, new16:330000, resit8:185000, resit16:320000 },
  courtney:  { new8:200000, new16:360000, new24:636000, resit8:195000, resit16:350000, resit24:616000 },
  jessica:   { new8:180000, new16:320000, resit8:175000, resit16:310000, new12:250000, new24:440000, resit12:245000, resit24:430000 },
  trendOpic: { new8:245000, new16:490000, resit8:122500, resit16:245000 },
};
for (const [group, prices] of Object.entries(expected)) assert.deepEqual({ ...neu.acad[group] }, prices, group);
assert.equal(neu.calcMsg('설린 도전영어', false, 8, 8).listAmt, 180000);
assert.equal(neu.calcMsg('코트니 Go-to영어', true, 24, 24).listAmt, 616000);

// 안내 문구 기본 금액이 계산 금액과 같아야 한다
const man = n => (n / 10000).toString() + '만원';
assert(neu.text.academy['설린 도전영어'].includes(man(expected.groupA.new8)) && neu.text.academy['설린 도전영어'].includes(man(expected.groupA.new16)));
assert(neu.text.academyResit['제임스 진짜영어'].includes(man(expected.james.resit8)) && neu.text.academyResit['제임스 진짜영어'].includes(man(expected.james.resit16)));
assert.equal(neu.text.academy['제임스 진짜영어'], '1개월(8회) - 20만원 / 2개월(16회) - 33만원');
assert.equal(neu.calcMsg('제임스 진짜영어', false, 16, 16).listAmt, 330000);
assert.equal(neu.calcMsg('제임스 진짜영어', true, 16, 16).listAmt, 320000);
assert.equal(neu.text.academy['짜이뤼 중국어'], '1개월(8회) - 17만원 / 2개월(16회) - 30만원');
assert.equal(neu.text.academyResit['짜이뤼 중국어'], '1개월(8회) - 16.5만원 / 2개월(16회) - 29만원');
assert(old.text.academy['짜이뤼 중국어'].includes('15만원'), '2026년 짜이뤼 문구는 그대로');
assert(neu.text.academy['코트니 Go-to영어'].includes('636,000원'));
assert(neu.text.academyResit['코트니 Go-to영어'].includes('616,000원'));
assert(neu.text.academy['제시카 탄탄영어'].includes('25만원') && neu.text.academy['제시카 탄탄영어'].includes('44만원'));
assert(neu.text.academyResit['티나 트렌드 오픽'].includes('12.25만원'));
assert(old.text.academy['설린 도전영어'].includes('17만원'), '2026년 문구는 그대로');
assert.equal(neu.text.study['원어민 회화스터디'], old.text.study['원어민 회화스터디'], '스터디 금액은 그대로');

// 패스트트랙: 아카데미 부분만 오른다(스터디 그대로)
const ft = key => neu.packages.find(p => p.key === key);
assert.equal(ft('ft3').baseTotal, 298500);
assert.equal(ft('ft2').baseTotal, 438500);
assert.equal(ft('ft6').baseTotal, 680000);
assert.equal(neu.calcFt(ft('ft3'), { acad: 8, stud: 8 }, { teacherKey: 'normal' }).payTotal, 298500);
assert.equal(neu.calcFt(ft('ft3'), { acad: 8, stud: 8 }, { teacherKey: 'courtney' }).payTotal, 318500);
assert.equal(neu.calcFt(ft('ft3'), { acad: 12, stud: 8 }, { teacherKey: 'jessicaW3' }).payTotal, 368500);
assert.equal(neu.calcFt(ft('ft4'), { acad: 24, stud: 16 }, { teacherKey: 'jessicaW3' }).payTotal, 679000);
assert.equal(ft('ft4').parts.find(p => p.id === 'stud').basePrice, 239000);

// 수강료 계산기: 금액과 상품 이름 속 숫자
const feeItem = (group, type, key) => neu.fee.academy[group][type].find(x => x.key === key);
assert.equal(feeItem('groupA', 'new', 'm1').baseAmount, 180000);
assert.equal(feeItem('groupA', 'new', 'm1').label, '1개월 (180,000 / 기준 8)');
assert.equal(feeItem('zhaili', 'new', 'm1').label, '1개월 (170,000 / 기준 8)');
assert.equal(feeItem('zhaili', 'resit', 'm1').label, '1개월 (165,000 / 기준 8)');
assert.equal(feeItem('zhaili', 'new', 'm2').baseAmount, 300000);
assert.equal(feeItem('zhaili', 'resit', 'm2').baseAmount, 290000);
assert.equal(feeItem('james', 'new', 'w4').label, '주4회 (330,000 / 기준 16)');
assert.equal(feeItem('james', 'resit', 'w4').label, '주4회 (320,000 / 기준 16)');
assert.equal(feeItem('courtney', 'new', 'm4').baseAmount, 636000);
assert.equal(feeItem('trendOpic', 'resit', 'm1').label, 'IH 미달 재수강 50% (122,500원)');
assert.equal(neu.fee.study.only.new.find(x => x.key === '16').baseAmount, 277000, '스터디는 그대로');

// 환불 계산기
assert.equal(neu.rf.academy.james.new.p16, 330000);
assert.equal(neu.rf.academy.james.resit.p16, 320000);
assert.equal(neu.rf.academy.groupA.new.p8, 180000);
assert.equal(neu.rf.academy.jessica.resit.p24, 430000);
assert.equal(neu.rf.academy.trendOpic.resit.p16, 245000);
assert.equal(neu.rf.study.only.new.p48, 657000, '스터디 환불 금액은 그대로');

console.log('PASS: 2027 academy prices switch at KST 2026-12-11 (+10,000 per month/subject), study prices unchanged, priceYear override works');
