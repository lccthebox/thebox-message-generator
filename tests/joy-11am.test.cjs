const fs = require('node:fs');
const assert = require('node:assert/strict');

const htmlPath = process.argv[2] || 'index.html';
const html = fs.readFileSync(htmlPath, 'utf8');

assert.match(
  html,
  /'조이 미디어영어':\['오전 9시 30분','오전 11시 30분','오후 6시 30분','오후 8시 30분'\]/,
  '조이 미디어영어 시간 목록에 오전 11시 30분이 포함되어야 합니다.'
);

console.log('PASS joy 11:30am option');
