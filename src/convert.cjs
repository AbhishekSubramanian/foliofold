#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),n=require('./node.cjs');
async function main(){
 const inputs=[],options={mode:'auto',language:'en'};
 for(let i=2;i<process.argv.length;i++){
  const s=process.argv[i];if(s.startsWith('--')){
   if(!/^--(out|mode|title|author|language|size|paper|corrections|image-pages)$/.test(s)||!process.argv[i+1])throw Error('Unknown or incomplete option '+s);
   options[s.slice(2)]=process.argv[++i]
  }else inputs.push(s)
 }
 if(!inputs.length||!options.out)throw Error('Usage: node convert.cjs --out NEW_FOLDER [--mode auto|ocr|image] INPUT.pdf [IMAGE.png ...]');
 if(!['auto','ocr','image'].includes(options.mode)||!/^[a-zA-Z]{2,3}(-[A-Za-z0-9]+)*$/.test(options.language))throw Error('Check mode and language.');
 const dir=path.resolve(options.out);if(fs.existsSync(dir)&&fs.readdirSync(dir).length)throw Error('Choose a new or empty output folder.');
 const imagePages=new Set(options['image-pages']?options['image-pages'].split(',').map(Number):[]);
 if([...imagePages].some(n=>!Number.isInteger(n)||n<1))throw Error('Use --image-pages 2,5,6 for specific 1-based pages.');
 const A=n.getAssets(),{pages,meta}=await n.readFiles(inputs,options.mode,p=>{if(p.number%25===0)console.error('Read '+p.number+' pages')},imagePages);
 if([...imagePages].some(n=>n>pages.length))throw Error('Image page beyond end of book.');
 const details={title:options.title||(meta.Title!=='untitled'&&meta.Title)||path.parse(inputs[0]).name,author:options.author||(meta.Author!=='anonymous'&&meta.Author)||'',language:options.language,size:options.size,paper:options.paper};
 if(options.corrections){
  const list=JSON.parse(fs.readFileSync(options.corrections,'utf8'));
  for(const [k,t] of Object.entries(list)){
   if(!Number.isInteger(+k)||k<1||k>pages.length||typeof t!=='string')throw Error('Corrections must map page numbers to full page strings');
   pages[k-1]=n.issues(n.corrections(pages[k-1],t,pages[k-1].title),A.faces)
  }
 }
 const model=n.curate(pages,details);
 fs.mkdirSync(dir,{recursive:true});
 const write=(f,t)=>fs.writeFileSync(path.join(dir,f),t,{flag:'wx'});
 const report={pages:pages.length,words:model.words,images:model.pics.length,sections:model.sections.map(s=>({title:s.title,page:s.page})),review:pages.filter(p=>p.review).map(({number,why,confidence})=>({number,why,confidence})),methods:pages.map(p=>p.kind)};
 write('transcripts.json',JSON.stringify(Object.fromEntries(pages.map(p=>[p.number,n.textOf(p.blocks)])),null,2));
 write('report.json',JSON.stringify(report,null,2));
 write('ref.txt',pages.map(p=>n.textOf(p.blocks)).join('\n\n'));
 write('book.html',n.makeHTML(model,A));write('book.epub',n.makeEPUB(model,A));
 write('book.pdf',n.makePDF(model,A));
 console.log('Exported '+report.pages+' pages. Review '+report.review.length+' flagged pages. See report.json.')
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
