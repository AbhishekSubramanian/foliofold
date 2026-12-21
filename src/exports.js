// ZIP STORE, with strictly ordered records and uncompressed mimetype for EPUB 3.
const crcTable=Uint32Array.from({length:256},(_,i)=>{let r=i;for(let j=0;j<8;j++)r=(r>>>1)^((r&1)?0xedb88320:0);return r});
function crc(data){let n=-1;for(let i=0;i<data.length;i++)n=crcTable[(n^data[i])&255]^(n>>>8);return (n^-1)>>>0}
function zipInts(...values){let out=[];for(let v of values){if(Array.isArray(v)){v=v[0];out.push(v&255,v>>>8&255,v>>>16&255,v>>>24)}else out.push(v&255,v>>>8&255)}return new Uint8Array(out)}
function archive(files){
 let chunks=[],dir=[],offset=0,dl=0;
 for(let [name,val] of files){
  let n=bytes(name),d=bytes(val),common=[20,2048,0,0,33,[crc(d)],[d.length],[d.length],n.length,0];
  const hdr=zipInts([0x04034b50],...common),ctr=zipInts([0x02014b50],20,...common,0,0,0,[0],[offset]);
  chunks.push(hdr,n,d);dir.push(ctr,n);offset+=hdr.length+n.length+d.length;dl+=ctr.length+n.length
 }
 return concat([...chunks,...dir,zipInts([0x06054b50],0,0,files.length,files.length,[dl],[offset],0)])
}
function renderBlocks(s,online){
 return s.blocks.map(b=>{
  if(b.type==='img')return '<figure><img alt="Source page '+(b.source||s.number)+'" src="'+(online?'data:image/jpeg;base64,'+b64(b.data):'pic'+b.id+'.jpg')+'"/></figure>';
  const t=b.runs.map(([f,v])=>f==='i'?'<em>'+esc(v)+'</em>':f==='b'?'<strong>'+esc(v)+'</strong>':esc(v)).join('');
  const tag=b.type==='h'?'h1':b.type==='sub'?'h2':'p';
  return '<'+tag+(b.space?' class="break"':'')+'>'+t+'</'+tag+'>'
 }).join('\n')
}
const bookStyle='body{margin:0 4%;line-height:1.55;font-family:FoliofoldSerif,Georgia,serif}p{margin:0;text-indent:1.12em;orphans:2;widows:2;overflow-wrap:anywhere}p.break{margin-top:1em;text-indent:0}p:first-child,h1+p,h2+p,figure+p{text-indent:0}h1,h2{text-align:center;break-after:avoid;overflow-wrap:anywhere}h1{margin:1.4em 0 .9em;font-size:1.65em;line-height:1.15}h2{font-size:1.15em;font-style:italic;font-weight:normal}figure{margin:1em 0;text-align:center;break-inside:avoid}img{max-width:100%;height:auto;max-height:92vh;object-fit:contain}li{margin:.6em 0}a{color:inherit}';
function fontStyles(A,inline){
 return [...'rib'].map(k=>'@font-face{font-family:FoliofoldSerif;font-style:'+(k==='i'?'italic':'normal')+';font-weight:'+(k==='b'?700:400)+';src:url("'+(inline?'data:font/ttf;base64,'+b64(A.fonts[k]):k+'.ttf')+'")}').join('\n')
}
function makeEPUB(model,A){
 const {meta,sections,pics}=model;
 const lang=esc(meta.language||'en'),title=esc(meta.title),id='urn:uuid:'+crypto.randomUUID();
 const zip=[['mimetype','application/epub+zip'],['META-INF/container.xml','<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],['META-INF/font-licenses.txt',A.license]];
 let manifest='',spine='',nav='',ncx='';
 function put(key,file,mime,body,prop=''){manifest+='<item id="'+key+'" href="'+file+'" media-type="'+mime+'"'+(prop?' properties="'+prop+'"':'')+'/>';zip.push(['OPS/'+file,body])}
 function wrap(label,body){return '<?xml version="1.0" encoding="utf-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="'+lang+'" lang="'+lang+'"><head><title>'+label+'</title><link href="read.css" rel="stylesheet" type="text/css"/></head><body>'+body+'</body></html>'}
 put('css','read.css','text/css',fontStyles(A,false)+bookStyle);
 for(const f of 'rib')put('font'+f,f+'.ttf','font/ttf',A.fonts[f]);
 for(const p of pics)put('pic'+p.id,'pic'+p.id+'.jpg','image/jpeg',p.data,p===sections[0].blocks[0]&&p.height>p.width?'cover-image':'');
 sections.forEach((s,i)=>{
  const k='s'+i,file=k+'.xhtml',label=esc(s.title);
  put(k,file,'application/xhtml+xml',wrap(label,renderBlocks(s,false)));spine+='<itemref idref="'+k+'"/>';
  nav+='<li><a href="'+file+'">'+label+'</a></li>';
  ncx+='<navPoint id="n'+i+'" playOrder="'+(i+1)+'"><navLabel><text>'+label+'</text></navLabel><content src="'+file+'"/></navPoint>'
 });
 put('toc','toc.xhtml','application/xhtml+xml',wrap('Contents','<nav epub:type="toc"><h1>Contents</h1><ol>'+nav+'</ol></nav>'),'nav');
 put('ncx','toc.ncx','application/x-dtbncx+xml','<?xml version="1.0"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="'+id+'"/><meta name="dtb:depth" content="1"/><meta name="dtb:totalPageCount" content="0"/><meta name="dtb:maxPageNumber" content="0"/></head><docTitle><text>'+title+'</text></docTitle><navMap>'+ncx+'</navMap></ncx>');
 zip.push(['OPS/book.opf','<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">'+id+'</dc:identifier><dc:title>'+title+'</dc:title>'+(meta.author?'<dc:creator>'+esc(meta.author)+'</dc:creator>':'')+'<dc:language>'+lang+'</dc:language><meta property="dcterms:modified">'+new Date().toISOString().split('.')[0]+'Z</meta></metadata><manifest>'+manifest+'</manifest><spine toc="ncx">'+spine+'</spine></package>']);
 return archive(zip)
}
function makeHTML(model,A){
 const {meta,sections}=model;
 const repl={TITLE:esc(meta.title),LANG:esc(meta.language||'en'),AUTHOR:esc(meta.author||''),FONTS:fontStyles(A,true),KEY:crc(bytes(meta.title+meta.author+sections.map(s=>s.title+textOf(s.blocks)+s.blocks.filter(b=>b.data).map(b=>crc(b.data)).join(',')).join('|'))).toString(16),LICENSE:esc(A.license),BODY:sections.map((s,i)=>'<section hidden id="s'+i+'" data-label="'+esc(s.title)+'">'+renderBlocks(s,true)+'</section>').join('\n'),SIZE:meta.size==='large'?23:19,PAPER:meta.paper==='white'?1:0};
 return bytes(A.reader.replace(/@@([A-Z]+)@@/g,(_,k)=>repl[k]))
}
