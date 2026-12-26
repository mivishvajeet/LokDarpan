import test from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, parseInitialParams, serializeCsv } from '../src/lib/runtime-utils.mjs';

const tabs = ['map', 'parties', 'caste', 'trees', 'research'];
const years = [2009, 2014, 2019, 2024];
const layers = ['party', 'swing', 'cabinet', 'kingmakers', 'strongholds', 'context'];

test('parses valid URL state and trims the selected seat', () => {
  assert.deepEqual(
    parseInitialParams('?tab=research&year=2019&layer=swing&seat=%20AC_12%20', tabs, years, layers),
    { tab: 'research', year: 2019, layer: 'swing', seat: 'AC_12' }
  );
});

test('falls back safely for invalid tab, year, and layer values', () => {
  assert.deepEqual(
    parseInitialParams('?tab=admin&year=2099&layer=secret&seat=%20%20', tabs, years, layers),
    { tab: 'map', year: 2024, layer: 'party', seat: null }
  );
});

test('supports the current election year sentinel', () => {
  assert.equal(parseInitialParams('?year=current', tabs, years, layers).year, 'current');
});

test('quotes commas, line breaks, and embedded quotes in CSV cells', () => {
  assert.equal(csvCell('Ward 1, "North"\\nBlock'), '"Ward 1, ""North""\\nBlock"');
});

test('neutralizes spreadsheet formula prefixes in untrusted strings', () => {
  for (const value of ['=1+1', ' +SUM(A1:A2)', '\\t@cmd', '-2+3']) {
    assert.equal(csvCell(value).startsWith('"\''), true);
  }
  assert.equal(csvCell(-42), '"-42"');
});

test('serializes headers and rows with CRLF and stable empty values', () => {
  assert.equal(
    serializeCsv(['name', 'note', 'value'], [['Asha', 'safe', null], ['Ravi', 'x,y', 4]]),
    '"name","note","value"\\r\\n"Asha","safe",""\\r\\n"Ravi","x,y","4"'
  );
});
