// Type 0 fonts with a per-export CID table and a reversible Unicode map.
const hex=n=>n.toString(16).padStart(4,'0'),fx=n=>String(+n.toFixed(3));
function stringPDF(t){let out='<feff';for(let j=0;j<t.length;j++)out+=hex(t.charCodeAt(j));return out+'>'}
function makePDF(model,A){
 const {sections,meta,pics}=model,T=meta.size==='large'?16:13.4,W=300,H=566,L=20,R=W-L,B=H-39;
 const font={};for(let f of 'ribd')font[f]=new Map();
 const stream=(tag,data)=>concat(['<< '+tag+' /Length '+bytes(data).length+' >>\nstream\n',data,'\nendstream']);
 let obj=[null],add=o=>obj.push(o)-1,ref=n=>n+' 0 R',catalog=add(null),pt=add(null),outline=add(null);
 const im=pics.map(p=>add(stream('/Type /XObject /Subtype /Image /Width '+p.width+' /Height '+p.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',p.data)));
 const ink='.094 .163 .168',muted='.29 .39 .38',accent='.68 .27 .14';
 const chars=(runs,z)=>runs.flatMap(([f,t])=>Array.from(t,v=>{
  const ch=/\s/.test(v)?' ':v;
  const style=A.faces[f][ch]?f:'d',fm=A.faces[style][ch];
  if(!fm)throw Error('The PDF font cannot display “'+ch+'”. Preserve this source page as an image or export EPUB / HTML.');
  return {f:style,ch,w:fm[1]*z/1000}
 }));
 const sum=a=>a.reduce((s,c)=>s+c.w,0);
 function lines(runs,z,ind){
  const items=chars(runs,z);let rows=[],row=[],width=0,word=[];
  const push=()=>{if(row.length)rows.push({row,off:ind});row=[];ind=width=0};
  function flush(){
   if(!word.length)return;
   const gap=chars([['r',' ']],z)[0];
   if(row.length&&sum(word)+width+gap.w>R-L-ind)push();
   if(row.length){row.push(gap);width+=gap.w}
   for(let u of word){if(width+u.w>R-L-ind)push();row.push(u);width+=u.w}
   word=[]
  }
  for(let u of items){if(u.ch===' ')flush();else word.push(u)}
  flush();push();return rows
 }
 let pages=[],cur,y,sec;
 function next(){cur={code:meta.paper==='white'?'':'0.988 0.976 0.942 rg 0 0 300 566 re f\n',pics:new Set(),sec};pages.push(cur);y=17}
 function draw(row,z,x,y,color){
  let code='',style='';
  for(const u of row){
   if(style!==u.f){if(style)code+='> Tj ';style=u.f;code+='/F'+style+' '+fx(z)+' Tf <'}
   let m=font[style];if(!m.has(u.ch))m.set(u.ch,m.size+1);
   code+=hex(m.get(u.ch))
  }
  if(style)cur.code+='BT '+color+' rg '+fx(x)+' '+fx(H-y)+' Td '+code+'> Tj ET\n';
 }
 let starts=[];
 sections.forEach((s,i)=>{
  sec=i;next();starts.push(pages.length-1);
  let last='';
  for(let b of s.blocks){
   if(b.type==='img'){
    const h0=Math.min(B-20,b.height* (R-L)/b.width,b.width<90?34:500),w=h0*b.width/b.height;
    if(y+h0>B&&y>17)next();
    const pos=s.blocks.length===1?(H-h0)/2-7:y;
    cur.code+='q '+[w,0,0,h0,(W-w)/2,H-pos-h0].map(fx).join(' ')+' cm /Im'+b.id+' Do Q\n';
    cur.pics.add(b.id);y=pos+h0+9;last=b.type;continue
   }
   const heading=b.type!=='p',z=b.type==='h'?22:b.type==='sub'?16:T,lead=z*(heading?1.28:1.46);
   const runs=heading?[[b.type==='h'?'b':'i',flat(b.runs)]]:b.runs;
   const rows=lines(runs,z,!heading&&last==='p'&&!b.space?T:0);
   if(!rows.length)continue;
   if(heading&&y>17&&y+lead*rows.length+54>B)next();
   if(b.type==='h'){
    y+=13;cur.code+='0.72 0.38 0.21 RG 0.65 w 127 '+(H-y)+' m 173 '+(H-y)+' l S\n';y+=9
   }else if(b.space&&y>17)y+=T*.65;
   let j=0;
   while(j<rows.length){
    let available=Math.floor((B-y+.15*z)/lead);
    if(available<1||available===1&&rows.length-j>1){next();continue}
    if(available>2&&rows.length-j===available+1)available--;
    for(let m=0;m<available&&j<rows.length;m++,j++){
     const {row,off}=rows[j];draw(row,z,heading?(W-sum(row))/2:L+off,y+z,heading?accent:ink);y+=lead
    }
    if(j<rows.length)next()
   }
   if(heading)y+=7;last=b.type
  }
 });
 if(!pages.length)throw Error('No pages found.');
 pages.forEach((pg,i)=>{
  cur=pg;const num=chars([['r',String(i+1)]],9.2);
  draw(num,9.2,(W-sum(num))/2,H-15,muted);
  cur.code+='0.83 0.79 0.71 RG .55 w 25 6 m 275 6 l S 0.67 0.31 0.18 RG 1 w 25 6 m '+fx(25+250*(i+1)/pages.length)+' 6 l S\n';
  for(const sign of [-1,1])if(starts[cur.sec+sign]!=null){
   const x=sign<0?24:276;
   cur.code+='0.29 0.39 0.38 RG .9 w '+(x-sign*2)+' 14 m '+(x+sign*2)+' 18 l '+(x-sign*2)+' 22 l S\n'
  }
 });
 const resources=[];
 for(const [style,map] of Object.entries(font)){
  if(!map.size)continue;
  const name={r:'FoliofoldSerif-Regular',b:'FoliofoldSerif-Bold',i:'FoliofoldSerif-Italic',d:'DejaVuSans'}[style],ft=A.fonts[style];
  const file=add(stream('/Length1 '+ft.length,ft));
  const desc=add('<< /Type /FontDescriptor /FontName /'+name+' /Flags '+(style==='i'?98:34)+' /FontBBox [-1060 -600 2400 1500] /Ascent 1020 /Descent -300 /CapHeight 700 /StemV 85 /ItalicAngle '+(style==='i'?-12:0)+' /FontFile2 '+ref(file)+' >>');
  const glyphs=new Uint8Array((map.size+1)*2), widths=[],pairs=[];
  for(const [ch,cid] of map){
   const [gid,w]=A.faces[style][ch];glyphs[cid*2]=gid>>8;glyphs[cid*2+1]=gid&255;widths.push(w);
   pairs.push('<'+hex(cid)+'> <'+Array.from({length:ch.length},(_,u)=>hex(ch.charCodeAt(u))).join('')+'>')
  }
  let cm='/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n';
  for(let i=0;i<pairs.length;i+=90){let batch=pairs.slice(i,i+90);cm+=batch.length+' beginbfchar\n'+batch.join('\n')+'\nendbfchar\n'}
  cm+='endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend';
  const gid=add(stream('',glyphs)),cmap=add(stream('',cm));
  let cid=add('<< /Type /Font /Subtype /CIDFontType2 /BaseFont /'+name+' /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor '+ref(desc)+' /W [1 ['+widths.join(' ')+']] /CIDToGIDMap '+ref(gid)+' >>');
  let fid=add('<< /Type /Font /Subtype /Type0 /BaseFont /'+name+' /Encoding /Identity-H /DescendantFonts ['+ref(cid)+'] /ToUnicode '+ref(cmap)+' >>');
  resources.push('/F'+style+' '+ref(fid))
 }
 const ids=pages.map(()=>add(null)),marks=sections.map(()=>add(null)),dest=j=>'['+ref(ids[starts[j]])+' /Fit]';
 sections.forEach((s,j)=>obj[marks[j]]='<< /Title '+stringPDF(s.title)+' /Parent '+ref(outline)+(j?' /Prev '+ref(marks[j-1]):'')+(j+1<marks.length?' /Next '+ref(marks[j+1]):'')+' /Dest '+dest(j)+' >>');
 obj[outline]='<< /Type /Outlines /First '+ref(marks[0])+' /Last '+ref(marks.at(-1))+' /Count '+marks.length+' >>';
 pages.forEach((p,i)=>{
  const cs=add(stream('',p.code)),go=(j,x,w)=>ref(add('<< /Type /Annot /Subtype /Link /Rect ['+x+' 1 '+(x+w)+' 34] /Border [0 0 0] /Dest '+dest(j)+' >>'));
  let links=[go(p.sec,112,76)];if(p.sec)links.push(go(p.sec-1,3,52));if(p.sec+1<sections.length)links.push(go(p.sec+1,245,52));
  obj[ids[i]]='<< /Type /Page /Parent '+ref(pt)+' /Resources << /Font << '+resources.join(' ')+' >> /XObject << '+[...p.pics].map(k=>'/Im'+k+' '+ref(im[k])).join(' ')+' >> >> /Annots ['+links.join(' ')+'] /Contents '+ref(cs)+' >>'
 });
 obj[pt]='<< /Type /Pages /MediaBox [0 0 '+W+' '+H+'] /Kids ['+ids.map(ref).join(' ')+'] /Count '+ids.length+' >>';
 obj[catalog]='<< /Type /Catalog /Pages '+ref(pt)+' /PageLayout /SinglePage /Outlines '+ref(outline)+' >>';
 const info=add('<< /Title '+stringPDF(meta.title)+' /Author '+stringPDF(meta.author||'')+' /Creator (Foliofold) >>');
 let chunks=[bytes('%PDF-1.6\n%âãÏÓ\n')],off=chunks[0].length,xref='xref\n0 '+obj.length+'\n0000000000 65535 f \n';
 for(let i=1;i<obj.length;i++){
  const chunk=concat([i+' 0 obj\n',obj[i],'\nendobj\n']);
  xref+=String(off).padStart(10,'0')+' 00000 n \n';off+=chunk.length;chunks.push(chunk)
 }
 return concat([...chunks,xref+'trailer\n<< /Size '+obj.length+' /Root '+ref(catalog)+' /Info '+ref(info)+' >>\nstartxref\n'+off+'\n%%EOF\n'])
}
