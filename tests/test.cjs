const n=require('../src/node.cjs'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const file=process.argv[2],dir=process.argv[3],a=n.getAssets(),{pages,meta}=await n.readFiles([file]);
 const model=n.curate(pages,{title:meta.Title||'Test <&> “book”',author:meta.Author||'N. Smith'});
 fs.mkdirSync(dir,{recursive:true});
 console.log(file,pages.length,'pages',model.sections.length,'sections',model.words,'words',model.pics.length,'illustrations',pages.filter(p=>p.review).length,'review');
 const write=(name,b)=>fs.writeFileSync(path.join(dir,name),b);
 write('ref.txt',pages.map(p=>n.textOf(p.blocks)).join('\n'));write('book.pdf',n.makePDF(model,a));write('book.epub',n.makeEPUB(model,a));write('book.html',n.makeHTML(model,a));
 if(file.endsWith('mixed.pdf')){assert.equal(pages[0].kind,'ocr');assert.equal(pages[1].kind,'text')}
})().catch(e=>{console.error(e);process.exitCode=1})
