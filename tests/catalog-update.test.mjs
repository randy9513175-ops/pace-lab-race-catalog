import{test}from'node:test';
import assert from'node:assert/strict';
import fs from'node:fs/promises';
import path from'node:path';
import os from'node:os';
import{fileURLToPath}from'node:url';
import{execFileSync}from'node:child_process';
import{parseCalendar,parseGroups,mergeCatalog,updateYears,validateCatalog,SOURCE}from'../scripts/catalog/core.mjs';
import{updateCatalog}from'../scripts/catalog/update.mjs';
import{publishCatalog}from'../scripts/catalog/publish.mjs';
import{loadCatalog}from'../public/catalog-loader.mjs';
import{catalogNotice}from'../public/catalog-status.mjs';
import{applyEvent}from'../public/catalog.mjs';
import{blankRace}from'../public/races.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),now=new Date('2026-12-14T01:00:00Z');
const event=(id,date='2026-03-01',name='公開賽事')=>({id:`mw-${id}`,name,date,location:'台灣',kind:'run',kindInferred:true,groups:parseGroups('全馬|半馬|10K'),country:'TW',sourceUrl:`https://www.marathonsworld.com/artapp/racedetail.php?rid=${id}`});
const catalog=events=>({version:1,fetchedAt:'2026-12-01T00:00:00Z',country:'TW',coverageYears:[...new Set(events.map(e=>Number(e.date.slice(0,4))))].sort(),source:SOURCE,events});
const html=(rows=[])=>`<div id='RaceList'><table>${rows.map(e=>`<tr><td>日</td><td>${e.date.slice(5).replace('-','/')}</td><td><a href='racedetail.php?rid=${e.id.slice(3)}'>${e.name}</a></td><td>${e.location}</td><td>全馬|半馬|10K</td><td></td><td></td><td></td></tr>`).join('')||'<tr><td>No races</td></tr>'}</table></div>`;

test('calendar parser validates format, dates and known distances',()=>{
 const parsed=parseCalendar(html([event(1)]),2026);assert.equal(parsed.length,1);assert.equal(parsed[0].groups[0].distanceKm,42.195);assert.equal(parseGroups('全馬(42.195K)')[0].distanceKm,42.195);
 assert.throws(()=>parseCalendar('<html>upstream error</html>',2026));assert.throws(()=>parseCalendar('<div id="RaceList"><table></table></div>',2026));assert.equal(parseCalendar(html(),2027).length,0);
 assert.throws(()=>parseCalendar(html([event(2,'2026-02-30')]),2026));
});
test('time window rolls forward in Taiwan and checks all historical years monthly',()=>{
 assert.deepEqual(updateYears(now),[2025,2026,2027]);const years=updateYears(new Date('2026-12-31T17:00:00Z'));assert.equal(years[0],2018);assert.equal(years.at(-1),2028);assert.equal(updateYears(now,true)[0],2018);
});
test('merge preserves old and missing races, updates stable IDs, deduplicates facts',()=>{
 const old=event(1,'2018-01-01','歷年賽事'),current=event(2),missing=event(3,'2026-04-01','未再列出的賽事');
 const previous=catalog([old,current,missing]),copy=structuredClone(previous);
 const result=mergeCatalog(previous,[{year:2026,events:[{...current,date:'2026-03-08',location:'新場地'},event(4,'2026-05-01','新賽事'),event(5,'2026-05-01','新賽事')]},{year:2027,events:[]}],now);
 assert.deepEqual(previous,copy);assert.equal(result.catalog.events.length,4);assert.ok(result.catalog.events.some(e=>e.id===old.id));assert.ok(result.catalog.events.some(e=>e.id===missing.id));assert.equal(result.catalog.events.find(e=>e.id===current.id).date,'2026-03-08');assert.equal(result.catalog.events.filter(e=>e.name==='新賽事').length,1);
 assert.throws(()=>mergeCatalog(previous,[{year:2026,events:[]}],now));assert.throws(()=>mergeCatalog(catalog([current,missing,event(8,'2026-09-01','第三場')]),[{year:2026,events:[current]}],now));assert.throws(()=>validateCatalog({...previous,events:[{...current,date:'bad'}]}));
});
test('autofill selects full/half/5K/10K while keeping personal/team results and notes',()=>{
 const draft={...blankRace(),chipTime:'3:30:00',gunTime:'3:35:00',teamChipTime:'5:00:00',notes:'私人筆記',rankings:{overall:{place:'2',total:'100'},gender:{place:'',total:''},group:{place:'',total:''}}},before=structuredClone(draft);
 for(const[label,km,preset]of[['全馬',42.195,'full'],['半馬',21.0975,'half'],['5K',5,'5k'],['10K',10,'10k'],['42K',42,'custom'],['21K',21,'custom'],['全馬',null,'full']]){
  const e={...event(1),groups:[{id:'0',label,distanceKm:km}]},r=applyEvent(draft,e,'0');assert.equal(r.preset,preset);assert.equal(r.segments[0].distance,km??42.195);for(const field of['chipTime','gunTime','teamChipTime','notes','rankings'])assert.deepEqual(r[field],draft[field]);
 }
 assert.deepEqual(draft,before);
});
test('updater atomically replaces valid catalog and leaves file unchanged on failure',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pace-update-test-'));try{
 const input=path.join(dir,'catalog.json'),e=event(1);await fs.writeFile(input,JSON.stringify(catalog([e])));const before=await fs.readFile(input,'utf8');
 await assert.rejects(updateCatalog({input,years:[2026],fetcher:async()=>({ok:false,status:503})}));assert.equal(await fs.readFile(input,'utf8'),before);
 await assert.rejects(updateCatalog({input,years:[2026],fetcher:async()=>({ok:true,text:async()=>'<html>broken</html>'})}));assert.equal(await fs.readFile(input,'utf8'),before);
 const requests=[];await updateCatalog({input,now,years:[2026,2027],fetcher:async(url,opts)=>{requests.push({url,opts});return{ok:true,text:async()=>html(opts.body.get('year')==='2026'?[e,event(2,'2026-05-01','新增')]:[])}}});
 assert.equal(JSON.parse(await fs.readFile(input,'utf8')).events.length,2);assert.ok(requests.every(r=>!r.opts.headers.Authorization&&!r.opts.headers.Cookie));
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('remote loader uses anonymous public URL and falls back to shipped catalog',async()=>{
 const data=catalog([event(1)]),url='https://raw.githubusercontent.com/example/repo/race-catalog-data/event-catalog.json',calls=[];
 const result=await loadCatalog({url,fetcher:async(address,opts)=>{calls.push({address,opts});if(address===url)throw Error('offline');return{ok:true,json:async()=>data};}});
 assert.equal(result.fallback,true);assert.equal(calls.length,2);assert.ok(calls.every(c=>c.opts.credentials==='omit'&&c.opts.referrerPolicy==='no-referrer'));assert.equal(calls[1].address,'./event-catalog.json');
 const status={state:'error',lastAttemptAt:now.toISOString(),lastSuccessAt:data.fetchedAt};const remote=await loadCatalog({url,fetcher:async address=>({ok:true,json:async()=>address.endsWith('catalog-status.json')?status:data})});assert.equal(remote.fallback,false);assert.equal(remote.status.state,'error');
 const unavailable=await loadCatalog({url,fetcher:async()=>({ok:true,json:async()=>data})});assert.equal(unavailable.statusUnavailable,true);
 const malformed=await loadCatalog({url,fetcher:async a=>({ok:true,json:async()=>a===url?{}:data})});assert.equal(malformed.fallback,true);
 await assert.rejects(loadCatalog({url:'https://example.com/private'}));
});
test('failure and stale notices retain last-success time; healthy state has no warning',()=>{
 const data=catalog([event(1)]),status={state:'error',lastAttemptAt:now.toISOString(),lastSuccessAt:data.fetchedAt};
 assert.match(catalogNotice({data,status,remote:true,now:now.valueOf()}),/更新失敗.*上次成功/);assert.match(catalogNotice({data,fallback:true}),/備份資料/);assert.match(catalogNotice({data,remote:true,now:new Date('2026-12-30').valueOf()}),/超過兩週/);assert.match(catalogNotice({data,remote:true,statusUnavailable:true,now:now.valueOf()}),/無法確認/);assert.equal(catalogNotice({data,remote:true,status:{...status,state:'ok'},now:now.valueOf()}),'');
});
test('publish contains only catalog/status, retains history and publishes failure without changing data',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pace-publish-test-'));try{
 const repo=path.join(dir,'repo'),origin=path.join(dir,'origin.git');await fs.mkdir(repo);const run=(args,input,cwd=repo)=>execFileSync('git',args,{cwd,input,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();
 run(['init','--bare',origin],undefined,dir);run(['init']);run(['config','user.name','Test']);run(['config','user.email','test@example.invalid']);run(['remote','add','origin',origin]);await fs.mkdir(path.join(repo,'public'));await fs.writeFile(path.join(repo,'public/event-catalog.json'),JSON.stringify(catalog([event(1,'2018-01-01','歷年')])));await fs.writeFile(path.join(repo,'app.js'),'unpublished application');run(['add','.']);run(['commit','-m','initial']);const head=run(['rev-parse','HEAD']);
 let round=0;const updater=async({input,output})=>{const previous=JSON.parse(await fs.readFile(input,'utf8'));if(round++)assert.ok(previous.events.some(e=>e.id==='mw-2'));const result=mergeCatalog(previous,[{year:2026,events:[event(2),event(3,'2026-08-01','其他')]}],now);await fs.writeFile(output,JSON.stringify(result.catalog));return result.report;};
 await publishCatalog({repo,updater});await publishCatalog({repo,updater});assert.equal(run(['rev-parse','HEAD']),head);assert.deepEqual(run(['ls-tree','--name-only','FETCH_HEAD']).split('\n'),['catalog-status.json','event-catalog.json']);const previous=run(['show','FETCH_HEAD:event-catalog.json']);assert.ok(JSON.parse(previous).events.some(e=>e.date.startsWith('2018')));
 await assert.rejects(publishCatalog({repo,updater:async()=>{throw Error('private diagnostic must not be published');}}),/更新失敗/);run(['fetch','origin','race-catalog-data']);assert.equal(run(['show','FETCH_HEAD:event-catalog.json']),previous);const state=run(['show','FETCH_HEAD:catalog-status.json']);assert.equal(JSON.parse(state).state,'error');assert.ok(!state.includes('private diagnostic'));assert.equal(run(['rev-parse','HEAD']),head);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
