// Host simulator. Exercise the exact WebMessagePort protocol in Chromium, without a network.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox','--disable-gpu']});
 try{
 const context=await browser.newContext({viewport:{width:380,height:830},hasTouch:true,isMobile:true,offline:true});
 const page=await context.newPage(),base='https://appassets.androidplatform.net/index.html',err=[];
 page.on('pageerror',e=>err.push(e.message));
 await page.route('**/*',async route=>{
  assert.equal(route.request().url(),base);await route.fulfill({path:'android/app/src/main/assets/index.html',contentType:'text/html'})
 });
 await page.goto(base);
 await page.evaluate(()=>{
   const ch=new MessageChannel();window.messageLog=[];let active=null;
   ch.port1.onmessage=({data})=>{
     if(data.startsWith('focus-')){messageLog.push(data);return}
     if(!active){active=JSON.parse(data);active.size=0;active.start='';}
     else if(data==='end'){messageLog.push(active);active=null;ch.port1.postMessage('saved');return}
     else {const bytes=atob(data);active.size+=bytes.length;if(!active.start)active.start=bytes.slice(0,4)}
     ch.port1.postMessage('next')
   };
   window.postMessage('foliofold-local',location.origin,[ch.port2])
 });
 const click=x=>page.locator('[data-do="'+x+'"]:visible').first().click({timeout:8000});
 await click('sample');await click('convert');await click('finish');await page.waitForSelector('#done:visible');
 for(let n=0;n<4;n++){
  if(n===3)await click('all');else await page.locator('.out').nth(n).click();
  await page.waitForFunction(n=>window.messageLog.length>n,n,{timeout:7000})
 }
 await click('read');const fr=page.frameLocator('#inBook');
 await fr.locator('button[data-act=full]').click();
 await page.waitForFunction(()=>window.messageLog.includes('focus-on'),null,{timeout:5000});
 await page.evaluate(()=>window.folioBack());
 await fr.locator('header').waitFor({state:'visible',timeout:6000});
 await page.evaluate(()=>window.folioBack());
 await page.locator('#inBook').waitFor({state:'hidden',timeout:6000});
 const log=await page.evaluate(()=>window.messageLog);
 for(let i=0;i<4;i++){
  const e=log[i];assert.equal(e.size,e.bytes);assert.ok(e.start.startsWith(['<!do','PK','%PDF','PK'][i]));
 }
 assert.ok(log.includes('focus-off'));assert.deepEqual(err,[]);console.log('Message protocol passed',log.map(t=>t.type||t));
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,670));process.exitCode=1})
