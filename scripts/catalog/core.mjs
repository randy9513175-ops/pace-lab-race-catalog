// Public calendar facts only. No authentication, race results or user database access.
export const SOURCE={name:"Marathon's World 公開賽事列表",url:'https://www.marathonsworld.com/artapp/racelist.php?p=1'};
export const ENDPOINT='https://www.marathonsworld.com/artapp/racePage.php';
const clean=html=>html.replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&#(?:0*39|x0*27);/gi,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/&#x([a-f\d]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16))).replace(/\s+/g,' ').trim();
function classify(name){
 if(/二鐵|兩鐵|兩項|跑騎跑|游跑|duathlon|swimrun/i.test(name))return'multi';
 if(/三鐵|三項|小鐵人|鐵人挑戰|鐵人賽|普悠瑪鐵人|IRONMAN|CHALLENGE\s*TAIWAN/i.test(name))return'tri';
 if(/泳渡|游泳|長泳|海泳|swimming/i.test(name))return'swim';
 if(/自行車|單車|自由車|輪霸|鐵馬|cycling|登山車|公路車|追風挑戰/i.test(name))return'bike';
 return'run';
}
export function parseGroups(text){return text.split(/[|｜]/).map(x=>x.trim()).filter(Boolean).map((label,i)=>{
 let km=null;
 if(/^(全馬|全程馬拉松)$/.test(label))km=42.195;
 else if(/^(半馬|半程馬拉松)$/.test(label))km=21.0975;
 else{const m=label.match(/^(\d+(?:\.\d+)?)\s*(km|公里|k|m|公尺)$/i)||label.match(/[（(]\s*(\d+(?:\.\d+)?)\s*(km|公里|k|m|公尺)\s*[）)]/i);if(m)km=Number(m[1])*(/^(m|公尺)$/i.test(m[2])?.001:1);}
 return{id:String(i),label,distanceKm:km};
});}
export function parseCalendar(html,year){
 if(!/id=['"]RaceList['"]/.test(html)||!/<table\b/i.test(html))throw Error(`${year}: 公開清單格式改變，保留原清單。`);
 const events=[];
 for(const match of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)){
  const cells=[...match[0].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m=>m[1]);if(cells.length!==8)continue;
  const rid=cells[2].match(/racedetail\.php\?rid=(\d+)/),md=clean(cells[1]).match(/^(\d{2})\/(\d{2})/);if(!rid||!md)continue;
  const name=clean(cells[2]).replace(/^\*\s*/,''),date=`${year}-${md[1]}-${md[2]}`,titleYear=name.match(/^(20\d{2})/);
  if(!name||titleYear&&Number(titleYear[1])!==year)continue;
  const stamp=new Date(`${date}T00:00:00Z`);if(!Number.isFinite(stamp.valueOf())||stamp.toISOString().slice(0,10)!==date)continue;
  events.push({id:`mw-${rid[1]}`,name,date,location:clean(cells[3]),kind:classify(name),kindInferred:true,groups:parseGroups(clean(cells[4])),country:'TW',sourceUrl:`https://www.marathonsworld.com/artapp/racedetail.php?rid=${rid[1]}`});
 }
 // An empty future calendar is allowed only when the upstream page actually says it is empty.
 const emptyCalendar=!/racedetail\.php\?rid=\d+/.test(html)&&/RaceList-Type/.test(html)&&/<select[^>]+name=['"]country['"]/.test(html);
 if(!events.length&&!emptyCalendar&&!/no\s+(?:race|event|data)|查無|沒有(?:賽事|資料)|暫無/i.test(clean(html)))throw Error(`${year}: 沒有可辨識的賽事，保留原清單。`);
 return events;
}
export function validateCatalog(data){
 if(!data||data.country!=='TW'||!Array.isArray(data.events)||!data.events.length||!Array.isArray(data.coverageYears)||!data.coverageYears.length||!Number.isFinite(Date.parse(data.fetchedAt)))throw Error('賽事清單格式不正確。');
 const ids=new Set(),years=new Set();
 for(const e of data.events){
  if(!/^mw-\d+$/.test(e.id)||ids.has(e.id)||typeof e.name!=='string'||!e.name.trim()||typeof e.location!=='string'||!['run','bike','swim','tri','multi'].includes(e.kind)||e.country!=='TW'||!/^https:\/\/www.marathonsworld.com\/artapp\/racedetail.php\?rid=\d+$/.test(e.sourceUrl)||!Array.isArray(e.groups))throw Error('賽事欄位或編號不正確。');
  const d=new Date(e.date+'T00:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||!Number.isFinite(d.valueOf())||d.toISOString().slice(0,10)!==e.date)throw Error('賽事日期不正確。');
  for(const g of e.groups)if(typeof g.id!=='string'||typeof g.label!=='string'||!(g.distanceKm===null||Number.isFinite(g.distanceKm)&&g.distanceKm>0))throw Error('賽事組別不正確。');
  ids.add(e.id);years.add(Number(e.date.slice(0,4)));
 }
 const expected=[...years].sort((a,b)=>a-b);if(JSON.stringify(expected)!==JSON.stringify(data.coverageYears))throw Error('收錄年份與賽事資料不一致。');
 return data;
}
export function updateYears(now=new Date(),fullHistory=false){
 const taipei=new Date(now.getTime()+8*3600000),year=taipei.getUTCFullYear();
 return fullHistory||taipei.getUTCDate()<=7?Array.from({length:year-2018+2},(_,i)=>2018+i):[year-1,year,year+1].filter(y=>y>=2018);
}
const eventKey=e=>e.date+'|'+e.name.normalize('NFKC').replaceAll('台','臺').replace(/\s/g,'');
export function mergeCatalog(previous,batches,now=new Date()){
 validateCatalog(previous);const oldById=new Map(previous.events.map(e=>[e.id,e])),byId=new Map(oldById);
 for(const {year,events}of batches){
  const old=previous.events.filter(e=>e.date.startsWith(String(year)));
  if(old.length&&events.length<old.length*.5)throw Error(`${year}: 來源資料異常減少，保留原清單。`);
  if(!events.length&&year<=Number(new Date(now.getTime()+8*3600000).getUTCFullYear()))throw Error(`${year}: 當年或歷年清單不可為空。`);
  for(const e of events)byId.set(e.id,e);
 }
 // Prefer retained source IDs when duplicate facts appear under a new ID.
 const unique=new Map();for(const e of byId.values())if(!unique.has(eventKey(e)))unique.set(eventKey(e),e);
 const events=[...unique.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.name.localeCompare(b.name,'zh-TW'));
 const next={version:2,fetchedAt:now.toISOString(),coverageYears:[...new Set(events.map(e=>Number(e.date.slice(0,4))))].sort((a,b)=>a-b),country:'TW',source:SOURCE,events};
 const added=events.filter(e=>!oldById.has(e.id)).length,updated=events.filter(e=>oldById.has(e.id)&&JSON.stringify(oldById.get(e.id))!==JSON.stringify(e)).length;
 validateCatalog(next);return{catalog:next,report:{checkedAt:now.toISOString(),years:batches.map(b=>b.year),added,updated,total:events.length}};
}
