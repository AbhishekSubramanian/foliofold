const {chromium}=require('playwright'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox','--disable-gpu']});
 try{
 const context=await browser.newContext({viewport:{width:412,height:845},isMobile:true,hasTouch:true,acceptDownloads:true,offline:true});
 const page=await context.newPage(),error=[];
 page.on('pageerror',e=>{console.error('app error',e.message.slice(0,200));error.push(e)});
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))});
 const dir=process.argv[2];fs.mkdirSync(dir,{recursive:true});
 const screenshot=name=>page.screenshot({path:dir+'/'+name+'.png',fullPage:true});
 const click=async a=>page.locator('[data-do="'+a+'"]:visible').first().click({timeout:5000});
 const visible=async s=>page.locator(s).waitFor({state:'visible',timeout:15000});
 await page.goto('file://'+path.resolve('android/app/src/main/assets/index.html'));
 await page.evaluate(()=>document.fonts.ready);await screenshot('start');
 if(process.argv[3])await page.locator('#files').setInputFiles(process.argv.slice(3));else await click('sample');
 await screenshot('queue');await click('convert');await visible('#review:visible,#modal:visible');
 if(await page.locator('#modal').isVisible())throw Error(await page.locator('#modal').innerText());
 console.log(await page.locator('#count').textContent());
 await screenshot('review');await click('edit');await visible('#original img');await screenshot('compare');
 await click('accept');await click('finish');
 if(await page.locator('[data-do=proceed]').isVisible())await click('proceed');
 await visible('#done');await screenshot('done');
 for(let i=0;i<3;i++){
  const wait=page.waitForEvent('download',{timeout:6500});await page.locator('.out').nth(i).click();const dl=await wait;await dl.saveAs(dir+'/book'+path.extname(dl.suggestedFilename()))
 }
 const wait=page.waitForEvent('download',{timeout:6500});await click('all');await(await wait).saveAs(dir+'/all.zip');
 await click('keepBook');await visible('#shelfLink');await click('read');
 const fr=page.frameLocator('#inBook');
 await fr.locator('#ribbon').click({timeout:5000});
 await fr.locator('textarea').fill('in app');await fr.getByText('Done',{exact:true}).click();
 await fr.getByRole('button',{name:'Back to studio'}).click();await visible('#done');await page.reload();
 await visible('#shelfLink');await click('shelf');await screenshot('shelf');await click('shelfRead');
 await fr.locator('#ribbon').click({timeout:5000});
 assert.equal(await fr.locator('textarea').inputValue(),'in app');
 await fr.getByText('Done',{exact:true}).click();await fr.getByRole('button',{name:'Back to studio'}).click();
 await visible('#start');await click('shelf');await click('forget');await click('deleteBook');
 await page.locator('#shelfLink').waitFor({state:'hidden',timeout:5000});console.log('Shelf, reopening, saved notes, removal OK');
 await page.goto('file://'+path.resolve(dir+'/book.html'));await screenshot('reader');
 await page.locator('#size').click();await page.getByText('Dusk',{exact:true}).click();await page.getByText('Done',{exact:true}).click();
 await page.locator('#ribbon').click();await page.locator('textarea').fill('Test');await page.getByText('Done',{exact:true}).click();await page.reload();
 await page.locator('#ribbon').click();assert.equal(await page.locator('textarea').inputValue(),'Test');await page.getByText('Done',{exact:true}).click();
 await page.locator('button[data-act=full]').first().click();await screenshot('night');
 console.log('Full screen',await page.evaluate(()=>!!document.fullscreenElement));assert.equal(error.length,0)
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message?.slice(0,800));process.exitCode=1})
