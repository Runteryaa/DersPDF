import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { EncodingType, readAsStringAsync } from 'expo-file-system/legacy';

// 2,5 MB'lık okuyucu sayfası her açılışta diskten okunmasın.
let readerHtmlCache=null;
export async function loadReaderHtml(){
  if(!readerHtmlCache)readerHtmlCache=(async()=>{
    const asset=await Asset.fromModule(require('./pdf.reader')).downloadAsync();
    return new File(asset.localUri).text();
  })().catch(error=>{readerHtmlCache=null;throw error;});
  return readerHtmlCache;
}

// Both covers and the reader use PDF.js byte ranges. Never send the whole file over the bridge.
export async function readPdfChunk(file,size,offset,length){
  if(!Number.isSafeInteger(size)||!Number.isSafeInteger(offset)||offset<0||!Number.isInteger(length)||
    length<1||length>262144||offset+length>size)throw Error('Geçersiz PDF aralığı.');
  return readAsStringAsync(file.uri,{encoding:EncodingType.Base64,position:offset,length});
}

const thumbnailLimit=64;
export function cacheThumbnail(cache,page,uri){
  cache.delete(page);
  cache.set(page,uri);
  if(cache.size>thumbnailLimit)cache.delete(cache.keys().next().value);
}

export function missingThumbnails(cache,viewableItems){
  const missing=[];
  for(const {item} of viewableItems){
    if(!item)continue;
    if(cache.has(item))cacheThumbnail(cache,item,cache.get(item));
    else missing.push(item);
  }
  return missing;
}
