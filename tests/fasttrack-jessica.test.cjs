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

assert(html.includes("'제시카 탄탄영어 (주2회)'"));
assert(html.includes("'제시카 탄탄영어 (주3회)'"));
assert(html.includes('<option value="jessicaW2">제시카 탄탄영어 (주2회)</option>'));
assert(html.includes('<option value="jessicaW3">제시카 탄탄영어 (주3회)</option>'));

const context = vm.createContext({});
vm.runInContext(
  block('const FT_PACKAGES =', 'const _today =') +
  block('const FT_COURTNEY_EXTRA =', 'function ftFeeGetCourtneySurcharge') +
  ';globalThis.packages=FT_PACKAGES;globalThis.calc=ftCommonCalc;',
  context,
);

const byKey = key => context.packages.find(pkg => pkg.key === key);
assert.equal(context.calc(byKey('ft3'), {acad:8, stud:8}, {teacherKey:'normal'}).payTotal, 288500);
assert.equal(context.calc(byKey('ft3'), {acad:8, stud:8}, {teacherKey:'courtney'}).payTotal, 308500);
assert.equal(context.calc(byKey('ft3'), {acad:8, stud:8}, {teacherKey:'jessicaW2'}).payTotal, 288500);
assert.equal(context.calc(byKey('ft3'), {acad:12, stud:8}, {teacherKey:'jessicaW3'}).payTotal, 358500);
assert.equal(context.calc(byKey('ft3'), {acad:12, stud:8}, {teacherKey:'jessicaW3', isResit:true}).payTotal, 353500);
assert.equal(context.calc(byKey('ft2'), {acad:24, stud:8}, {teacherKey:'jessicaW3'}).payTotal, 538500);
assert.equal(context.calc(byKey('ft4'), {acad:24, stud:16}, {teacherKey:'jessicaW3'}).payTotal, 659000);

console.log('PASS: Jessica weekly variants appear in fast-track messaging and use 8/16 or 12/24 pricing');

