const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function sourceBetween(source, start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  assert(from >= 0 && to > from, `Source boundary missing: ${start}`);
  return source.slice(from, to);
}

function calculate(source) {
  const elements = new Map();
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, { value: '', checked: false });
      return elements.get(id);
    },
  };
  const context = vm.createContext({
    document,
    moneyFmt: amount => new Intl.NumberFormat('en-US').format(amount),
    clamp: (value, min, max) => Math.max(min, Math.min(max, value)),
  });
  const conversion = sourceBetween(source, 'const STUDY_PLANS =', 'const THEBOX_SCHEDULE_LINK');
  const refund = sourceBetween(source, 'const RF_PRICES=', "document.getElementById('btnCopyRefund').addEventListener");
  vm.runInContext(`${conversion}\n${refund}`, context);
  const result = vm.runInContext(`JSON.stringify({
    sale: calcStudyMsgAmount('16').amt,
    conversions: [[16,48,277000],[16,96,260000],[32,48,494000],[32,96,494000],[48,96,657000]]
      .map(args => calcStudyConversion(...args))
  })`, context);
  function refundResult(group, category, sessions, used, paid) {
    for (const [id, value] of Object.entries({
      rfCat: category, rfGroup: group, rfPayType: 'new',
      rfPaidSessions: sessions, rfUsedSessions: used, rfPaidAmountInput: paid ?? '',
    })) document.getElementById(id).value = value;
    document.getElementById('rfOverride').checked = paid !== undefined;
    vm.runInContext('calcRefund()', context);
    return document.getElementById('previewRefund').textContent;
  }
  return {
    ...JSON.parse(result),
    refunds: [
      refundResult('only', 'study', 16, 8),
      refundResult('only', 'study', 16, 8, 260000),
      refundResult('only', 'study', 32, 8),
      refundResult('groupA', 'academy', 16, 8, 300000),
    ],
  };
}

function raiseSalePrice(source, catalog, nextSection, pattern, replacement) {
  const original = sourceBetween(source, catalog, nextSection);
  const changed = original.replace(pattern, replacement);
  assert.notEqual(changed, original, `Synthetic price change did not apply: ${catalog}`);
  return source.replace(original, changed);
}

const baseline = calculate(html);
const higherStudy = raiseSalePrice(html, 'const STUDY_PLANS =', 'const STUDY_CONVERSION_CURRENT =', /(key:'16',[^\n]*price:)277000/, (_, prefix) => prefix + '340000');
const higherPrices = raiseSalePrice(higherStudy, 'const ACAD_PRICES =', 'function getAcadPriceGroup', /(new8:)170000/, (_, prefix) => prefix + '199000');
const changed = calculate(higherPrices);
assert.equal(changed.sale, 340000);
assert.deepEqual(changed.refunds, baseline.refunds, 'sale prices must not change historical refunds');
assert.match(changed.refunds[1], /110,000원/);
assert.deepEqual(changed.conversions, baseline.conversions, 'sale prices must not change any conversion amount or benefit');
assert.equal(changed.conversions[2].payment, 163000);
assert.equal(changed.conversions[2].savings, 174000);
console.log('PASS: synthetic sale price changes preserve four refund and five conversion results.');
