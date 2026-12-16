const {test}=require('node:test');
const assert=require('node:assert/strict');
const {code}=require('@babel/core').transformFileSync(require.resolve('../mobile/reader-source.js'),{
  configFile:false,babelrc:false,plugins:['@babel/plugin-transform-modules-commonjs'],
});

function load(readAsStringAsync,downloadAsync){
  const mocks={
    'expo-file-system/legacy':{EncodingType:{Base64:'base64'},readAsStringAsync},
    'expo-file-system':{File:class {text(){return 'html';}}},
    'expo-asset':{Asset:{fromModule:()=>({downloadAsync})}},
  };
  const mod={};
  new Function('require','exports',code)(name=>mocks[name],mod);
  return mod;
}

test('cover and reader share one HTML load and can retry a failed download',async()=>{
  let attempts=0;
  const {loadReaderHtml}=load(null,async()=>{
    if(++attempts===1)throw Error('interrupted');
    return {localUri:'file:///reader'};
  });
  await assert.rejects(loadReaderHtml(),/interrupted/);
  assert.deepEqual(await Promise.all([loadReaderHtml(),loadReaderHtml()]),['html','html']);
  assert.equal(attempts,2);
});

test('PDF bridge reads only the requested range and rejects invalid or oversized ranges before I/O',async()=>{
  const calls=[];
  const {readPdfChunk}=load((uri,options)=>calls.push([uri,options]));
  const file={uri:'file:///test.pdf'},size=1024*1024*100;
  await readPdfChunk(file,size,size-75,75);
  await readPdfChunk(file,size,0,262144);
  for(const [offset,length] of [[0,262145],[0,0],[-1,1],[size-1,2],[0.5,1],[NaN,1]]){
    await assert.rejects(readPdfChunk(file,size,offset,length));
  }
  assert.deepEqual(calls,[
    [file.uri,{encoding:'base64',position:size-75,length:75}],
    [file.uri,{encoding:'base64',position:0,length:262144}],
  ]);
});

test('thumbnail cache evicts old pages, keeps recently viewed pages and requests missing ones again',()=>{
  const {cacheThumbnail,missingThumbnails}=load();
  const cache=new Map();
  for(let n=1;n<=500;n++)cacheThumbnail(cache,n,'thumb'+n);
  assert.equal(cache.size,64);
  assert.deepEqual(missingThumbnails(cache,[{item:1},{item:437}]),[1]);
  cacheThumbnail(cache,501,'thumb501');
  assert.deepEqual(missingThumbnails(cache,[{item:437},{item:438}]),[438]);
  cacheThumbnail(cache,437,'rotated');
  assert.equal(cache.get(437),'rotated');
  assert.equal(cache.size,64);
});
