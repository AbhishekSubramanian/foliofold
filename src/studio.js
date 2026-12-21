'use strict';
const $=id=>document.getElementById(id), pack=JSON.parse($('pack').textContent);
$('pack').remove();
const A={fonts:Object.fromEntries(Object.entries(pack.fonts).map(([f,d])=>[f,un64(d)])),faces:pack.faces,license:pack.license,reader:pack.reader};
const icons={plus:'M5 12h14M12 5v14',lock:'M5 10h14v11H5ZM8 10V7a4 4 0 018 0v3M12 14v3',arrow:'M4 12h16M14 6l6 6-6 6',down:'M12 3v13M6 10l6 6 6-6M4 16v5h16v-5',check:'M4 12l5 5L20 6',pdf:'M6 2h8l5 5v15H6ZM14 2v6h5M9 12h7M9 16h5',epub:'M2 5q4-2 10 1 5-3 10-1v15q-5-2-10 1-6-3-10-1ZM12 6v15',html:'M8 6l-6 6 6 6M16 6l6 6-6 6M14 4l-4 16'};
const icon=id=>'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[id]+'"/></svg>';
document.querySelectorAll('[data-ico]').forEach(el=>el.innerHTML=icon(el.dataset.ico));
let files=[],pages=[],sources=[],results=[],index=0,lib,worker,abort=false,stage='start',ttl,native=null,saveJob=null,serial=0;
const sizeLabel=n=>n>1048575?(n/1048576).toFixed(1)+' MB':Math.ceil(n/1024)+' KB';
const pause=()=>new Promise(f=>setTimeout(f,14));
const show=id=>{stage=id;for(const e of document.querySelectorAll('main>section'))e.hidden=e.id!==id;window.scrollTo(0,0)};
function notify(text,time=4100){clearTimeout(ttl);$('toast').textContent=text;$('toast').hidden=false;ttl=setTimeout(()=>$('toast').hidden=true,time)}
function popup(title,inner,wide=false){$('modalTitle').textContent=title;$('modalBody').innerHTML=inner;$('modal').classList.toggle('wide',wide);if(!$('modal').open)$('modal').showModal();$('modal').scrollTop=0}
function btn(doit,label,key='',cls=''){return '<button class="'+cls+'" data-do="'+doit+'" data-k="'+key+'">'+label+'</button>'}
const error=e=>popup('One thing to check','<p>'+esc(e.message||e)+'</p>'+btn('close','Got it','','primary'));
function busy(text,status,phase='',value){show('busy');$('task').textContent=text;$('detail').textContent=status;$('phase').textContent=phase;if(value!=null)$('progress').value=value;else $('progress').removeAttribute('value')}
const modeMessage={auto:'Read selectable text first. Recognise English scans when text is missing. Keep likely colour covers as images.',image:'Best for illustrated pages and complex layouts. Page images keep their layout. Text size and search are limited.',ocr:'Ignore embedded text and run English OCR on every page. Check each transcription before exporting.'};
$('mode').onchange=()=>$('method').textContent=modeMessage[$('mode').value];$('mode').onchange();
function list(){
 if(!files.length){show('start');return}
 show('queue');
 $('list').innerHTML=files.map(({file,rotation},i)=>'<div class="file"><span class="order">'+(i+1)+'</span><div><strong>'+esc(file.name)+'</strong><small>'+sizeLabel(file.size)+(rotation?' · '+rotation+'°':'')+'</small></div>'+(!isPDF(file)?btn('rotate','↻',i):'')+ (i?btn('up','↑',i):'')+(i<files.length-1?btn('down','↓',i):'')+btn('remove','×',i)+'</div>').join('');
 document.querySelectorAll('.file button').forEach(b=>b.setAttribute('aria-label',({rotate:'Rotate clockwise',remove:'Remove file',up:'Move up',down:'Move down'})[b.dataset.do]+' '+(+b.dataset.k+1)))
}
const isPDF=f=>/\.pdf$/i.test(f.name)||f.type==='application/pdf';
function addFiles(input){
 let next=[...input];if(!next.length)return;
 if(next.some(f=>!isPDF(f)&&!(/\.(png|jpe?g|webp)$/i.test(f.name)||/^image\/(jpeg|png|webp)$/.test(f.type))))throw Error('Choose PDF, JPG, PNG or WebP files.');
 if(next.length+files.length>300||[...next,...files.map(x=>x.file)].reduce((a,f)=>a+f.size,0)>96*1024*1024)throw Error('Use a batch of up to 300 files and 96 MB. Split larger books into volumes.');
 if(next.every(f=>!isPDF(f)))next.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
 files.push(...next.map(file=>({file,rotation:0})));list()
}
$('files').onchange=e=>{try{addFiles(e.target.files)}catch(e){error(e)}finally{$('files').value=''}};
window.addEventListener('dragover',e=>e.preventDefault());window.addEventListener('drop',e=>{e.preventDefault();if(['start','queue'].includes(stage))try{addFiles(e.dataTransfer.files)}catch(e){error(e)}});
function moduleURL(key){return URL.createObjectURL(new Blob([un64(pack[key])],{type:'text/javascript'}))}
async function pdfLib(){
 if(!lib){lib=await import(moduleURL('pdf'));lib.GlobalWorkerOptions.workerSrc=moduleURL('worker')}
 return lib
}
class EmbeddedBinaryData {
 async fetch({kind,filename}){if(!Object.hasOwn(pack.binary,filename))throw Error('Unsupported PDF font or codec');return un64(pack.binary[filename])}
}
let ocrReject;
function shutdown(){worker?.terminate();worker=null;if(ocrReject){ocrReject(new Error('Cancelled'));ocrReject=null}}
async function ocr(canvas){
 if(!worker){
  const url=moduleURL('ocr');worker=new Worker(url);URL.revokeObjectURL(url);
  worker.postMessage({wasm:un64(pack.wasm),data:un64(pack.eng)})
 }
 let png=await (await new Promise(r=>canvas.toBlob(r,'image/png'))).arrayBuffer();
 if(abort)throw Error('Cancelled');
 return new Promise((ok,no)=>{
  ocrReject=no;
  worker.onmessage=e=>{ocrReject=null;if(e.data.error)no(Error(e.data.error));else ok(e.data)};
  worker.onerror=()=>no(Error('OCR could not start. Try an up-to-date browser or choose original page images.'));
  worker.postMessage({png},[png])
 })
}
const io={make:(w,h)=>{const v=document.createElement('canvas');v.width=w;v.height=h;return v},jpeg:c=>un64(c.toDataURL('image/jpeg',.9).split(',')[1]),ocr};
async function photo(entry){
 const img=await createImageBitmap(entry.file,{imageOrientation:'from-image'});
 const s=Math.min(1,2500/Math.max(img.width,img.height)),w=Math.round(img.width*s),h=Math.round(img.height*s);
 const c=entry.rotation%180?io.make(h,w):io.make(w,h),ctx=c.getContext('2d');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.translate(c.width/2,c.height/2);ctx.rotate(entry.rotation*Math.PI/180);ctx.drawImage(img,-w/2,-h/2,w,h);img.close();return c
}
function resetData(){shutdown();for(let s of sources)s.doc?.destroy().catch(()=>{});sources=[];results=[];pages=[];index=0;serial++;$('outputs').replaceChildren();$('samplePage').replaceChildren();$('modalBody').replaceChildren()}
function reset(){resetData();files=[];show('start')}
async function convert(){
 resetData();abort=false;$('cancel').hidden=false;
 let mode=$('mode').value,meta={},picBytes=0;
 try{
  for(let [f,entry] of files.entries()){
   const file=entry.file;busy('Opening book',file.name);await pause();
   const src=isPDF(file)?await openPdf(new Uint8Array(await file.arrayBuffer()),await pdfLib(),{BinaryDataFactory:EmbeddedBinaryData}):{entry};sources.push(src);
   if(f===0)meta=src.info||{};
   const N=src.doc?.numPages||1;
   for(let j=1;j<=N;j++){
    if(abort)throw Error('Cancelled');
    busy('Making pages readable','Page '+j+' of '+N+(files.length>1?' · File '+(f+1)+' of '+files.length:''),'Reading text and checking for scans. Keep this window open.',(f+(j-1)/N)/files.length);
    if(j%3===1)await pause();
    let page;
    if(src.doc)page=await extract(src,j,io,mode);
    else{const c=await photo(entry);page=await scan(c,io,1,'',mode);c.width=1}
    Object.assign(page,{file:f,local:j,number:pages.length+1});issues(page,A.faces);
    for(let b of page.blocks)if(b.data)picBytes+=b.data.length;
    if(picBytes>66*1024*1024||pages.length>=1600)throw Error('This batch is too large for mobile memory. Split it into smaller volumes.');
    pages.push(page)
   }
  }
  if(abort)throw Error('Cancelled');
  shutdown();
  $('title').value=String(meta.Title&&!/^untitled$/i.test(meta.Title)?meta.Title:files[0].file.name.replace(/\.[^.]+$/,'')).slice(0,160);
  $('author').value=String(meta.Author&&!/^anonymous$/i.test(meta.Author)?meta.Author:'').slice(0,140);
  show('review');preview();
 }catch(e){resetData();list();if(!abort)error(/password/i.test(e.message)?Error('Choose an unlocked copy. Encrypted PDFs cannot be imported.'):e)}
}
function meta(){return {title:norm($('title').value)||'Untitled',author:norm($('author').value),language:$('lang').value,paper:$('paper').value,size:$('size').value}}
function preview(){
 let p=pages[index],m=meta(),left=pages.filter(p=>p.review).length;
 $('count').textContent=pages.length+' source pages · '+pages.reduce((a,b)=>a+words(textOf(b.blocks)),0).toLocaleString()+' words · '+pages.filter(p=>p.kind==='ocr').length+' OCR';
 $('samplePage').className='paper '+m.paper+' '+m.size;
 $('samplePage').innerHTML=renderBlocks(p,true);$('samplePage').scrollTop=0;
 $('page').textContent='Source page '+(index+1)+' / '+pages.length+' · Inspect';
 $('alert').textContent=left?'Check '+left+' flagged page'+(left===1?'':'s')+'   →':'No open flags · Compare with source   →';
 $('alert').className=left?'':'clear';
 for(let b of document.querySelectorAll('.step button'))b.disabled=b.dataset.do==='left'&&index===0||b.dataset.do==='right'&&index===pages.length-1
}
$('size').onchange=$('paper').onchange=preview;
async function getOriginal(p){
 const src=sources[p.file];
 if(!src.doc)return photo(src.entry);
 const pdfPage=await src.doc.getPage(p.local);
 try{return (await renderPage(pdfPage,io.make,1800)).canvas}finally{pdfPage.cleanup()}
}
async function inspect(i){
 index=i;preview();const p=pages[i],q=++serial,hasPic=p.blocks.some(b=>b.type==='img');
 const title=p.title||flat(p.blocks.find(b=>b.type==='h')?.runs||[]);
 popup('Review · '+(i+1)+' / '+pages.length,
 '<div class="controls">'+(i?btn('inspect','← Previous',i-1):'')+(i<pages.length-1?btn('inspect','Next →',i+1):'')+btn('flag','Next flag')+btn('jump','Go to page')+'</div>'+
 '<p class="mini">'+esc(p.kind==='ocr'?'English OCR · '+p.confidence+'% mean confidence':p.kind==='text'?'Embedded text':p.kind==='image'?'Original page image':'Edited transcription')+' '+esc(p.why||'')+'</p>'+
 '<div class="proof"><div><div id="original">Loading original…</div><div class="controls">'+btn('zoom','Zoom original')+btn('keep','Keep as image')+btn('redo','Recognise again')+btn('restore','Restore')+'</div></div>'+
 '<div><label for="sectionName">Chapter label · blank to omit from contents</label><input id="sectionName" maxlength="150" value="'+esc(title)+'"><label for="transcript">Reading text</label><textarea spellcheck="false" id="transcript" '+(hasPic?'readonly':'')+'>'+esc(textOf(p.blocks))+'</textarea><small>'+(hasPic?'Artwork preserved. Use Recognise again to create a text version.':'Separate paragraphs with a blank line. Edits reset inline emphasis on this page.')+'</small><p id="reviewError" role="status"></p>'+btn('accept','Confirm page','','primary')+(p.review&&pages.some((other,t)=>other.review&&t!==i)?btn('continue','Confirm & check next flag','','secondary'):'')+'</div></div>',true);
 try{
  const c=await getOriginal(p);
  if(q===serial&&$('original'))$('original').innerHTML='<img alt="Original page" src="'+c.toDataURL('image/jpeg',.9)+'">';
  c.width=1
 }catch{if(q===serial&&$('original'))$('original').textContent='Unable to render the original. Check the source file.'}
}
function nextFlag(){const j=pages.findIndex((p,i)=>p.review&&i>index),i=j<0?pages.findIndex(p=>p.review):j;if(i<0&&$('modal').open){$('modal').close();return}inspect(i<0?index:i)}
async function changePage(op){
 const p=pages[index],pageIdx=index,src=sources[p.file];abort=false;
 popup('Processing page','<p>Checking the source. Please wait…</p>');let seq=++serial;
 try{
  let a;
  if(op==='restore'&&src.doc)a=await extract(src,p.local,io,$('mode').value);
  else{
   const canvas=await getOriginal(p);
   a=await scan(canvas,io,p.number,p.title,op==='keep'?'image':op==='redo'?'ocr':$('mode').value);canvas.width=1;shutdown()
  }
  if(seq!==serial)return;
  pages[pageIdx]=issues({...a,number:p.number,file:p.file,local:p.local},A.faces);
  if($('modal').open)inspect(pageIdx);else preview()
 }catch(e){shutdown();if(seq===serial)error(e)}
}
const TYPES={pdf:'application/pdf',epub:'application/epub+zip',html:'text/html',zip:'application/zip'};
function filename(ext){return (meta().title.replace(/[^\p{L}\p{N}._ -]/gu,'').replace(/^[. ]+/,'').trim().slice(0,66)||'Reading edition')+'.'+ext}
function save(ext,data){
 if(native){
  if(saveJob){notify('Finish the current save first.');return}
  saveJob={data,at:0};native.postMessage(JSON.stringify({name:filename(ext),type:ext,bytes:data.length}));return
 }
 if(location.hostname==='appassets.androidplatform.net'){notify('Save unavailable. Update Android System WebView and restart.');return}
 const url=URL.createObjectURL(new Blob([data],{type:TYPES[ext]})),a=document.createElement('a');a.href=url;a.download=filename(ext);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),45000)
}
window.addEventListener('message',e=>{
 if(e.data!=='foliofold-local'||!e.ports[0]||native||location.hostname!=='appassets.androidplatform.net')return;
 native=e.ports[0];native.onmessage=({data})=>{
  if(!saveJob)return;
  if(data==='next'){
   let {at,data:buf}=saveJob,part=buf.subarray(at,at+131072);saveJob.at+=part.length;
   native.postMessage(part.length?b64(part):'end');return
  }
  saveJob=null;notify(data==='saved'?'File saved.':data==='cancel'?'Save cancelled.':'Could not save. Try another location.')
 }
});
async function generate(){
 $('modal').close();$('cancel').hidden=true;results=[];const model=curate(pages,meta());
 const failures=[];
 for(const [k,name,hint,fn] of [['html','Offline reader','Full screen, notes and themes',makeHTML],['epub','EPUB','Reflowable · Send to Kindle',makeEPUB],['pdf','Phone PDF','Fixed pages · Chapter links',makePDF]]){
  busy('Typesetting',name,'Preparing '+(results.length+failures.length+1)+' of 3 editions',(results.length+failures.length)/3);await pause();
  try{results.push({k,name,hint,data:fn(model,A)})}catch(e){failures.push(name+' · '+e.message)}
 }
 if(!results.length){show('review');throw Error(failures.join(' '))}
 $('bookTitle').textContent=model.meta.title;
 $('ready').textContent=model.pages+' source pages · '+model.sections.length+' sections · '+model.words.toLocaleString()+' words';
 $('note').textContent=failures.join(' ')+' '+(pages.some(p=>p.review)?'Unconfirmed pages remain. Compare with the source before relying on the text.':'Save your files before closing. Check the results against the original.');
 $('outputs').innerHTML=results.map(({name,k,hint,data},i)=>'<button class="out" data-do="save" data-k="'+i+'"><span data-ico>'+icon(k)+'</span><div><strong>'+name+' · '+sizeLabel(data.length)+'</strong><small>'+hint+'</small></div>'+icon('down')+'</button>').join('');
 $('readrow').hidden=!results.some(r=>r.k==='html');$('keepBook').textContent='Keep on shelf';show('done')
}
function back(){resetData();list()}
async function act(a,k){
 if($('modal').open&&$('transcript')&&['inspect','close','flag','jump','redo','restore','keep'].includes(a)&&($('transcript').value!==$('transcript').defaultValue||$('sectionName').value!==$('sectionName').defaultValue)){
   $('reviewError').textContent='Confirm your changes first, or ';
   $('reviewError').insertAdjacentHTML('beforeend',btn('revert','discard these edits','','link'));return
 }
 let j=Number(k);
 switch(a){
 case 'pick':$('files').click();break;
 case 'read':readHere(results.find(r=>r.k==='html').data);break;
 case 'shelf':await shelfList();break;
 case 'keepBook':await keepBook();break;
 case 'shelfRead':{const b=await shelfOp('get',k);if(b){$('modal').close();readHere(b.html)}else await shelfList();break}
 case 'forget':popup('Remove from shelf?','<p>This removes this local edition and its in-app notes. Your exported files stay where you saved them.</p>'+btn('deleteBook','Remove edition',k,'primary')+btn('shelf','Cancel','','secondary'));break;
 case 'deleteBook':await shelfOp('delete',k);try{localStorage.removeItem(k)}catch{}await shelfList();break;
 case 'sample':files=[];addFiles([new File([un64(pack.sample)],'Lanterns at the Shore.pdf',{type:'application/pdf'})]);break;
 case 'reset':reset();break;
 case 'about':popup('About Foliofold','<p>For single-column books and English scans. Choose an unlocked PDF or ordered JPG, PNG or WebP images. Use clear, upright photos with even lighting.</p><p>All processing happens here. No account, analytics or book uploads. The studio keeps a book on this device only when you choose Keep on shelf. Notes and positions use local storage when available. Clearing app or browser data can remove them. Export a separate copy. Your chosen save location may be cloud-backed.</p><p>Tap the centre of the reader to hide the controls. Tap again to bring them back. Swipe left or right for chapters. Tap near either edge to move one screen.</p><p>Check OCR, chapter labels, multi-column layouts, headers and diagrams. Use page images for complex layouts or scripts the PDF fonts do not cover. Image pages are compressed copies and cannot be searched.</p><p>Up to 96 MB of input, 300 files or 1,600 pages. Large image collections may need smaller batches.</p><details><summary>Privacy and storage</summary><p>Foliofold uses the files you select to create reading editions. This build has no trackers, servers or accounts. A system file picker or a cloud storage provider you choose may transfer files separately. Books saved on your shelf, bookmarks and reading positions are stored locally. Remove a shelf book to remove its saved copy and notes. Clearing site or app storage erases all local books and reading data. Delete any exported files separately.</p></details><details><summary>Licences and credits</summary><pre>'+esc(pack.legal+'\n'+A.license)+'</pre></details>');break;
 case 'close':serial++;$('modal').close();break;
 case 'remove':files.splice(j,1);list();break;
 case 'rotate':files[j].rotation=(files[j].rotation+90)%360;list();break;
 case 'up':case 'down':{const t=j+(a==='up'?-1:1);[files[t],files[j]]=[files[j],files[t]];list();break}
 case 'convert':await convert();break;
 case 'cancel':abort=true;shutdown();$('detail').textContent='Stopping after this page…';break;
 case 'back':confirmBack();break;
 case 'discard':$('modal').close();back();break;
 case 'review':results=[];show('review');preview();break;
 case 'left':case 'right':index=Math.max(0,Math.min(pages.length-1,index+(a==='left'?-1:1)));preview();break;
 case 'edit':await inspect(index);break;
 case 'inspect':await inspect(j);break;
 case 'zoom':$('original').classList.toggle('zoom');break;
 case 'flag':nextFlag();break;
 case 'jump':popup('Go to source page','<input id="jumpNo" type="number" inputmode="numeric" min="1" max="'+pages.length+'" value="'+(index+1)+'">'+btn('go','Open','','primary'));break;
 case 'go':{const num=Number($('jumpNo').value);if(pages[num-1])await inspect(num-1);break}
 case 'revert':await inspect(index);break;
 case 'continue':case 'accept':{
  let p=pages[index],t=$('transcript').value,label=norm($('sectionName').value);
  if(t!==textOf(p.blocks)){if(!norm(t)){$('reviewError').textContent='Enter text or choose Keep as image.';return}
   p=issues({...corrections(p,t,label),file:p.file,local:p.local},A.faces)
  }
  pages[index]={...p,title:label,noHead:!label,review:!!p.missing};
  $('modal').close();preview();if(a==='continue')nextFlag();break
 }
 case 'redo':case 'keep':case 'restore':await changePage(a);break;
 case 'finish':{
  if(!norm($('title').value)){$('title').focus();return}
  const cnt=pages.filter(p=>p.review).length;
  if(cnt)popup('Review before saving?','<p>'+cnt+' pages still need a check. OCR and complex layouts can introduce mistakes.</p>'+btn('flag','Review pages','','primary')+btn('proceed','Create with unconfirmed text','','secondary'));
  else await generate();break
 }
 case 'proceed':await generate();break;
 case 'save':save(results[j].k,results[j].data);break;
 case 'all':save('zip',archive(results.map(r=>[filename(r.k),r.data])));break
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b&&!b.disabled)act(b.dataset.do,b.dataset.k).catch(error)});

// Only the studio's own generated HTML is ever stored or opened in this frame.
const frame=$('inBook');
function readHere(data){
 const doc=new TextDecoder().decode(data);
 frame.srcdoc=doc.replace('<html lang=','<html data-studio="'+(native?'native':'browser')+'" lang=');
 frame.hidden=false;
 document.documentElement.classList.add('reading');frame.focus()
}
function closeBook(){
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 native?.postMessage('focus-off');frame.hidden=true;frame.removeAttribute('srcdoc');
 document.documentElement.classList.remove('reading')
}
window.addEventListener('message',e=>{
 if(frame.hidden||e.source!==frame.contentWindow)return;
 if(e.data==='book-close')closeBook();
 if(e.data==='focus-on'||e.data==='focus-off')native?.postMessage(e.data)
});
window.folioBack=()=>{
 if(!frame.hidden){frame.contentWindow.postMessage('book-back','*');return true}
 if($('modal').open){act('close');return true}
 if(stage==='busy'){if(!$('cancel').hidden)act('cancel');return true}
 if(stage==='done'){act('review');return true}
 if(stage==='review'){confirmBack();return true}
 if(stage==='queue'){reset();return true}
 return false
};
function confirmBack(){
 popup('Return to files?','<p>Your selected files will stay in order. Current corrections will be cleared.</p>'+btn('discard','Return to files','','primary')+btn('close','Keep editing','','secondary'))
}
function shelfOp(op,data){
 return new Promise((resolve,reject)=>{
  const fail=()=>reject(Error('Device storage unavailable. Save the HTML file to keep a copy.'));
  const open=indexedDB.open('foliofold-books',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('books',{keyPath:'id'});
  open.onerror=open.onblocked=fail;
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction('books',['put','delete'].includes(op)?'readwrite':'readonly');
   const store=tx.objectStore('books'),q=store[op](data);
   tx.oncomplete=()=>{db.close();resolve(q.result)};
   tx.onabort=tx.onerror=()=>{db.close();fail()}
  }
 })
}
async function shelfList(){
 const keys=await shelfOp('getAllKeys'),list=[];
 for(const id of keys){const b=await shelfOp('get',id);if(b&&/^foliofold\.[0-9a-f]+$/.test(b.id))list.push({title:b.title,id:b.id,by:b.by,date:b.date})}
 $('shelfLink').hidden=!list.length;
 if(!list.length){$('modal').close();notify('Shelf is empty.');return}
 popup('My shelf','<p>Stored on this device. Export a separate copy to keep your book if app data is cleared.</p>'+list.sort((a,b)=>b.date-a.date).map(b=>'<div class="rowBook">'+btn('shelfRead',esc(b.title)+'<small>'+esc(b.by||'Reading edition')+'</small>',b.id)+btn('forget','Remove',b.id,'link')+'</div>').join(''))
}
async function keepBook(){
 const html=results.find(r=>r.k==='html').data,m=meta();
 const id=new TextDecoder().decode(html).match(/root=document.documentElement,key='(foliofold\.[a-f0-9]+)'/)[1];
 await shelfOp('put',{id,html,title:m.title,by:m.author,date:Date.now()});
 $('shelfLink').hidden=false;$('keepBook').textContent='On shelf ✓';notify('Saved to My shelf on this device.')
}
shelfOp('count').then(n=>$('shelfLink').hidden=!n).catch(()=>{});

$('modal').addEventListener('cancel',e=>{e.preventDefault();act('close')});
