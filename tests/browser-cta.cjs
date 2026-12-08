// Chromium interaction and layout checks; screenshots are not visual approval.
const {chromium}=require("playwright"),http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,".."),out=path.join(root,"qa-screenshots");
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
 const file=req.url==="/before"?path.join(out,"before.html"):path.join(root,"index.html");
 res.setHeader("Content-Type","text/html; charset=utf-8");
 res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const base="http://127.0.0.1:"+server.address().port,browser=await chromium.launch({headless:true});
 const checks=[];
 try{
  for(const width of [320,375,390,768,1024,1440]){
   const context=await browser.newContext({viewport:{width,height:width<=390?780:900},reducedMotion:"reduce"});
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
   const beforeContext=await browser.newContext({viewport:{width,height:width<=390?780:900},reducedMotion:"reduce"});
   const before=await beforeContext.newPage();await before.route("**/*",route=>route.request().url().startsWith(base)?route.continue():route.abort());
   await before.goto(base+"/before");await before.locator('[data-act="start"]').click();
   await before.screenshot({path:path.join(out,"before-today-"+width+".png"),fullPage:true});
   await beforeContext.close();
  }
  fs.writeFileSync(path.join(out,"layout-results.json"),JSON.stringify(checks,null,2));
  console.log(JSON.stringify(checks));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
