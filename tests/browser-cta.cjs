// Chromium interaction and layout checks; screenshots are not visual approval.
const {chromium}=require("playwright"),http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,".."),out=path.join(root,"qa-screenshots");
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,"http://localhost");
 const pathname=url.pathname.startsWith("/teacherchi/")?url.pathname.slice("/teacherchi".length):url.pathname;
 const routes={"/": ["index.html","text/html; charset=utf-8"],"/index.html":["index.html","text/html; charset=utf-8"],"/pwa.js":["pwa.js","text/javascript"],"/character-art.js":["character-art.js","text/javascript"],"/assets/characters/manifest.json":["assets/characters/manifest.json","application/json"],"/sw.js":["sw.js","text/javascript"],"/manifest.webmanifest":["manifest.webmanifest","application/manifest+json"],"/icons/icon-192.png":["icons/icon-192.png","image/png"],"/icons/icon-512.png":["icons/icon-512.png","image/png"]};
 if(pathname==="/before"){res.setHeader("Content-Type","text/html; charset=utf-8");res.end(fs.readFileSync(path.join(out,"before.html")));return;}
 if(/^\/assets\/characters\/(jugyo|seito|gakkyu|ningen|team|anzen)\.webp$/.test(pathname)){const file=path.join(root,pathname.slice(1));if(!fs.existsSync(file)){res.statusCode=404;res.end();return;}res.setHeader("Content-Type","image/webp");res.end(fs.readFileSync(file));return;}
 const match=routes[pathname];if(!match){res.statusCode=404;res.end();return;}
 res.setHeader("Content-Type",match[1]);res.end(fs.readFileSync(path.join(root,match[0])));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const base="http://127.0.0.1:"+server.address().port,browser=await chromium.launch({headless:true});
 const checks=[];
 try{
  for(const width of [320,375,390,768,1024,1440]){
   const context=await browser.newContext({viewport:{width,height:width<=390?780:900},reducedMotion:"reduce",serviceWorkers:"block"});
   const page=await context.newPage(),errors=[];
   page.on("pageerror",e=>errors.push(e.message));
   // Avoid dependency on font CDNs during offline-capable app smoke test.
   await page.route("**/*",route=>route.request().url().startsWith(base)?route.continue():route.abort());
   await page.goto(base);
   await page.locator('[data-act="start"]').waitFor();
   assert.equal(await page.locator(".setup-options").getAttribute("open"),null);
   await page.screenshot({path:path.join(out,"after-setup-"+width+".png"),fullPage:true});
   await page.locator('[data-act="start"]').click();
   await page.locator(".action-primary").waitFor();
   const box=await page.locator(".action-primary").boundingBox();
   assert.ok(box.height>=48&&box.width>=48&&box.y<350,"primary position "+width);
   assert.equal(await page.locator(".action-card").count(),5);
   for(const target of await page.locator(".action-card").all()){
    const rect=await target.boundingBox();assert.ok(rect.width>=48&&rect.height>=48,"touch target "+width);
   }
   const overflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"horizontal overflow "+width);
   await overflow();
   await page.screenshot({path:path.join(out,"after-home-"+width+".png"),fullPage:true});
   await page.locator(".action-primary").click();
   await page.locator("[data-toggle]").first().click();
   assert.equal(await page.locator("[data-toggle]").first().getAttribute("aria-pressed"),"true");
   await page.locator("#intention").fill("QA sample");
   const priorIds=await page.locator("[data-toggle]").count();
   await page.locator('[data-pace="light"]').click();
   assert.equal(await page.locator('[data-pace="light"]').getAttribute("aria-pressed"),"true");
   assert.ok(await page.locator("[data-toggle]").count()<=priorIds);
   await page.locator('[data-pace="rest"]').click();
   await page.locator(".rest-hero").waitFor();
   await page.reload();
   await page.locator(".rest-hero").waitFor();
   await page.locator('.rest-hero [data-pace="normal"]').click();
   assert.equal(await page.locator("[data-toggle]").count(),priorIds);
   assert.equal(await page.locator("[data-toggle]").first().getAttribute("aria-pressed"),"true");
   assert.equal(await page.locator("#intention").inputValue(),"QA sample");
   await page.screenshot({path:path.join(out,"after-today-"+width+".png"),fullPage:true});
   await overflow();
   await page.locator('[data-act="goReflect"]').click();
   await page.locator("#k_k").fill("Anonymous test note");
   await page.locator(".brand-home").click();
   assert.match(await page.locator(".action-primary").innerText(),/振り返りの続きを書く/);
   await page.reload();await page.locator(".action-primary").click();
   assert.equal(await page.locator("#k_k").inputValue(),"Anonymous test note");
   await page.locator('[data-act="backActive"]').click();
   assert.equal(await page.locator("#intention").inputValue(),"QA sample");
   await page.locator(".brand-home").click();await page.locator('.action-card[data-tab="monthly"]').click();
   await page.locator("[data-mcheck]").first().click();
   assert.equal(await page.locator("[data-mcheck]").first().getAttribute("aria-pressed"),"true");
   await overflow();
   await page.locator(".brand-home").click();await page.locator('.action-card[data-tab="practice"]').click();
   await page.locator("[data-practice-key]").first().waitFor();await overflow();
   await page.locator(".brand-home").click();await page.locator('.action-card[data-tab="records"]').click();await overflow();
   await page.locator(".brand-home").click();await page.locator('.action-card[data-tab="growth"]').click();await overflow();
   // No unlocked appearance before actual distinct missions; base is selectable.
   assert.equal(await page.locator('[data-evolution]').count(),7);
   assert.equal(await page.locator('[data-evolution]:disabled').count(),6);
   assert.equal(await page.locator(".stage-tile").count(),6);
   await page.locator('[data-collection-goal="jugyo"]').click();
   await page.locator(".quest-panel").waitFor();
   await page.reload();
   assert.equal(await page.locator('[data-collection-goal="jugyo"]').getAttribute("aria-pressed"),"true");
   const candidate=page.locator("[data-quest-id]").first();
   await candidate.click();
   await page.locator('[data-quest-swap]').first().click();
   assert.equal(await page.locator("#intention").inputValue(),"QA sample");
   assert.equal(await page.locator("[data-toggle]").first().getAttribute("aria-pressed"),"true");
   await page.locator('.tabs [data-tab="growth"]').click();
   await page.locator('#zukan-query').fill('___no_match___');
   await page.locator('[data-zukan-search]').click();
   assert.match(await page.locator('.zukan-search').innerText(),/0 件表示/);
   await page.locator('[data-zukan-reset]').click();
   assert.ok(await page.locator('.zukan-fold').count()>0);
   await overflow();
   await page.screenshot({path:path.join(out,"after-collection-"+width+".png"),fullPage:true});
   await page.locator('[data-tab="portfolio"]').click();
   await page.locator('#portfolio-report').waitFor();
   assert.equal(await page.locator('.portfolio-table tbody tr').count(),12);
   await page.locator('#pf_goal').fill('Anonymous annual goal');
   await page.reload();
   assert.equal(await page.locator('#pf_goal').inputValue(),'Anonymous annual goal');
   assert.equal(await page.locator('#pf_include').isChecked(),false);
   const downloadEvent=page.waitForEvent('download');
   await page.locator('[data-act="exportPortfolio"]').click();
   const download=await downloadEvent;
   assert.match(download.suggestedFilename(),/^teacherchi-\d{4}-summary\.csv$/);
   const csv=fs.readFileSync(await download.path(),'utf8');
   assert.ok(!csv.includes('Anonymous annual goal')&&csv.trim().split(/\r?\n/).length===13);
   await overflow();
   await page.screenshot({path:path.join(out,"after-portfolio-"+width+".png"),fullPage:true});
   assert.deepEqual(errors,[],"page errors "+width);
   checks.push({width,primaryHeight:box.height,primaryTop:box.y,passed:true});
   await context.close();
   const beforeContext=await browser.newContext({viewport:{width,height:width<=390?780:900},reducedMotion:"reduce",serviceWorkers:"block"});
   const before=await beforeContext.newPage();await before.route("**/*",route=>route.request().url().startsWith(base)?route.continue():route.abort());
   await before.goto(base+"/before");await before.locator('[data-act="start"]').click();
   await before.screenshot({path:path.join(out,"before-today-"+width+".png"),fullPage:true});
   await beforeContext.close();
  }
  const offlineContext=await browser.newContext({viewport:{width:390,height:780},reducedMotion:"reduce"});
  const offlinePage=await offlineContext.newPage();
  await offlinePage.goto(base+"/teacherchi/");
  await offlinePage.locator('[data-act="start"]').click();
  await offlinePage.waitForFunction(()=>!!navigator.serviceWorker.controller,undefined,{timeout:30000});
  const iconSizes=await offlinePage.evaluate(async()=>Promise.all([192,512].map(async n=>{const b=await (await fetch("./icons/icon-"+n+".png")).blob();const img=await createImageBitmap(b);return [img.width,img.height];})));
  assert.deepEqual(iconSizes,[[192,192],[512,512]]);
  await offlinePage.locator('.action-primary').click();
  await offlinePage.locator('#intention').fill("Offline QA");
  await offlineContext.setOffline(true);
  await offlinePage.reload({waitUntil:"domcontentloaded"});
  await offlinePage.locator('#intention').waitFor();
  assert.equal(await offlinePage.locator('#intention').inputValue(),"Offline QA");
  await offlinePage.locator('[data-toggle]').first().click();
  assert.equal(await offlinePage.locator('[data-toggle]').first().getAttribute("aria-pressed"),"true");
  await offlinePage.locator('[data-act="goReflect"]').click();
  await offlinePage.locator('#k_k').fill("Offline reflection");
  await offlinePage.reload({waitUntil:"domcontentloaded"});
  assert.equal(await offlinePage.locator('#k_k').inputValue(),"Offline reflection");
  const keys=await offlinePage.evaluate(async()=>{const names=await caches.keys();const name=names.find(n=>n.startsWith("teacherchi-shell:"));const cache=await caches.open(name);return (await cache.keys()).map(r=>new URL(r.url).pathname).sort();});
  const manifest=JSON.parse(fs.readFileSync(path.join(root,"assets/characters/manifest.json"),"utf8"));
  const expected=["/icons/icon-192.png","/icons/icon-512.png","/index.html","/manifest.webmanifest","/pwa.js","/character-art.js","/assets/characters/manifest.json"];
  if(manifest.enabled)for(const f of manifest.forms)expected.push("/assets/characters/"+f.file);
  assert.deepEqual(keys,expected.map(p=>"/teacherchi"+p).sort());
  assert.equal(await offlinePage.evaluate(async()=>{try{await fetch("/unrelated-app/");return false;}catch{return true;}}),true,"unrelated paths must not be cached");
  await offlinePage.screenshot({path:path.join(out,"after-offline-390.png"),fullPage:true});
  await offlineContext.close();
  console.log("PWA offline reload, data persistence and scoped cache passed");
  // Test enabled art and load failure using a small local fixture, not the production artwork.
  const artContext=await browser.newContext({viewport:{width:390,height:780},serviceWorkers:"block",reducedMotion:"reduce"});
  const artPage=await artContext.newPage();
  await artPage.route("**/*",route=>{
   const url=new URL(route.request().url());
   if(url.pathname==="/assets/characters/manifest.json")return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({version:1,enabled:true,forms:[{id:"jugyo",file:"jugyo.webp",width:384,height:384},{id:"seito",file:"seito.webp",width:384,height:384}]})});
   if(url.pathname==="/assets/characters/jugyo.webp")return route.fulfill({status:200,contentType:"image/png",body:fs.readFileSync(path.join(root,"icons/icon-192.png"))});
   if(url.pathname==="/assets/characters/seito.webp")return route.fulfill({status:404,body:"not found"});
   return route.request().url().startsWith(base)?route.continue():route.abort();
  });
  await artPage.goto(base);
  await artPage.locator('[data-act="start"]').click();
  await artPage.locator('.action-card[data-tab="growth"]').click();
  await artPage.locator('[data-character-art="jugyo"].has-character-art .character-portrait').waitFor();
  await artPage.locator('[data-character-art="seito"][data-art-failed="true"] svg').waitFor();
  assert.equal(await artPage.locator('[data-character-art="seito"].has-character-art').count(),0);
  await artContext.close();
  console.log("Character art loading and fallback passed");
  fs.writeFileSync(path.join(out,"layout-results.json"),JSON.stringify(checks,null,2));
  console.log(JSON.stringify(checks));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
