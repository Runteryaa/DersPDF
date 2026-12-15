// node --test tests/notebook.test.cjs — defter PDF'i geçerli ve istenen sayıda sayfa içeriyor.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PDFDocument } = require('pdf-lib');
const { code } = require('@babel/core').transformFileSync(require.resolve('../mobile/notebook.js'), {
  configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-modules-commonjs'],
});

function load(written) {
  class File {
    constructor(dir, name) { this.uri = 'file:///cache/' + name; this.exists = true; this.size = 1; }
    writeSync(bytes) { written.bytes = bytes; this.size = bytes.length; }
  }
  const mocks = { 'pdf-lib': require('pdf-lib'), 'expo-file-system': { File, Paths: { cache: 'cache' } } };
  const mod = {};
  new Function('require', 'exports', code)(name => mocks[name], mod);
  return mod;
}

for (const template of ['lined', 'grid', 'dots', 'blank']) {
  test(`notebook template ${template} makes a valid PDF with the requested pages`, async () => {
    const written = {};
    const { createNotebookFile } = load(written);
    const asset = await createNotebookFile({ name: 'Fizik / Defter:1', template, pages: 7 });
    assert.equal(asset.name, 'Fizik Defter 1.pdf');
    assert.equal(asset.shared, true);
    const doc = await PDFDocument.load(written.bytes);
    assert.equal(doc.getPageCount(), 7);
  });
}
