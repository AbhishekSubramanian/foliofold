'use strict';
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const assets=path.join(__dirname,'../assets');
const read=f=>new Uint8Array(fs.readFileSync(f));
const {extract,scan,issues,openPdf,curate,corrections,tesseract,textOf,words,...formats}=require('./edition.cjs');
function getAssets(){
 const fonts={};
 for(let f of 'ribd')fonts[f]=read(path.join(assets,f+'.ttf'));
 return {fonts,faces:JSON.parse(fs.readFileSync(path.join(assets,'widths.json'))),license:['Lora-OFL.txt','DejaVu-license.txt'].map(f=>fs.readFileSync(path.join(assets,f),'utf8')).join('\n'),reader:fs.readFileSync(path.join(__dirname,'reader.html'),'utf8')}
}
const pdfRoot=path.dirname(require.resolve('pdfjs-dist/package.json'));
async function pdfjs(){return import(pathToFileURL(path.join(pdfRoot,'legacy/build/pdf.min.mjs')))}
const platform={make:createCanvas,jpeg:c=>new Uint8Array(c.toBuffer('image/jpeg',90)),ocr:async c=>{
 if(!platform.recognize){
  const core=require('tesseract.js-core/tesseract-core-lstm.js'),wasm=read(require.resolve('tesseract.js-core/tesseract-core-lstm.wasm'));
  const bundled=path.join(__dirname,'../models/eng.traineddata');
  const lang=process.env.FOLIOFOLD_ENG||(fs.existsSync(bundled)?bundled:'/usr/share/tesseract-ocr/5/tessdata/eng.traineddata');
  if(!fs.existsSync(lang))throw Error('Set FOLIOFOLD_ENG to the path of eng.traineddata.');
  platform.recognize=await tesseract(core,wasm,read(lang))
 }
 return platform.recognize(new Uint8Array(c.toBuffer('image/png')))
}};
async function readFiles(inputs,mode='auto',progress=()=>{},imagePages=new Set()){
 const pages=[],A=getAssets();let meta={};
 for(const file of inputs){
  if(/\.pdf$/i.test(file)){
   const extra={standardFontDataUrl:pdfRoot+'/standard_fonts/',wasmUrl:pdfRoot+'/wasm/',cMapUrl:pdfRoot+'/cmaps/',cMapPacked:true};
   const src=await openPdf(read(file),await pdfjs(),extra);
   if(!pages.length)meta=src.info;
   try{
    for(let i=1;i<=src.doc.numPages;i++){
     const page=await extract(src,i,platform,imagePages.has(pages.length+1)?'image':mode);page.number=pages.length+1;pages.push(issues(page,A.faces));progress(page,src.doc.numPages)
    }
   }finally{await src.doc.destroy()}
  }else{
   const img=await loadImage(read(file)),scale=Math.min(1,2500/Math.max(img.width,img.height));
   const can=createCanvas(Math.round(img.width*scale),Math.round(img.height*scale)),ctx=can.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,can.width,can.height);ctx.drawImage(img,0,0,can.width,can.height);
   const page=await scan(can,platform,pages.length+1,'',imagePages.has(pages.length+1)?'image':mode);
   pages.push(issues(page,A.faces));progress(page,inputs.length)
  }
 }
 return {pages,meta}
}
module.exports={issues,readFiles,platform,getAssets,curate,corrections,textOf,words,pdfjs,...formats};
