const fs = require('node:fs');
const path = require('node:path');
module.exports = function prepareReader() {
  const script = name => fs.readFileSync(require.resolve('pdfjs-mobile/legacy/build/'+name),'utf8');
  const template = fs.readFileSync(path.join(__dirname,'reader-template.html'),'utf8');
  const asUrl = source => 'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
  const html = template.replace('__PDF_MODULE__',asUrl(script('pdf.min.mjs')))
    .replace('__PDF_WORKER__',asUrl(script('pdf.worker.min.mjs')))
    .replace('/* __JSQR__ */',()=>fs.readFileSync(require.resolve('jsqr/dist/jsQR.js'),'utf8'))
    .replace('/* __ANNOTATION_TEXT_LAYOUT__ */',()=>require('./annotation-text.cjs').toString());
  const output = path.join(__dirname,'pdf.reader');
  if (!fs.existsSync(output) || fs.readFileSync(output,'utf8') !== html) fs.writeFileSync(output,html);
};
