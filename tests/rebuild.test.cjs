const fs=require("node:fs"),vm=require("node:vm"),test=require("node:test"),assert=require("node:assert/strict");
const html=fs.readFileSync(require("node:path").join(__dirname,"../index.html"),"utf8");
const js=html.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/load\(\);\s*render\(\);\s*$/,"");
const context=vm.createContext({console,document:{getElementById(){return null},addEventListener(){}},localStorage:{data:new Map(),getItem(k){return this.data.get(k)??null},setItem(k,v){this.data.set(k,String(v))},removeItem(k){this.data.delete(k)}},setTimeout,clearTimeout});
vm.runInContext(js,context);
const run=expr=>vm.runInContext(expr,context);
test("all data wired",()=>{assert.equal(run("MISSIONS.filter(m=>m.id.startsWith('ps')).length"),19);assert.equal(run("Object.values(MONTHLY).flatMap(m=>m.items).length"),73);assert.equal(run("PRACTICE.items.length"),117);assert.equal(run("new Set(MISSIONS.map(m=>m.id)).size===MISSIONS.length"),true);});
test("XP gain and reversal",()=>{assert.equal(run("(()=>{const p={level:1,xp:0,totalXp:0};applyXp(p,60);return p.level===2&&p.xp===0&&(applyXp(p,-18),p.level===1&&p.xp===42&&p.totalXp===42)})()"),true);});
test("legacy backup normalization",()=>{assert.equal(run("(()=>{const d=defaultState();delete d.practiceChecks;delete d.drafts;delete d.version;const n=normalizeState(d);return !!n.practiceChecks&&!!n.drafts&&n.version===2})()"),true);assert.throws(()=>run("normalizeState({setup:true,player:{startDate:'invalid',totalXp:10}})"));assert.throws(()=>run("normalizeMissions([{id:'__proto__'}])"));});
test("fiscal year and practice cycles",()=>{assert.equal(run("practiceYear('2027-03-31')"),2026);assert.equal(run("practiceYear('2027-04-01')"),2027);assert.equal(run("practiceKey({id:'x',type:'setup'},'2027-03-31')"),"FY2026|x");assert.notEqual(run("practiceKey({id:'x',type:'routine',cycle:'daily'},'2026-12-07')"),run("practiceKey({id:'x',type:'routine',cycle:'daily'},'2026-12-08')"));assert.equal(run("practiceKey({id:'x',type:'routine',cycle:'weekly'},'2026-12-07')"),run("practiceKey({id:'x',type:'routine',cycle:'weekly'},'2026-12-08')"));assert.equal(run("practiceKey({id:'x',type:'setup'},'2026-12-08',true)"),"R2026-12|x");});
test("data references",()=>{assert.equal(run("Object.values(MONTHLY).every(m=>m.items.every(i=>CATS[i.cat]&&XP[i.lv]&&(!i.sub||i.sub.every(id=>PRACTICE_BY_ID[id]))))"),true);assert.equal(run("PRACTICE.items.every(i=>Array.isArray(i.months)&&(!i.mission||getMission(i.mission)))"),true);});

test("30 original role missions have unique IDs and valid categories",()=>{
 assert.equal(run("MISSIONS.filter(m=>m.role).length"),30);
 assert.equal(run("MISSIONS.filter(m=>m.role).every(m=>Object.hasOwn(ROLES,m.role)&&CATS[m.cat]&&XP[m.lv])"),true);
});
test("old backups preserve profile defaults; current profiles survive backup",()=>{
 assert.equal(run("(()=>{let d=defaultState();delete d.profile;const p=normalizeState(d).profile;return p.role==='general'&&p.course==='balanced'&&p.load==='3'&&p.focus==='all'})()"),true);
 assert.equal(run("(()=>{let d=defaultState();d.profile={role:'support',course:'veteran',load:'1',focus:'anzen'};const p=normalizeState(d).profile;return p.role==='support'&&p.course==='veteran'&&p.load==='1'&&p.focus==='anzen'})()"),true);
});
test("recommendations preserve requested count, role and unique categories",()=>{
 assert.equal(run("(()=>{state=defaultState();for(const role of Object.keys(ROLES))for(const course of Object.keys(COURSES))for(const load of ['1','2','3'])for(let i=0;i<12;i++){const list=generateMissions('2026-12-08',{role,course,load,focus:'jugyo'});const defs=list.map(m=>getMission(m.id));if(list.length!==Number(load)||new Set(list.map(m=>m.id)).size!==list.length||new Set(defs.map(m=>m.cat)).size!==list.length||defs.some(m=>m.role&&m.role!==role)||(role!=='general'&&!defs.some(m=>m.role===role)))return false;}return true})()"),true);
});
test("seasonal missions use target date and cycle excludes already completed missions",()=>{
 assert.equal(run("activeSeasonal('2026-12-08').some(m=>m.id==='se15')&&!activeSeasonal('2026-12-08').some(m=>m.id==='se01')&&activeSeasonal('2027-04-01').some(m=>m.id==='se01')"),true);
 assert.equal(run("(()=>{state=defaultState();state.history['2026-12-07']={missions:[{id:'ps2',done:true}]};return !missionCycleAvailable(getMission('ps2'),'2026-12-08')&&missionCycleAvailable(getMission('ps2'),'2026-12-14')})()"),true);
});
test("home primary CTA changes with progress, has six unique entry cards",()=>{
 assert.equal(run("(()=>{state=defaultState();state.setup=true;state.profile=normalizeProfile({course:'middle',role:'coordinator',load:'2',focus:'team'});state.today={date:todayStr(),phase:'active',missions:generateMissions(),intention:'',kpt:{k:'',p:'',t:''},rating:0,gained:0};const home=renderHome();if(!home.includes('今日の実践をチェックする')||!home.includes('目的から選ぶ')||!home.includes('mission-preview')||!home.includes('mini-kpt')||((home.match(/data-tab=/g)||[]).length!==6))return false;state.today.phase='reflect';if(!renderHome().includes('振り返りの続きを書く'))return false;state.today.phase='done';return renderHome().includes('明日の実践を準備する')})()"),true);
});
test("navigation preserves prior tab and defaults to home for new or invalid tab",()=>{
 assert.equal(run("(()=>{const d=defaultState();if(d.tab!=='home')return false;d.tab='records';if(normalizeState(d).tab!=='records')return false;d.tab='invalid';return normalizeState(d).tab==='home'})()"),true);
});
test("CTA and reflection rendering preserve role labels and accessible task state",()=>{
 assert.equal(run("(()=>{state=defaultState();state.setup=true;state.profile=normalizeProfile({course:'middle',role:'coordinator',load:'2',focus:'team'});state.today={date:todayStr(),phase:'active',missions:generateMissions(),intention:'',kpt:{k:'',p:'',t:''},rating:0,gained:0};const work=renderToday();state.tab='records';return work.includes('主任・校務分掌')&&work.includes('2件')&&work.includes('未達成：')&&work.includes('振り返りを書く')&&renderHeader().includes('mini-player')&&!renderHeader().includes('class=\"device\"')})()"),true);
});


test("evolution unlock is based on distinct finalized daily missions, not XP or monthly checks",()=>{
 assert.equal(run("(()=>{const s=defaultState();s.stats.jugyo=1000;s.monthChecks['2026-04']={m04e:true};s.history['2026-04-01']={missions:[{id:'j1',done:true},{id:'j2',done:true},{id:'j3',done:false}]};s.history['2026-04-02']={missions:[{id:'j1',done:true}]};s.evolution='jugyo';if(evolutionProgress(s).jugyo!==2||activeEvolution(s)!=='base')return false;s.history['2026-04-03']={missions:[{id:'j3',done:true}]};return evolutionProgress(s).jugyo===3&&activeEvolution(s)==='jugyo'&&evolutionName(s)===EVOLUTIONS.jugyo.name})()"),true);
});
test("legacy evolution defaults and annual memo migration",()=>{
 assert.equal(run("(()=>{let d=defaultState();delete d.evolution;delete d.portfolioNotes;const a=normalizeState(d);if(a.evolution!=='base'||Object.keys(a.portfolioNotes).length!==0)return false;d.portfolioNotes={'2026':{goal:'test',learning:'learn',next:'next'}};d.evolution='jugyo';d.tab='portfolio';const b=normalizeState(d);return b.evolution==='base'&&b.tab==='portfolio'&&b.portfolioNotes['2026'].learning==='learn'})()"),true);
});
test("fiscal year boundaries and aggregation with daily and monthly XP separated",()=>{
 assert.equal(run("(()=>{const s=defaultState();s.history['2026-03-31']={xp:99,missions:[{id:'j1',done:true}],kpt:{k:'before'}};s.history['2026-04-01']={xp:25,missions:[{id:'j1',done:true},{id:'j2',done:false}],kpt:{k:'ok'}};s.history['2027-03-31']={xp:10,missions:[{id:'j1',done:true}],kpt:{}};s.history['2027-04-01']={xp:99,missions:[{id:'j1',done:true}],kpt:{}};s.monthChecks['2026-04']={m04e:true};s.monthBonus['2026-04']=true;const p=portfolioSummary(s,2026),xp=XP[monthData('2026-04').items.find(x=>x.id==='m04e').lv];return p.months.length===12&&p.months[0].key==='2026-04'&&p.months[11].key==='2027-03'&&p.totals.days===2&&p.totals.completed===2&&p.totals.planned===3&&p.totals.reflections===1&&p.totals.dailyXp===35&&p.totals.monthXp===xp&&p.totals.bonusXp===40&&p.cats.jugyo===20+xp})()"),true);
});
test("portfolio CSV only contains numeric aggregate data, no free notes or names",()=>{
 assert.equal(run("(()=>{const s=defaultState();s.player.name='SECRET_NAME';s.portfolioNotes['2026']={goal:'SECRET_GOAL'};s.history['2026-04-01']={xp:10,missions:[{id:'j1',done:true}],kpt:{k:'SECRET_NOTE'}};const csv=portfolioCSV(portfolioSummary(s,2026));return csv.startsWith('\\uFEFF')&&csv.split('\\r\\n').length===13&&!csv.includes('SECRET')&&csv.includes('2026-04')})()"),true);
});
test("report rendering provides print, CSV and memo controls without including names",()=>{
 assert.equal(run("(()=>{state=defaultState();state.setup=true;state.player.name='SECRET_NAME';const html=renderPortfolio();return html.includes('年間成長ポートフォリオ')&&html.includes('printPortfolio')&&html.includes('exportPortfolio')&&html.includes('pf_goal')&&html.includes('portfolio-report')&&!html.includes('SECRET_NAME')})()"),true);
});

test("light pace preserves all mission IDs, checked states, and draft fields",()=>{
 assert.equal(run("(()=>{state=defaultState();state.today={date:'2026-12-09',phase:'active',missions:[{id:'j1',done:true},{id:'j2',done:false},{id:'j3',done:false}],intention:'keep',kpt:{k:'draft'}};const before=JSON.stringify(state.today.missions);if(!changeTodayPace('light'))return false;const list=visibleMissionIndices(state.today);changeTodayPace('rest');if(!isRestDay(state,'2026-12-09'))return false;changeTodayPace('normal');return JSON.stringify(state.today.missions)===before&&list.length===2&&state.today.intention==='keep'&&state.today.kpt.k==='draft'&&!isRestDay(state,'2026-12-09')})()"),true);
});
test("rest bridges recorded days without incrementing XP or record count",()=>{
 assert.equal(run("(()=>{const s=defaultState();s.player.totalXp=100;s.player.daysDone=7;s.restDays={'2026-12-05':'manual','2026-12-06':'weekend'};return canBridgeStreak(s,'2026-12-04','2026-12-07')&&!canBridgeStreak(s,'2026-12-04','2026-12-08')&&s.player.totalXp===100&&s.player.daysDone===7})()"),true);
});
test("weekend policy is opt-in, prospective, and never marks completed dates",()=>{
 assert.equal(run("(()=>{const s=defaultState();s.restPolicy={weekends:true,since:'2026-12-05'};s.history['2026-12-06']={missions:[]};markScheduledRests(s,'2026-12-03','2026-12-07');return s.restDays['2026-12-05']==='weekend'&&!s.restDays['2026-12-06']&&!s.restDays['2026-12-04']&&!s.restDays['2026-11-29']})()"),true);
});
test("rest data migrates from old backups and remains separate in portfolio",()=>{
 assert.equal(run("(()=>{const s=defaultState();delete s.restDays;delete s.restPolicy;const old=normalizeState(s);if(old.restPolicy.weekends||Object.keys(old.restDays).length)return false;s.restDays={'2026-12-05':'manual','2026-12-06':'weekend','2027-04-01':'manual'};s.restPolicy={weekends:true,since:'2026-12-05'};const a=normalizeState(s),p=portfolioSummary(a,2026);return p.totals.restDays===2&&p.totals.days===0&&p.totals.dailyXp===0&&portfolioCSV(p).includes('休息日数')&&a.restPolicy.weekends})()"),true);
});

test("collection goal survives migration and invalid values are rejected",()=>{
 assert.equal(run("(()=>{const s=defaultState();delete s.collectionGoal;if(normalizeState(s).collectionGoal!=='')return false;s.collectionGoal='jugyo';if(normalizeState(s).collectionGoal!=='jugyo')return false;s.collectionGoal='__proto__';return normalizeState(s).collectionGoal===''})()"),true);
});
test("collection suggestions omit completed missions and other roles",()=>{
 assert.equal(run("(()=>{const s=defaultState();s.profile.role='specialist';s.history['2026-12-01']={missions:[{id:'j1',done:true}]};s.today={date:'2026-12-09',phase:'active',missions:[{id:'j2',done:false}]};const ms=collectionSuggestions(s,'jugyo');return ms.length===3&&ms[0].id==='j2'&&ms.every(m=>m.id!=='j1'&&m.cat==='jugyo'&&(!m.role||m.role==='specialist'))})()"),true);
});
test("collection slot replacement preserves checked missions, notes, rest and completed days",()=>{
 assert.equal(run("(()=>{const s=defaultState();s.collectionGoal='jugyo';s.today={date:'2026-12-09',phase:'active',pace:'light',focusId:'s1',missions:[{id:'n1',done:true},{id:'s1',done:false,note:''},{id:'g1',done:false,note:'keep'}],intention:'keep',kpt:{k:'draft'}};const id=collectionSuggestions(s,'jugyo')[0].id;if(collectionSlots(s,id).join(',')!=='1'||replaceCollectionMission(s,id,0)||replaceCollectionMission(s,id,2))return false;s.restDays['2026-12-09']='manual';if(replaceCollectionMission(s,id,1))return false;delete s.restDays['2026-12-09'];if(!replaceCollectionMission(s,id,1))return false;s.today.phase='done';return s.today.missions[0].done&&s.today.missions[2].note==='keep'&&s.today.focusId===id&&s.today.intention==='keep'&&s.today.kpt.k==='draft'&&!replaceCollectionMission(s,collectionSuggestions(s,'jugyo')[1].id,2)})()"),true);
});
test("mission encyclopedia search and completion filters retain all mission counts",()=>{
 assert.equal(run("(()=>{const s=defaultState();s.history['2026-12-01']={missions:[{id:'j1',done:true}]};const all=zukanEntries(s);return all.length===MISSIONS.length+SEASONAL.length&&zukanEntries(s,'all','done').length===1&&zukanEntries(s,'all','todo').length===all.length-1&&zukanEntries(s,'seasonal').every(m=>m.season)&&zukanEntries(s,'all','all','___no_match___').length===0})()"),true);
});

test("all-history record search is sorted and does not truncate or change data",()=>{
 assert.equal(run("(()=>{const s=defaultState();for(let i=0;i<45;i++){const d=shift('2025-04-01',i);s.history[d]={missions:[{id:'j1',done:true}],intention:i===0?'発問を工夫  ＡＢＣ':'別の記録',kpt:{k:'記録'}};}const before=JSON.stringify(s);const all=recordEntries(s),hit=recordEntries(s,{query:'発問 abc'});return all.length===45&&all[0][0]==='2025-05-15'&&hit.length===1&&hit[0][0]==='2025-04-01'&&before===JSON.stringify(s)})()"),true);
});
test("record filters use April fiscal years and completed mission categories",()=>{
 assert.equal(run("(()=>{const s=defaultState();s.history['2025-03-31']={missions:[{id:'j1',done:true}]};s.history['2025-04-01']={missions:[{id:'j1',done:false}]};s.history['2026-03-31']={missions:[{id:'j1',done:true}]};s.history['2026-04-01']={missions:[{id:'j1',done:true}]};return recordYears(s).join(',')==='2026,2025,2024'&&recordEntries(s,{year:'2025'}).length===2&&recordEntries(s,{year:'2025',month:'3',category:'jugyo'}).length===1&&recordEntries(s,{year:'2025',month:'4',category:'jugyo'}).length===0})()"),true);
});
test("weekly focus appears from the previous week, not a current or older plan",()=>{
 assert.equal(run("(()=>{const s=defaultState();const d='2026-12-09';s.weekNotes[isoWeek(shift(d,-14))]='old';s.weekNotes[isoWeek(shift(d,-7))]=' next ';s.weekNotes[isoWeek(d)]='future';return weeklyFocus(s,d)==='next'&&weeklyFocus(defaultState(),d)===''})()"),true);
});
test("weekly planning is accessible before any daily record is completed",()=>{
 assert.equal(run("(()=>{state=defaultState();return renderWeeklyReview().includes('来週の重点')&&renderWeeklyReview().includes('wn_'+isoWeek(todayStr()))})()"),true);
});

test("30-day program has stable unique IDs, six categories and five themes each",()=>{
 assert.equal(run("PROGRAM30.length===30&&new Set(PROGRAM30.map(x=>x.id)).size===30&&PROGRAM30.every((x,i)=>x.day===i+1&&x.id==='p30-'+String(i+1).padStart(2,'0')&&ORDER.includes(x.cat)&&x.title&&x.action&&x.reflection)&&ORDER.every(c=>PROGRAM30.filter(x=>x.cat===c).length===5)"),true);
});
test("program migration defaults and validates saved fields without touching legacy state",()=>{
 assert.equal(run("(()=>{const s=defaultState();delete s.program30;s.player.totalXp=123;const n=normalizeState(s);if(n.program30.version!==1||Object.keys(n.program30.entries).length||n.player.totalXp!==123)return false;s.program30={version:1,selected:'p30-02',entries:{'p30-02':{note:'draft',next:'next',done:true,completedOn:'2026-12-09'},'unknown':{done:true}}};const a=normalizeState(s);return a.program30.selected==='p30-02'&&a.program30.entries['p30-02'].note==='draft'&&a.program30.entries['p30-02'].done&&Object.keys(a.program30.entries).length===1&&a.player.totalXp===123})()"),true);
});
test("program completion is independent, idempotent, reversible and preserves notes",()=>{
 assert.equal(run("(()=>{const s=defaultState(),p=s.program30;const before=JSON.stringify({player:s.player,stats:s.stats,history:s.history,rest:s.restDays});saveProgramFields(p,'p30-01','a','b');if(programSummary(p).drafts!==1)return false;setProgramCompletion(p,'p30-01',true,'2026-12-09');setProgramCompletion(p,'p30-01',true,'2026-12-10');if(programSummary(p).completed!==1||p.entries['p30-01'].completedOn!=='2026-12-09'||programSummary(p).next.id!=='p30-02')return false;setProgramCompletion(p,'p30-01',false);return programSummary(p).completed===0&&p.entries['p30-01'].note==='a'&&p.entries['p30-01'].next==='b'&&p.entries['p30-01'].completedOn===''&&before===JSON.stringify({player:s.player,stats:s.stats,history:s.history,rest:s.restDays})})()"),true);
});
test("all 30 themes finish the program and selection remains freely revisitable",()=>{
 assert.equal(run("(()=>{const p=defaultProgram30();for(const item of PROGRAM30)setProgramCompletion(p,item.id,true,'2026-12-09');const x=programSummary(p);if(x.completed!==30||x.next!==null||!ORDER.every(c=>x.categories[c]===5))return false;p.selected='p30-01';return selectedProgramDay(p).day===1})()"),true);
});

test("program report is derived from self-records and CSV excludes personal free text",()=>{
 assert.equal(run("(()=>{const p=defaultProgram30();saveProgramFields(p,'p30-01','SECRET_NOTE','SECRET_NEXT');setProgramCompletion(p,'p30-01',true,'2026-12-09');const r=programReport(p),csv=programReportCSV(p);return r.completed===1&&r.noteCount===1&&r.nextCount===1&&r.first==='2026-12-09'&&!r.certificate&&r.rows.length===30&&!csv.includes('SECRET')&&csv.split('\\r\\n').length===31})()"),true);
});
test("achievement card is only available after all 30 recorded themes",()=>{
 assert.equal(run("(()=>{const p=defaultProgram30();for(const item of PROGRAM30.slice(0,29))setProgramCompletion(p,item.id,true,'2026-12-09');if(programReport(p).certificate||renderProgramReport(p).includes('id=\"program-card-print\"'))return false;setProgramCompletion(p,'p30-30',true,'2026-12-10');if(!programReport(p).certificate||!renderProgramReport(p).includes('id=\"program-card-print\"'))return false;setProgramCompletion(p,'p30-30',false);return !programReport(p).certificate})()"),true);
});
test("custom courses have stable IDs and do not modify ordinary missions or the fixed program",()=>{
 assert.equal(run("(()=>{const s=defaultState(),before=JSON.stringify({player:s.player,history:s.history,program:s.program30}),p=s.customTraining;if(!addCustomCourse(p,'理科研修','問いを改善'))return false;const c=customCurrent(p);if(!addCustomTheme(c,'jugyo','発問','問い返す','何が変わったか'))return false;const m=customTheme(c);m.note='keep';setCustomCompletion(c,m.id,true,'2026-12-09');setCustomCompletion(c,m.id,true,'2026-12-10');if(m.completedOn!=='2026-12-09'||customCourseSummary(c).done!==1)return false;setCustomArchived(c,true);if(addCustomTheme(c,'jugyo','x','y','')||setCustomCompletion(c,m.id,false))return false;setCustomArchived(c,false);setCustomCompletion(c,m.id,false);return c.id==='c1'&&m.id==='t1'&&m.note==='keep'&&m.completedOn===''&&before===JSON.stringify({player:s.player,history:s.history,program:s.program30})})()"),true);
});
test("custom training backup migration preserves notes, archive status, and rejects duplicates",()=>{
 assert.equal(run("(()=>{const s=defaultState();delete s.customTraining;if(normalizeState(s).customTraining.courses.length!==0)return false;s.customTraining=defaultCustomTraining();addCustomCourse(s.customTraining,'course','goal');const c=customCurrent(s.customTraining);addCustomTheme(c,'anzen','theme','action','');customTheme(c).note='note';setCustomArchived(c,true);const n=normalizeState(s).customTraining;return n.courses[0].archived&&n.courses[0].themes[0].note==='note'&&n.nextCourse===2&&n.courses[0].nextTheme===2})()"),true);
 assert.throws(()=>run("(()=>{const p=defaultCustomTraining();addCustomCourse(p,'c','');p.courses.push(p.courses[0]);return normalizeCustomTraining(p)})()"));
});
test("custom course and theme limits preserve prior entries",()=>{
 assert.equal(run("(()=>{const p=defaultCustomTraining();for(let i=0;i<8;i++)addCustomCourse(p,'course '+i,'');const c=customCurrent(p);for(let i=0;i<30;i++)addCustomTheme(c,'team','theme '+i,'action','');return !addCustomCourse(p,'extra','')&&!addCustomTheme(c,'team','extra','action','')&&p.courses.length===8&&c.themes.length===30})()"),true);
});

test("twelve presets are valid, each with six practice themes",()=>{
 assert.equal(run("TRAINING_TEMPLATE_PRESETS.length===12&&TRAINING_TEMPLATE_PRESETS.every(p=>validateTrainingTemplate(p.template).themes.length===6)"),true);
});
test("course distribution excludes all personal record fields and creates a new blank copy",()=>{
 assert.equal(run("(()=>{const x=defaultCustomTraining();addCustomCourse(x,'Study','Goal');const c=customCurrent(x);addCustomTheme(c,'jugyo','Topic','Action','Question');const m=customTheme(c);m.note='SECRET';m.next='PRIVATE';setCustomCompletion(c,m.id,true,'2026-12-09');const before=JSON.stringify(c),v=courseTemplate(c),raw=JSON.stringify(v);if(raw.includes('SECRET')||raw.includes('PRIVATE')||raw.includes('completedOn')||raw.includes('definitionLocked')||Object.keys(v.themes[0]).length!==4)return false;if(!importTrainingTemplate(x,v))return false;const copy=customCurrent(x);return x.courses.length===2&&copy.id!==c.id&&copy.themes[0].note===''&&!copy.themes[0].done&&copy.themes[0].completedOn===''&&before===JSON.stringify(c)})()"),true);
});
test("strict template validation rejects backups, private record fields, invalid categories and excessive content",()=>{
 assert.throws(()=>run("validateTrainingTemplate(defaultState())"));
 assert.throws(()=>run("(()=>{const v=JSON.parse(JSON.stringify(TRAINING_TEMPLATE_PRESETS[0].template));v.themes[0].note='private';return validateTrainingTemplate(v)})()"));
 assert.throws(()=>run("(()=>{const v=JSON.parse(JSON.stringify(TRAINING_TEMPLATE_PRESETS[0].template));v.themes[0].cat='__proto__';return validateTrainingTemplate(v)})()"));
 assert.throws(()=>run("(()=>{const v=JSON.parse(JSON.stringify(TRAINING_TEMPLATE_PRESETS[0].template));v.title='x'.repeat(81);return validateTrainingTemplate(v)})()"));
});
test("import is atomic at the course limit and rejects malformed definitions",()=>{
 assert.equal(run("(()=>{const x=defaultCustomTraining();for(let i=0;i<8;i++)addCustomCourse(x,'Course '+i,'');const before=JSON.stringify(x);return !importTrainingTemplate(x,TRAINING_TEMPLATE_PRESETS[0].template)&&JSON.stringify(x)===before})()"),true);
});
test("theme edits are permitted only before a theme has been used and preserve stable IDs",()=>{
 assert.equal(run("(()=>{const x=defaultCustomTraining();addCustomCourse(x,'Course','');const c=customCurrent(x);addCustomTheme(c,'jugyo','Old','Action','');const m=customTheme(c);if(!editCustomTheme(c,m.id,'seito','New','New action','Why?')||m.id!=='t1'||m.title!=='New')return false;setCustomCompletion(c,m.id,true,'2026-12-09');setCustomCompletion(c,m.id,false);if(editCustomTheme(c,m.id,'jugyo','Again','Action',''))return false;const a=normalizeCustomTraining(x);return a.courses[0].themes[0].definitionLocked===true&&!themeCanEdit(a.courses[0],a.courses[0].themes[0])})()"),true);
});

test("library catalog has 12 courses and 72 complete, shareable themes with valid metadata",()=>{
 assert.equal(run("TRAINING_TEMPLATE_PRESETS.length===12&&new Set(TRAINING_TEMPLATE_PRESETS.map(p=>p.id)).size===12&&TRAINING_TEMPLATE_PRESETS.reduce((n,p)=>n+p.template.themes.length,0)===72&&TRAINING_TEMPLATE_PRESETS.every(p=>Object.hasOwn(TRAINING_LIBRARY_GROUPS,p.group)&&p.roles.length>0&&p.roles.every(r=>Object.hasOwn(ROLES,r))&&p.template.themes.every(m=>m.reflection.trim()))"),true);
});
test("library keyword, group and role filters compose without changing the catalog",()=>{
 assert.equal(run("(()=>{const before=JSON.stringify(TRAINING_TEMPLATE_PRESETS),x=libraryEntries({query:'ＩＣＴ'}),y=libraryEntries({group:'lesson',role:'specialist',query:'理科'});return x.some(p=>p.id==='digital-citizenship')&&y.length===1&&y[0].id==='science-safety'&&libraryEntries({group:'support',query:'理科'}).length===0&&libraryEntries({query:'__no_match__'}).length===0&&JSON.stringify(TRAINING_TEMPLATE_PRESETS)===before})()"),true);
});
test("role recommendation sorts relevant courses first without excluding the rest",()=>{
 assert.equal(run("(()=>{const p=libraryEntries({preferredRole:'support'});let unrelated=false;for(const x of p){if(!x.roles.includes('support'))unrelated=true;else if(unrelated)return false;}return p.length===12&&libraryEntries({preferredRole:'general'})[0].id==='class-safety'})()"),true);
});
test("a full training library remains browsable and exportable without additional course capacity",()=>{
 assert.equal(run("(()=>{state=defaultState();for(let i=0;i<8;i++)addCustomCourse(state.customTraining,'Course '+i,'');const html=renderTrainingLibrary();return html.includes('8コース登録済み')&&html.includes('data-library-preset')&&libraryEntries().length===12&&courseTemplate({title:'test',goal:'',themes:TRAINING_TEMPLATE_PRESETS[0].template.themes}).themes.length===6})()"),true);
});
test("library tab and existing custom courses survive normalization",()=>{
 assert.equal(run("(()=>{const s=defaultState();addCustomCourse(s.customTraining,'Saved','');s.tab='training-library';const before=JSON.stringify(s.customTraining),n=normalizeState(s);return n.tab==='training-library'&&JSON.stringify(n.customTraining)===before})()"),true);
});

test("annual plan uses a fiscal year from April through next March and migrates old saves",()=>{
 assert.equal(run("(()=>{const s=defaultState();delete s.annualTraining;const n=normalizeState(s),p=annualCurrentPlan(n.annualTraining,'2026-12-09');return p.year===2026&&Object.keys(p.months).sort().join(',')==='01,02,03,04,05,06,07,08,09,10,11,12'&&ANNUAL_MONTHS.join(',')==='04,05,06,07,08,09,10,11,12,01,02,03'&&annualMonthLabel(2026,'01')==='2027年1月'&&annualCurrentYear(n.annualTraining,'2027-01-03')===2026})()"),true);
});
test("annual draft fills only empty months and never changes existing plan fields",()=>{
 assert.equal(run("(()=>{const p=defaultAnnualPlan(2026);p.title='研修計画';p.goal='keep';p.months['04'].activity='existing';p.months['05'].course='lesson-study';const a=JSON.stringify(p.months['04']),b=JSON.stringify(p.months['05']);return annualFillDraft(p)===10&&JSON.stringify(p.months['04'])===a&&JSON.stringify(p.months['05'])===b&&p.title==='研修計画'&&p.goal==='keep'&&annualSummary(p).planned===12&&annualFillDraft(p)===0})()"),true);
});
test("annual plan exports definition only and imports into a separate year without replacing saved plans",()=>{
 assert.equal(run("(()=>{const s=defaultState(),a=s.annualTraining,p=defaultAnnualPlan(2026);p.months['04'].theme='Public topic';s.player.teacher='SECRET';s.history['2026-12-01']={xp:5,missions:[],kpt:{k:'PRIVATE'}};annualSetPlan(a,p);const before=JSON.stringify(a),file=annualPlanFile(p),raw=JSON.stringify(file);if(raw.includes('SECRET')||raw.includes('PRIVATE')||raw.includes('history')||annualImportPlan(a,file)||JSON.stringify(a)!==before)return false;const q=defaultAnnualPlan(2027);q.goal='New plan';return annualImportPlan(a,annualPlanFile(q))&&a.plans['2027'].goal==='New plan'&&a.plans['2026'].months['04'].theme==='Public topic'&&s.player.teacher==='SECRET'})()"),true);
});
test("annual plan validation rejects invalid keys, year, references, and private records",()=>{
 assert.throws(()=>run("validateAnnualPlanFile(defaultState())"));
 assert.throws(()=>run("(()=>{const f=annualPlanFile(defaultAnnualPlan(2026));f.plan.months['04'].note='private';return validateAnnualPlanFile(f)})()"));
 assert.throws(()=>run("(()=>{const f=annualPlanFile(defaultAnnualPlan(2026));f.plan.months['04'].course='__proto__';return validateAnnualPlanFile(f)})()"));
 assert.throws(()=>run("(()=>{const f=annualPlanFile(defaultAnnualPlan(2026));f.plan.year=2101;return validateAnnualPlanFile(f)})()"));
});
test("annual plan year capacity and roundtrip preserve all previous personal data",()=>{
 assert.equal(run("(()=>{const s=defaultState();s.tab='annual-training';s.player.totalXp=123;for(let i=0;i<12;i++){const p=defaultAnnualPlan(2020+i);p.goal='Plan '+i;if(!annualSetPlan(s.annualTraining,p))return false;}const before=JSON.stringify(s.annualTraining);if(annualSetPlan(s.annualTraining,defaultAnnualPlan(2032))||JSON.stringify(s.annualTraining)!==before)return false;const n=normalizeState(s);return n.tab==='annual-training'&&JSON.stringify(n.annualTraining)===before&&n.player.totalXp===123})()"),true);
});

test("meeting month keys preserve fiscal-year boundaries and migrate old saves",()=>{
 assert.equal(run("(()=>{const s=defaultState();delete s.meetingTraining;const n=normalizeState(s);return meetingKey(2026,'04')==='2026-04'&&meetingKey(2026,'03')==='2027-03'&&meetingFiscalYear('2027-03')===2026&&meetingValidKey('2101-03')&&!meetingValidKey('2101-04')&&Object.keys(n.meetingTraining.entries).length===0})()"),true);
});
test("meeting starts from annual plan once and later plan changes never overwrite the agenda or review",()=>{
 assert.equal(run("(()=>{const s=defaultState(),p=defaultAnnualPlan(2026),m=p.months['04'];m.theme='Study';m.objective='Goal';m.activity='Prepare';const x=s.meetingTraining;if(!ensureTrainingMeeting(x,'2026-04',m))return false;const e=x.entries['2026-04'];e.review.learning='Keep';m.theme='Changed';ensureTrainingMeeting(x,'2026-04',m);return e.title==='Study'&&e.goal==='Goal'&&e.preparation==='Prepare'&&e.review.learning==='Keep'&&x.entries['2026-04']===e})()"),true);
});
test("30,45,60 minute presets change only time allocation and leave authored content untouched",()=>{
 assert.equal(run("(()=>{const e=defaultTrainingMeeting();e.steps[1].text='Edited';e.review.next='Keep';for(const min of [30,45,60]){if(!applyMeetingPreset(e,min)||meetingTotal(e)!==min||e.steps[1].text!=='Edited'||e.review.next!=='Keep')return false;}return !applyMeetingPreset(e,99)&&meetingTotal(e)===60&&meetingMinutes(0)===null&&meetingMinutes(121)===null})()"),true);
});
test("handout data and print markup exclude facilitator review and personal records",()=>{
 assert.equal(run("(()=>{const e=defaultTrainingMeeting();e.title='Public theme';e.review={learning:'SECRET',decision:'PRIVATE',next:'HIDDEN'};e.held=true;const raw=JSON.stringify(meetingHandout(e)),html=renderMeetingPrint(e,'2026-04');return raw.includes('Public theme')&&html.includes('Public theme')&&html.includes('meeting-worksheet-print')&&html.includes('meeting-agenda-print')&&!/SECRET|PRIVATE|HIDDEN|held|review/.test(raw)&&!/SECRET|PRIVATE|HIDDEN/.test(html)})()"),true);
});
test("meeting backup normalization preserves private review, selection, and independent data",()=>{
 assert.equal(run("(()=>{const s=defaultState();s.player.totalXp=123;s.tab='training-meeting';ensureTrainingMeeting(s.meetingTraining,'2026-04',defaultAnnualMonth());const e=currentTrainingMeeting(s.meetingTraining);e.review.decision='Keep';e.held=true;e.steps[0].minutes=12;const n=normalizeState(s),copy=currentTrainingMeeting(n.meetingTraining);return n.tab==='training-meeting'&&n.player.totalXp===123&&n.meetingTraining.selected==='2026-04'&&copy.review.decision==='Keep'&&copy.held&&copy.steps[0].minutes===12&&Object.keys(n.annualTraining.plans).length===0})()"),true);
});
test("meeting records have bounded capacity and invalid month keys are rejected",()=>{
 assert.equal(run("(()=>{const x=defaultMeetingTraining();for(let y=2000;y<2012;y++)for(const m of ANNUAL_MONTHS){if(!ensureTrainingMeeting(x,meetingKey(y,m),defaultAnnualMonth()))return false;}const before=JSON.stringify(x);return !ensureTrainingMeeting(x,'2012-04',defaultAnnualMonth())&&!ensureTrainingMeeting(x,'2026-13',defaultAnnualMonth())&&JSON.stringify(x)===before})()"),true);
 assert.throws(()=>run("normalizeMeetingTraining({version:1,selected:'',entries:{'2026-13':defaultTrainingMeeting()}})"));
});

test("research lessons support multiple entries per month and copy annual content only at creation",()=>{
 assert.equal(run("(()=>{const s=defaultState(),x=s.researchTraining,p=defaultAnnualPlan(2026),row=p.months['04'];row.theme='Theme';row.objective='Goal';if(!addResearchLesson(x,2026,'04',row))return false;const first=researchCurrent(x);first.observation.facts='Keep';row.theme='Changed';if(!addResearchLesson(x,2026,'04',row))return false;return first.title==='Theme'&&first.observation.facts==='Keep'&&researchCurrent(x).title==='Changed'&&researchMonthLessons(x).length===2&&first.id!==researchCurrent(x).id})()"),true);
});
test("research observation definition and blank print sheet exclude private notes",()=>{
 assert.equal(run("(()=>{const x=defaultResearchTraining();addResearchLesson(x,2026,'04');const e=researchCurrent(x);e.observation.facts='SECRET_OBSERVATION';e.discussion.decision='PRIVATE_DISCUSSION';e.held=true;const raw=JSON.stringify(researchPublicDefinition(e)),html=renderResearchObservationSheet(e);return !/SECRET|PRIVATE|held|discussion|observation/.test(raw)&&!/SECRET|PRIVATE/.test(html)&&html.includes('研究授業 参観シート')&&renderResearchDiscussionSheet(e).includes('PRIVATE_DISCUSSION')})()"),true);
});
test("year-end counts use fiscal month boundaries and distinguish registered from held records",()=>{
 assert.equal(run("(()=>{const s=defaultState(),x=s.researchTraining,p=defaultAnnualPlan(2026);p.months['04'].theme='Public';annualSetPlan(s.annualTraining,p);ensureTrainingMeeting(s.meetingTraining,'2026-04',p.months['04']);s.meetingTraining.entries['2026-04'].held=true;addResearchLesson(x,2026,'04');researchCurrent(x).held=true;researchCurrent(x).observation.facts='Recorded';addResearchLesson(x,2026,'03');researchCurrent(x).discussion.issue='Recorded';addResearchLesson(x,2027,'04');const a=researchAnnualSummary(s,2026);return a.months.length===12&&a.totals.planned===1&&a.totals.meetingHeld===1&&a.totals.lessons===2&&a.totals.held===1&&a.totals.observations===1&&a.totals.discussions===1&&a.months[11].lessons===1})()"),true);
});
test("research backup migration preserves notes and selection while rejecting duplicate IDs",()=>{
 assert.equal(run("(()=>{const s=defaultState();delete s.researchTraining;const old=normalizeState(s);if(old.researchTraining.lessons.length!==0)return false;const x=old.researchTraining;addResearchLesson(x,2026,'03');researchCurrent(x).discussion.next='Keep';researchSaveYearNote(x,2026,{findings:'Result',challenges:'Issue',next:'Plan'});old.tab='research-summary';old.player.totalXp=123;const n=normalizeState(old);return n.tab==='research-summary'&&n.player.totalXp===123&&researchCurrent(n.researchTraining).discussion.next==='Keep'&&n.researchTraining.yearNotes[2026].findings==='Result'&&n.researchTraining.selected==='r1'})()"),true);
 assert.throws(()=>run("(()=>{const x=defaultResearchTraining();addResearchLesson(x,2026,'04');x.lessons.push(x.lessons[0]);return normalizeResearchTraining(x)})()"));
});
test("research records and annual notes respect capacity without overwriting existing entries",()=>{
 assert.equal(run("(()=>{const x=defaultResearchTraining();for(let i=0;i<144;i++)if(!addResearchLesson(x,2026,'04'))return false;for(let y=2020;y<2032;y++)if(!researchSaveYearNote(x,y,{findings:'Keep'}))return false;const before=JSON.stringify(x);return !addResearchLesson(x,2026,'04')&&!researchSaveYearNote(x,2032,{findings:'Extra'})&&JSON.stringify(x)===before})()"),true);
});
test("year-end print markup does not copy any private text from observations or discussion",()=>{
 assert.equal(run("(()=>{const s=defaultState();addResearchLesson(s.researchTraining,2026,'04');researchCurrent(s.researchTraining).observation.facts='SECRET';researchCurrent(s.researchTraining).discussion.decision='PRIVATE';researchSaveYearNote(s.researchTraining,2026,{findings:'YEAR_NOTE'});const html=renderResearchSummaryPrint(researchAnnualSummary(s,2026));return !/SECRET|PRIVATE|YEAR_NOTE/.test(html)&&html.includes('research-year-print-notes')})()"),true);
});

test("workspace defaults to individual mode and migration preserves all existing data",()=>{
 assert.equal(run("(()=>{const s=defaultState();delete s.workspace;s.player.totalXp=123;s.profile.role='coordinator';s.history['2026-12-01']={missions:[],xp:5};const n=normalizeState(s);return n.workspace.mode==='personal'&&n.workspace.year===null&&n.player.totalXp===123&&n.profile.role==='coordinator'&&n.history['2026-12-01'].xp===5&&normalizeWorkspace({mode:'invalid',year:2200,month:'13'}).mode==='personal'})()"),true);
});
test("switching workspaces changes only navigation preference, not roles or records",()=>{
 assert.equal(run("(()=>{const s=defaultState();s.player.totalXp=100;s.profile.role='specialist';const before=JSON.stringify({player:s.player,profile:s.profile,annual:s.annualTraining,research:s.researchTraining,program:s.program30});if(!setWorkspaceMode(s,'research')||s.workspace.mode!=='research'||s.tab!=='home'||!setWorkspaceMode(s,'personal')||setWorkspaceMode(s,'invalid'))return false;return before===JSON.stringify({player:s.player,profile:s.profile,annual:s.annualTraining,research:s.researchTraining,program:s.program30})})()"),true);
});
test("research workspace context defaults to the real fiscal month and preserves explicit year-month",()=>{
 assert.equal(run("(()=>{const s=defaultState();let c=workspaceHomeContext(s,'2027-01-09');if(c.year!==2026||c.month!=='01')return false;s.workspace={mode:'research',year:2028,month:'06'};const n=normalizeState(s);c=workspaceHomeContext(n,'2027-01-09');return c.year===2028&&c.month==='06'&&n.workspace.mode==='research'})()"),true);
});
test("contextual research navigation follows the current annual, meeting and research page",()=>{
 assert.equal(run("(()=>{const s=defaultState();s.workspace={mode:'research',year:2026,month:'09'};s.tab='annual-training';s.annualTraining.selectedYear=2027;let c=workspacePageContext(s,'2026-12-09','05');if(c.year!==2027||c.month!=='05')return false;s.tab='training-meeting';ensureTrainingMeeting(s.meetingTraining,'2028-02',defaultAnnualMonth());c=workspacePageContext(s);if(c.year!==2027||c.month!=='02')return false;s.tab='research-summary';researchSelectMonth(s.researchTraining,2025,'03');c=workspacePageContext(s);return c.year===2025&&c.month==='03'})()"),true);
});
test("research dashboard shows real local summaries and no extra records are created by rendering",()=>{
 assert.equal(run("(()=>{state=defaultState();state.workspace={mode:'research',year:2026,month:'04'};const p=defaultAnnualPlan(2026);p.months['04'].theme='Study';annualSetPlan(state.annualTraining,p);ensureTrainingMeeting(state.meetingTraining,'2026-04',p.months['04']);state.meetingTraining.entries['2026-04'].held=true;addResearchLesson(state.researchTraining,2026,'04');researchCurrent(state.researchTraining).held=true;const before=JSON.stringify(state),d=researchWorkspaceData(state),html=renderResearchHome();return d.summary.totals.meetingHeld===1&&d.summary.totals.held===1&&d.lessons.length===1&&html.includes('Study')&&(html.match(/data-workspace-target=/g)||[]).length===5&&html.includes('年間研修計画を確認・編集する')&&JSON.stringify(state)===before})()"),true);
});

test("storage compares the saved snapshot before writing or deleting and blocks stale tabs",()=>{
 assert.equal(run("(()=>{localStorage.removeItem(KEY);store.get(KEY);if(!store.set(KEY,'first'))return false;localStorage.setItem(KEY,'newer');const ok=!store.set(KEY,'stale')&&!store.del(KEY)&&storageConflict&&localStorage.getItem(KEY)==='newer';localStorage.removeItem(KEY);store.get(KEY);return ok})()"),true);
});
test("storage does not overwrite existing data if the initial read was unavailable",()=>{
 assert.equal(run("(()=>{localStorage.setItem(KEY,'keep');storageBaselineKnown=false;storageConflict=false;const ok=!store.set(KEY,'replace')&&localStorage.getItem(KEY)==='keep';localStorage.removeItem(KEY);store.get(KEY);return ok})()"),true);
});
test("normal backup restore resets transient filters while retaining the saved fiscal month",()=>{
 assert.equal(run("(()=>{state=defaultState();state.workspace={mode:'research',year:2028,month:'11'};state.annualTraining.selectedYear=2028;recordQuery='old';portfolioIncludeNotes=true;annualSelectedMonth='04';restoreViewContext();return annualSelectedMonth==='11'&&recordQuery===''&&!portfolioIncludeNotes&&state.workspace.mode==='research'})()"),true);
});
test("all explicit print paths use allowed classes while ordinary printing hides app contents",()=>{
 assert.ok(html.includes('#print-safety-note'));
 assert.ok(html.includes('body:not(:is(.printing-portfolio,.printing-program-report,.printing-program-card,.printing-annual-plan,.printing-meeting-agenda,.printing-meeting-worksheet,.printing-research-observation,.printing-research-discussion,.printing-research-summary)) #app{display:none!important}'));
});

test("first-run mode selection uses one shared save and never requires profile setup",()=>{
 assert.ok(html.includes('data-act="start-research"'));
 assert.ok(html.includes('startWorkspace("research")')&&html.includes('startWorkspace("personal")'));
 assert.equal(run("(()=>{const s=defaultState();s.setup=true;const before=JSON.stringify(s.profile);return setWorkspaceMode(s,'research')&&s.tab==='home'&&s.workspace.mode==='research'&&JSON.stringify(s.profile)===before})()"),true);
});
test("modal paths use one shared keyboard and background-inert implementation",()=>{
 assert.ok(html.includes('function activateModal(')&&html.includes('function modalFocusable(')&&html.includes('node.inert=on'));
 assert.ok(html.includes('sheet.setAttribute("aria-modal","true")'));
 assert.ok(html.includes('activateModal(focusFilter?')&&html.includes('const close=document.getElementById("pclose");close.onclick=closeModal;activateModal()'));
});

test("modal tab traversal handles collapsed details and native summary elements",()=>{
 assert.ok(html.includes('ancestor.tagName==="DETAILS"&&!ancestor.open')&&html.includes('el.tagName==="SUMMARY"')&&html.includes('items[nextIndex].focus()'));
});
