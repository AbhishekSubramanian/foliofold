// Capture only the built-in, original demo. Run from the project root.
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');
const out='play/art/';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox','--disable-gpu']});
 try{
  const context=await browser.newContext({viewport:{width:432,height:768},deviceScaleFactor:2.5,isMobile:true,hasTouch:true,offline:true});
  const p=await context.newPage();
  const shot=async k=>p.screenshot({path:out+k+'.png'});
  const click=async v=>p.locator('[data-do="'+v+'"]:visible').first().click({timeout:9000});
  await p.goto('file://'+path.resolve('android/app/src/main/assets/index.html'));
  await p.evaluate(()=>document.fonts.ready);await shot('1-studio');
  await click('sample');await click('convert');await p.waitForSelector('#review:visible');await shot('2-preview');
  await click('edit');await p.waitForSelector('#original img');await shot('3-proof');
  await click('accept');await click('finish');await p.waitForSelector('#done:visible');await shot('4-editions');
  await click('read');const fr=p.frameLocator('#inBook');
  await fr.locator('#size').waitFor({state:'visible'});await p.frames().at(-1).evaluate(()=>document.fonts.ready);
  await shot('5-reader');await fr.locator('#size').click();await fr.getByText('Dusk',{exact:true}).click();await shot('6-night');
  const ad=await browser.newPage({viewport:{width:1024,height:500}});
  const art=fs.readFileSync('src/art.svg','utf8');
  const font=k=>fs.readFileSync('assets/'+k+'.ttf').toString('base64');
  const mark=fs.readFileSync('src/app.template','utf8').match(/<svg viewBox="0 0 40 38".+?<\/svg>/)[0];
  await ad.setContent('<style>@font-face{font-family:F;src:url(data:font/ttf;base64,'+font('r')+')}@font-face{font-family:F;font-style:italic;src:url(data:font/ttf;base64,'+font('i')+')}body{margin:0;display:flex;align-items:center;justify-content:center;height:100vh;color:#14322e;background:#f8f7f0;font-family:F}header{font-size:34px;display:flex;align-items:center;gap:12px;letter-spacing:-1.4px;margin:0 0 34px}main{font-size:78px;letter-spacing:-4.5px;line-height:1.05;margin-left:40px}i{color:#b7492c}article{width:494px;margin-top:38px}</style><main><header>'+mark+'Foliofold</header>From page<br>to <i>pocket.</i></main><article>'+art+'</article>');
  await ad.evaluate(()=>document.fonts.ready);await ad.screenshot({path:out+'feature.jpg',type:'jpeg',quality:98});
  await ad.setViewportSize({width:512,height:512});await ad.setContent('<style>body{margin:0;background:#f8f7f0;display:grid;place-items:center;height:100vh}svg{width:67%;height:auto}</style>'+mark);
  await ad.screenshot({path:out+'icon.png',omitBackground:true});
 const {execFileSync}=require('node:child_process');
  execFileSync('convert',[out+'icon.png','PNG32:'+out+'icon.png']);
  execFileSync('convert',[out+'3-proof.png','-background','white','-alpha','remove','-alpha','off','PNG24:'+out+'3-proof.png']);
 }finally{await browser.close()}
})().catch(e=>{console.log(e.message);process.exitCode=1})
