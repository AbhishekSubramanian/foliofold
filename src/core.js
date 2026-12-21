'use strict';
// Internal book model. Source pages remain individually addressable until export.
const encoder=new TextEncoder(), bytes=s=>typeof s==='string'?encoder.encode(s):s;
function concat(arr){const parts=arr.map(bytes),r=new Uint8Array(parts.reduce((n,a)=>n+a.length,0));let i=0;for(const a of parts){r.set(a,i);i+=a.length}return r}
function b64(b){let s='';for(let i=0;i<b.length;i+=0x4000)s+=String.fromCharCode(...b.subarray(i,i+0x4000));return btoa(s)}
function un64(s){const str=atob(s),out=new Uint8Array(str.length);for(let i=0;i<out.length;i++)out[i]=str.charCodeAt(i);return out}
function esc(t){return String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")}
const norm=s=>s.replace(/\s+/g,' ').trim(), joiner=s=>s.endsWith('-')?'':' ';
const cleaned=t=>String(t).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,'\uFFFD');
const flat=r=>r.map(([f,t])=>t).join('');
function words(s){return s.match(/\S+/gu)?.length||0}
function append(runs,f,text){if(!text)return;let z=runs.at(-1);if(z?.[0]===f)z[1]+=text;else runs.push([f,text])}
function par(t,type='p'){return {type,runs:[['r',cleaned(t)]]}}
function textOf(blocks){return blocks.filter(x=>x.runs).map(x=>flat(x.runs)).join('\n\n')}
function isHead(s){return s.length<=76&&/^(?:(?:chapter|part|book|section)\s+(?:\d+|[ivxlcdm]+|[a-z-]+)(?:[ .:—–-].{0,54})?|prologue|epilogue|foreword|preface|afterword|introduction|acknowledg[e]?ments|appendix(?: [a-z])?|contents|table of contents)$/i.test(s)}
function paragraphs(t,heading=true){
 return cleaned(t).replace(/\r/g,'').split(/\n\s*\n/).flatMap((p,i)=>{
  const lines=p.split('\n').map(norm).filter(Boolean),v=[];
  if(heading&&lines.length&&isHead(lines[0]))v.push(par(lines.shift(),'h'));
  if(lines.length)v.push(par(lines.reduce((a,b)=>a+joiner(a)+b)));
  return v
 })
}
function readLines(items,fonts,view){
 const lines=[];
 for(const it of items){
  if(!it.str)continue;
  const [x,y]=view.convertToViewportPoint(...it.transform.slice(4));
  const size=Math.abs(it.height)||Math.hypot(it.transform[2],it.transform[3])||11,prev=lines.at(-1);
  let l=prev;
  if(!prev||Math.abs(y-prev.y)>size*.36){
   if(!it.str.trim())continue;
   l={x,y,end:x,size,runs:[]};lines.push(l)
  }
  let t=cleaned(it.str).replace(/\s+/g,' '),name=fonts[it.fontName]||'';
  if(x>l.end+size*.17&&l.runs.length&&!l.runs.at(-1)[1].endsWith(' ')&&!t.startsWith(' '))t=' '+t;
  const f=/italic|oblique/i.test(name)?'i':/bold|black|heavy/i.test(name)?'b':'r';
  append(l.runs,f,t);l.end=x+it.width;l.size=Math.max(size,l.size)
 }
 for(const l of lines){
  l.runs[0][1]=l.runs[0][1].trimStart();l.runs.at(-1)[1]=l.runs.at(-1)[1].trimEnd();
  l.text=flat(l.runs)
 }
 return lines.filter(l=>l.text.trim())
}
function prose(lines,title,view){
 const ordered=lines.filter(l=>l.text.length>=18),long=ordered.length?ordered:lines;
 const left=Math.min(...long.map(l=>l.x)),right=Math.max(...long.map(l=>l.end)),sizes=long.map(l=>l.size).sort((a,b)=>a-b);
 const median=sizes[sizes.length>>1]||12;
 const denseList=lines.filter(l=>isHead(l.text)).length>4;
 let blocks=[],prev;
 for(let i=0;i<lines.length;i++){
  const l=lines[i],dy=l.y-(prev?.y||0),large=l.size>=median*1.17,short=l.text.length<82;
  const top=i===0,head=!denseList&&short&&((isHead(l.text)&&(top||dy>median*1.45))||(top&&(large||title&&(/^(chapter\s+)?[0-9]+$/i.test(l.text)||norm(title).toLowerCase()===norm(l.text).toLowerCase()))));
  const kind=head?'h':large&&short?'sub':'p';
  const indent=l.x-left>median*.49;
  const split=!prev||kind!=='p'||blocks.at(-1)?.type!=='p'||dy>median*1.65||dy<0||indent||prev.end<right-median*1.95||right-left<view.width*.30||/^(?:[•▪◦]|\d+[.)])\s/.test(l.text);
  if(split)blocks.push({type:kind,runs:l.runs,y:l.y,space:dy>median*1.7&&kind==='p',indent});
  else{
    const r=blocks.at(-1).runs;append(r,'r',joiner(prev.text));
    for(let [f,t] of l.runs)append(r,f,t)
  }
  prev=l
 }
 return blocks
}
function imageLocations(ops,lib,view){
 let m=view.transform,stack=[],out=[];const O=lib.OPS;
 for(let j=0;j<ops.fnArray.length;j++){
  const k=ops.fnArray[j],a=ops.argsArray[j];
  if(k===O.save||k===O.paintFormXObjectBegin){stack.push(m);if(k===O.paintFormXObjectBegin&&a?.[0])m=lib.Util.transform(m,a[0])}
  if(k===O.restore||k===O.paintFormXObjectEnd)m=stack.pop()||view.transform;
  if(k===O.transform)m=lib.Util.transform(m,a);
  if(k===O.paintImageXObject||k===O.paintInlineImageXObject){
   const [a,b,c,d,x,y]=m,w=Math.abs(a)+Math.abs(c),h=Math.abs(b)+Math.abs(d);
   if(w>5&&h>5)out.push({x:x+Math.min(a,0)+Math.min(c,0),y:y+Math.min(b,0)+Math.min(d,0),w,h})
  }
 }
 return out;
}
async function openPdf(data,lib,extra={}){
 const doc=await lib.getDocument({data,isEvalSupported:false,useWorkerFetch:false,verbosity:0,useSystemFonts:false,stopAtErrors:false,maxImageSize:36000000,...extra}).promise;
 if(doc.numPages>1600){await doc.destroy();throw Error('Choose a PDF of up to 1,600 pages.')}
 const titles={};
 async function walk(a,depth=0){
  if(depth>20)return;
  for(let row of a||[]){
   try{const d=typeof row.dest==='string'?await doc.getDestination(row.dest):row.dest;
    if(d){const n=(Number.isInteger(d[0])?d[0]:await doc.getPageIndex(d[0]))+1;titles[n]??=cleaned(row.title).trim()}}catch{}
   await walk(row.items,depth+1)
  }
 }
 await walk(await doc.getOutline().catch(()=>null));
 let info=(await doc.getMetadata().catch(()=>null))?.info||{};
 return {doc,titles,lib,info}
}
async function renderPage(page,make,edge=2350){
 const v=page.getViewport({scale:1}),s=Math.min(edge/Math.max(v.width,v.height),5);
 const vp=page.getViewport({scale:s}),canvas=make(Math.ceil(vp.width),Math.ceil(vp.height));
 await page.render({canvasContext:canvas.getContext('2d'),viewport:vp,background:'#ffffff'}).promise;
 return {canvas,s}
}
function image(canvas,io,max=1450,rect=null){
 let {x,y,w,h}=rect||{x:0,y:0,w:canvas.width,h:canvas.height};
 const scale=Math.min(1,max/Math.max(w,h)),width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
 const tmp=io.make(width,height),ctx=tmp.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,width,height);ctx.drawImage(canvas,x,y,w,h,0,0,width,height);
 const data=io.jpeg(tmp);tmp.width=1;return {type:'img',data,width,height}
}
async function scan(canvas,io,number,title,mode){
 let result=mode==='image'?null:await io.ocr(canvas),text=result?.text?.trim()||'';
 const blocks=text?paragraphs(text):[image(canvas,io)];
 return {number,title:title||'',blocks,kind:text?'ocr':'image',confidence:result?.confidence??null,review:mode!=='image',why:text?'Check transcription against the scan.':mode==='image'?'':'No text recognised. Original page retained.'}
}
async function extract(src,number,io,mode='auto'){
 const {doc,titles,lib}=src,p=await doc.getPage(number),view=p.getViewport({scale:1}),title=titles[number]||'';
 try{
  const tc=mode==='auto'?await p.getTextContent({disableNormalization:true}).catch(()=>null):null;
  const ops=tc?await p.getOperatorList():null;
  let fonts={};
  for(let f of Object.keys(tc?.styles||{})){try{fonts[f]=p.commonObjs.get(f).name}catch{}}
  const lines=tc?readLines(tc.items,fonts,view):[];
  const regions=ops?imageLocations(ops,lib,view):[],big=regions.some(r=>r.w*r.h>view.width*view.height*.57);
  if(mode!=='auto'||!lines.length){
   const {canvas}=await renderPage(p,io.make,mode==='image'?1550:2500);
   try{
    if(number===1&&mode==='auto'&&doc.numPages>1){
     const tiny=io.make(40,40),ctx=tiny.getContext('2d');ctx.drawImage(canvas,0,0,40,40);
     const px=ctx.getImageData(0,0,40,40).data;let colour=0;
     for(let j=0;j<px.length;j+=4)if(Math.max(px[j],px[j+1],px[j+2])-Math.min(px[j],px[j+1],px[j+2])>42)colour++;
     if(colour>240)return {...await scan(canvas,io,number,title,'image'),review:true,why:'Possible colour cover. Kept as artwork. Check before export.'}
    }
    return await scan(canvas,io,number,title,mode)
   }finally{canvas.width=1}
  }
  let blocks=prose(lines,title,view);
  const warnings=[];
  if(big)warnings.push('Large page image with embedded text. Check for missing captions or figures.');
  if(regions.length&&!big){
   if(regions.length>24)warnings.push('Complex illustration layout. Compare the source.');
   else{
    const {canvas,s}=await renderPage(p,io.make,1700);
    for(let r of regions){
     const item=image(canvas,io,1100,{x:s*r.x,y:s*r.y,w:s*r.w,h:s*r.h});
     const idx=blocks.findIndex(l=>l.y>r.y+r.h*.4);item.y=r.y;blocks.splice(idx<0?blocks.length:idx,0,item)
    }
    canvas.width=1
   }
  }
  if(lines.some((l,i)=>i&&l.y<lines[i-1].y-5)||lines.some(l=>l.end>view.width*1.03))warnings.push('Check column and line order.');
  if(/\ufffd|[\uE000-\uF8FF]/u.test(textOf(blocks)))warnings.push('Unmapped characters. Try OCR or preserve the original page.');
  if(textOf(blocks).length>180000)throw Error('Too much text on one page. Try image mode.');
  const tail=lines.at(-1);
  return {number,title,blocks,kind:'text',review:!!warnings.length,why:warnings.join(' '),flow:tail.end>=Math.max(...lines.map(x=>x.end))-tail.size*.6}
 }finally{p.cleanup()}
}
function issues(page,faces){
 const unsupported=[...new Set(Array.from(textOf(page.blocks)).filter(t=>!(/\s/u.test(t)||faces.r[t]||faces.d[t])))];
 if(unsupported.length){page.review=true;page.missing=true;page.why='PDF typeface lacks '+unsupported.slice(0,4).join(' ')+'. Keep the original page for PDF export.'}
 return page
}
function curate(pages,meta){
 const sections=[];let prev;
 for(const page of pages){
  const head=page.blocks.find(b=>b.type==='h');
  const label=page.title||(!page.noHead&&head&&flat(head.runs));
  if(!sections.length||label||page.number===2&&pages[0].why?.startsWith('Possible colour cover')){
   sections.push({title:label||(page.number===1&&page.why?.startsWith('Possible colour cover')?'Cover':meta.title),blocks:[],page:page.number});prev=null
  }
  const section=sections.at(-1);
  for(const [j,raw] of page.blocks.entries()){
   let b={...raw,source:page.number};
   if(b.runs)b.runs=b.runs.map(x=>[...x]);
   if(j===0&&prev?.flow&&b.type==='p'&&!b.indent&&section.blocks.at(-1)?.type==='p'&&page.kind==='text'){
    const r=section.blocks.at(-1).runs;append(r,'r',joiner(flat(r)));for(const [f,t] of b.runs)append(r,f,t)
   }else section.blocks.push(b)
  }
  prev=page
 }
 const flatBlocks=sections.flatMap(a=>a.blocks);
 const strip=s=>s.replace(/\s/g,'');
 if(strip(textOf(flatBlocks))!==strip(pages.map(p=>textOf(p.blocks)).join('')))throw Error('Content check failed.');
 const pics=flatBlocks.filter(b=>b.type==='img');pics.forEach((b,i)=>b.id=i);
 return {sections,pics,meta,words:words(textOf(flatBlocks)),pages:pages.length}
}
function corrections(page,text,title){
 if(!norm(text))throw Error('Keep at least one word, or preserve this page as an image.');
 if(page.blocks.some(b=>b.type==='img'))throw Error('This page includes artwork. Use image mode to preserve its layout.');
 return {number:page.number,kind:'edited',review:false,title:cleaned(title),blocks:paragraphs(text),why:''}
}
async function tesseract(factory,wasm,trained){
 const mod=await factory({wasmBinary:wasm,printErr:()=>{},print:()=>{}});
 mod.FS.writeFile('eng.traineddata',trained);
 const api=new mod.TessBaseAPI();
 if(api.Init(null,'eng',1,null)!==0)throw Error('Could not start English OCR.');
 api.SetVariable('user_defined_dpi','300');
 return data=>{
  mod.FS.writeFile('/input',data);
  try{
   if(api.SetImageFile(1,0)===1)throw Error('Could not read scan.');
   const text=api.GetUTF8Text(),confidence=api.MeanTextConf();
   return {text,confidence}
  }finally{api.Clear();mod.FS.unlink('/input')}
 }
}
