// Record only synthetic demo sessions in isolated browser contexts.
// Real UI interaction, no external requests, no production data, no audio.
// The surrounding frame is a presentation overlay, not part of the product.
const {chromium}=require("playwright");
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const root=path.resolve(__dirname,".."),out=path.join(root,"qa-launch");
fs.mkdirSync(out,{recursive:true});
const shell='<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>*{box-sizing:border-box}html,body{margin:0;width:720px;height:1280px;overflow:hidden}body{background:#edf3ed;color:#243d36;font-family:"Noto Sans CJK JP",sans-serif;display:flex;align-items:center;flex-direction:column}header{width:100%;height:112px;padding:18px 36px 12px;display:flex;justify-content:space-between;align-items:center;background:#285d4b;color:#fff}header b{font-size:35px}header small{font-size:18px}#mode{font-weight:700;font-size:20px}.screen{margin:12px 0 0;width:560px;height:960px;overflow:hidden;border-radius:20px;box-shadow:0 8px 26px #253b3930;border:2px solid #afc4b8;background:white}iframe{border:none;width:420px;height:720px;transform:scale(1.324);transform-origin:top left;background:white}footer{width:100%;height:188px;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:15px 30px;gap:8px}#caption{font-size:28px;line-height:1.45;font-weight:700;text-align:center;max-width:650px}#small{font-size:16px;color:#4b6157}#counter{font-size:18px;color:#4b6157;font-weight:700}</style><body><header><div><b>先生っち</b><br><small>まなびたね｜先生の成長手帳</small></div><span id="mode"></span></header><div class="screen"><iframe title="先生っちの実際の操作画面" src="/"></iframe></div><footer><span id="counter"></span><div id="caption"></div><small id="small">操作紹介｜架空の入力例・端末内保存</small></footer></body></html>';
const routes={"/":["index.html","text/html; charset=utf-8"],"/index.html":["index.html","text/html; charset=utf-8"],"/guide.html":["guide.html","text/html; charset=utf-8"],"/pwa.js":["pwa.js","text/javascript"],"/character-art.js":["character-art.js","text/javascript"],"/assets/characters/manifest.json":["assets/characters/manifest.json","application/json"],"/sw.js":["sw.js","text/javascript"],"/manifest.webmanifest":["manifest.webmanifest","application/manifest+json"],"/icons/icon-192.png":["icons/icon-192.png","image/png"],"/icons/icon-512.png":["icons/icon-512.png","image/png"]};
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,"http://localhost").pathname;
 if(p==="/demo-shell"){res.setHeader("Content-Type","text/html; charset=utf-8");res.end(shell);return;}
 let route=routes[p];
 if(!route&&/^\/assets\/characters\/(jugyo|seito|gakkyu|ningen|team|anzen)\.webp$/.test(p))route=[p.slice(1),"image/webp"];
 if(!route||!fs.existsSync(path.join(root,route[0]))){res.statusCode=404;res.end();return;}
 res.setHeader("Content-Type",route[1]);res.end(fs.readFileSync(path.join(root,route[0])));
});
const hold=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function capture(browser,base,kind){
 const isResearch=kind==="research",label=isResearch?"研究主任モード":"個人研修モード";
 const context=await browser.newContext({viewport:{width:720,height:1280},deviceScaleFactor:1,reducedMotion:"reduce",serviceWorkers:"block",recordVideo:{dir:path.join(out,"raw"),size:{width:720,height:1280}}});
 const page=await context.newPage(),errors=[];
 page.on("pageerror",error=>errors.push(error.message));
 await page.route("**/*",route=>route.request().url().startsWith(base)?route.continue():route.abort());
 await page.goto(base+"/demo-shell");
 const frame=page.frameLocator("iframe");
 const click=sel=>frame.locator(sel).first().click();
 const fill=(sel,value)=>frame.locator(sel).fill(value);
 const show=async sel=>{const el=frame.locator(sel).first();await el.waitFor();await el.evaluate(node=>node.scrollIntoView({block:"center",behavior:"instant"}));};
 const setCaption=async (n,total,value)=>page.evaluate(({label,n,total,value})=>{
  document.getElementById("mode").textContent=label;document.getElementById("counter").textContent=n+" / "+total;document.getElementById("caption").textContent=value;
 },{label,n,total,value});
 const step=async(n,total,caption,action,ms=3500)=>{await setCaption(n,total,caption);await action();await hold(ms);};
 try{
  await frame.locator('[data-act="start"]').waitFor();
  if(isResearch){
   const total=7;
   await step(1,total,"研究主任モードから直接スタート",async()=>{await show('[data-act="start-research"]');});
   await step(2,total,"年間計画・研修会・研究授業へ、ホームから直接進める",async()=>{await click('[data-act="start-research"]');await show('.action-primary');await page.screenshot({path:path.join(out,"research-home.png")});});
   await step(3,total,"4月から3月の研修計画を組み立てる",async()=>{
    await click('.action-card[data-workspace-target="annual-training"]');await click('[data-annual-month="04"]');
    await fill("#annual-title","校内研修年間計画");await fill("#annual-month-theme","学びに向かう発問");await fill("#annual-month-objective","考えの根拠を見取る");
    await click('[data-act="saveAnnualMonth"]');await show("#annual-month-theme");
   });
   await step(4,total,"月の計画から、時間配分と研修会の進行案を作成",async()=>{await click('[data-act="openTrainingMeeting"]');await click('[data-meeting-preset="45"]');await show(".meeting-total");});
   await step(5,total,"協議の問いを設定。配布用ワークシートを印刷できる",async()=>{await show(".meeting-print-actions");await page.screenshot({path:path.join(out,"research-worksheet.png")});});
   await step(6,total,"研究授業の参観シート・研究協議を整理",async()=>{await click('.workspace-research-nav [data-workspace-target="research-lessons"]');await click('[data-act="createResearchLesson"]');await fill("#research-subject","理科・観察と考察");await show('[data-act="printResearchObservation"]');});
   await step(7,total,"年度末は端末内の実施記録を集計。先生っちで研修の流れを整理",async()=>{await click('.workspace-research-nav [data-workspace-target="research-summary"]');await show("#research-summary-print");},5000);
  }else{
   const total=7;
   await step(1,total,"小さな実践から成長する、先生のための手帳",async()=>{await show('[data-act="start"]');});
   await step(2,total,"個人研修モードで、今日の一歩を選ぶ",async()=>{await click('[data-act="start"]');await show(".action-primary");await page.screenshot({path:path.join(out,"personal-home.png")});});
   await step(3,total,"できた実践をチェック。忙しい日は一つでも",async()=>{
    await click(".action-primary");await fill("#intention","問いを一つ深める");await click("[data-toggle]");await show("[data-toggle]");
   });
   await step(4,total,"よかったこと・課題・次の一手を振り返る",async()=>{
    await click('[data-act="goReflect"]');await fill("#k_k","考える時間を確保した");await fill("#k_t","根拠を尋ねる問いを工夫する");await show("#k_k");
   });
   await step(5,total,"記録を確定して、日々の成長を残す",async()=>{await click('[data-act="commit"]');await show("#main-view");});
   await step(6,total,"30日実践プログラムにも、自分のペースで取り組む",async()=>{await click(".brand-home");await click('.action-card[data-tab="program"]');await show(".program-intro");await page.screenshot({path:path.join(out,"personal-program.png")});});
   await step(7,total,"成長の記録は端末内に。登録不要で無料",async()=>{await click(".brand-home");await click('.action-card[data-tab="growth"]');await show("#main-view");},5000);
  }
  assert.deepEqual(errors,[],"demo page errors");
  const video=page.video();await context.close();const source=await video.path();
  const target=path.join(out,"teacherchi-"+kind+"-intro.mp4");
  execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-y","-i",source,"-vf","scale=720:1280,setsar=1","-r","30","-c:v","libx264","-preset","fast","-crf","22","-pix_fmt","yuv420p","-movflags","+faststart","-an",target],{stdio:"inherit"});
  const report=JSON.parse(execFileSync("ffprobe",["-v","error","-show_streams","-show_format","-of","json",target],{encoding:"utf8"}));
  const v=report.streams.find(x=>x.codec_type==="video");
  assert.equal(v.width,720);assert.equal(v.height,1280);assert.equal(v.codec_name,"h264");assert.ok(!report.streams.some(x=>x.codec_type==="audio"));assert.ok(Number(report.format.duration)>=20);assert.ok(Number(report.format.duration)<=120);
  return {file:path.basename(target),durationSeconds:Number(report.format.duration),width:v.width,height:v.height,codec:v.codec_name,audio:false,bytes:fs.statSync(target).size,syntheticData:true,visualReview:false};
 }finally{await context.close().catch(()=>{});}
}
(async()=>{
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const base="http://127.0.0.1:"+server.address().port,browser=await chromium.launch({headless:true});
 try{
  const reports=await Promise.all(["personal","research"].map(kind=>capture(browser,base,kind)));
  fs.writeFileSync(path.join(out,"demo-report.json"),JSON.stringify(reports,null,2));console.log(JSON.stringify(reports));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
