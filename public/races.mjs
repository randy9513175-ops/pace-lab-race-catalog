import {parseClock,clock} from './engine.mjs';
import {blankRankings,validateRankings} from './rankings.mjs';
import {resolveTiming,validateOfficialTimes} from './timing.mjs';

export const SPORTS={run:{name:'跑步',unit:'km',color:'#b9f567'},bike:{name:'騎車',unit:'km',color:'#ffb26b'},swim:{name:'游泳',unit:'m',color:'#74d6ff'},transition:{name:'轉換區',unit:'',color:'#98a7b8'},other:{name:'其他',unit:'km',color:'#c4a8ff'}};
export const KINDS={run:'跑步',bike:'騎車',swim:'游泳',tri:'三鐵',multi:'複合賽'};
export const STATUSES={finished:'完賽',dnf:'未完賽 DNF',dns:'未出賽 DNS'};
const leg=(sport,distance,label=SPORTS[sport].name)=>({sport,distance,label,unit:SPORTS[sport].unit,time:'',owned:false});
const tri=(s,b,r)=>[leg('swim',s),leg('transition',null,'T1'),leg('bike',b),leg('transition',null,'T2'),leg('run',r)];
export const PRESETS={
  run:[['5k','5K',[leg('run',5)]],['10k','10K',[leg('run',10)]],['half','半程馬拉松',[leg('run',21.0975)]],['full','全程馬拉松',[leg('run',42.195)]],['trail','越野／超馬',[leg('run',50)]],['custom','自訂距離',[leg('run','')]]],
  bike:[['road','公路賽',[leg('bike',100)]],['hill','登山賽',[leg('bike',30)]],['tt','個人計時賽',[leg('bike',20)]],['custom','自訂距離',[leg('bike','')]]],
  swim:[['pool','泳池 1,500 公尺',[leg('swim',1500)]],['open','開放水域 3,000 公尺',[leg('swim',3000)]],['custom','自訂距離',[leg('swim','')]]],
  tri:[['sprint','短距離',tri(750,20,5)],['olympic','標準距離',tri(1500,40,10)],['113','113',tri(1900,90,21.1)],['226','226',tri(3800,180,42.2)],['custom','自訂三鐵',tri('','','')]],
  multi:[['duathlon','跑騎跑',[leg('run',5,'第一段跑步'),leg('transition',null,'T1'),leg('bike',20),leg('transition',null,'T2'),leg('run',2.5,'第二段跑步')]],['swimrun','游跑',[leg('swim',1000),leg('run',5)]],['custom','自訂複合賽',[leg('run','')]]]
};
export const clone=value=>structuredClone(value);
export function blankRace(kind='run',presetId){const preset=PRESETS[kind].find(p=>p[0]===presetId)||PRESETS[kind][0];return{kind,preset:preset[0],formatName:preset[1],participation:'solo',name:'',date:'',location:'',status:'finished',total:'',gunTime:'',chipTime:'',teamGunTime:'',teamChipTime:'',teamName:'',teamStatus:'finished',teamTotal:'',rankings:blankRankings(),teamRankings:blankRankings(),notes:'',elevation:'',segments:clone(preset[2])};}
export function optionalTime(value){if(String(value??'').trim()==='')return null;return parseClock(value,true);}
export function segmentTotal(segments){if(!segments.length)return null;const values=segments.map(s=>optionalTime(s.time));return values.some(v=>v===null)?null:values.reduce((a,b)=>a+b,0);}
export function results(race){
  const relay=race.participation==='relay';
  const mine=relay?race.segments.filter(s=>s.owned):race.segments;
  const splitTotal=segmentTotal(mine);
  const personalTiming=resolveTiming(race,false,splitTotal);
  const teamTiming=resolveTiming(relay?race:{},true);
  const personal=personalTiming.seconds,team=teamTiming.seconds;
  const allSplits=segmentTotal(race.segments);
  return {personal,team,personalTiming,teamTiming,personalLabel:personalTiming.label,teamLabel:teamTiming.label,splitTotal,allSplits,derived:personalTiming.derived,mismatch:!personalTiming.derived&&personal!==null&&splitTotal!==null&&Math.abs(personal-splitTotal)>=1,teamMismatch:relay&&team!==null&&allSplits!==null&&Math.abs(team-allSplits)>=1};
}
export function validateRace(race){
  validateOfficialTimes(race);if(race.participation==='relay')validateOfficialTimes(race,true);
  validateRankings(race.rankings,'個人排名');if(race.participation==='relay')validateRankings(race.teamRankings,'隊伍排名');
  if(!Object.hasOwn(KINDS,race.kind)||!['solo','relay'].includes(race.participation)||!Object.hasOwn(STATUSES,race.status)||!Object.hasOwn(STATUSES,race.teamStatus))throw Error('請選擇有效的賽事類型與狀態。');
  if(!race.name.trim())throw Error('請填寫賽事名稱。');
  if(race.name.length>150||race.notes.length>5000||race.location.length>150||race.teamName.length>150)throw Error('文字過長，請縮短後再儲存。');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(race.date)||new Date(`${race.date}T00:00:00Z`).toISOString().slice(0,10)!==race.date)throw Error('請填寫有效的比賽日期。');
  if(race.segments.length<1||race.segments.length>30)throw Error('請保留 1 至 30 個比賽分段。');
  for(const s of race.segments){
    if(!Object.hasOwn(SPORTS,s.sport)||!s.label.trim()||s.label.length>60)throw Error('請填寫有效的分段項目與名稱。');
    if(s.sport!=='transition'&&(!Number.isFinite(Number(s.distance))||Number(s.distance)<=0||Number(s.distance)>100000))throw Error('每個運動分段都需要大於 0 的距離。');
    if(s.sport!=='transition'&&!['km','m'].includes(s.unit))throw Error('請選擇有效的距離單位。');
    optionalTime(s.time);
  }
  if(race.participation==='relay'&&!race.segments.some(s=>s.owned&&s.sport!=='transition'))throw Error('請至少勾選一個你負責的運動分段。');
  if(race.elevation!==''&&(!Number.isFinite(Number(race.elevation))||Number(race.elevation)<0))throw Error('爬升請輸入 0 或正數。');
  const result=results(race);
  if(race.status==='finished'&&!(result.personal>0))throw Error(race.participation==='relay'?'請填寫個人大會／晶片時間，或補齊你負責分段的時間。':'請填寫大會／晶片時間，或補齊所有分段時間。');
  if(race.participation==='relay'&&race.teamTotal.trim()&&!(result.team>0))throw Error('隊伍成績需大於 0；尚未取得可留空。');
  return result;
}
export function paceFor(segment,time){
  const sec=optionalTime(time);if(!sec||!Number(segment.distance)||segment.sport==='transition')return '';
  const km=Number(segment.distance)/(segment.unit==='m'?1000:1);
  if(segment.sport==='bike')return `${(km*3600/sec).toFixed(1)} km/h`;
  if(segment.sport==='swim')return `${clock(sec/(km*10),false)} /100m`;
  return `${clock(sec/km,false)} /km`;
}
export function distanceSummary(race,mine=false){return race.segments.filter(s=>s.sport!=='transition'&&(!mine||s.owned)).map(s=>`${Number(s.distance).toLocaleString('zh-TW',{maximumFractionDigits:4})} ${s.unit}`).join(' · ');}
export function copyRace(race){const copied=clone(race);delete copied.id;delete copied.ownerId;delete copied.createdAt;delete copied.updatedAt;return{...copied,date:'',status:'finished',total:'',gunTime:'',chipTime:'',teamGunTime:'',teamChipTime:'',teamTotal:'',teamStatus:'finished',rankings:blankRankings(),teamRankings:blankRankings(),notes:'',segments:copied.segments.map(s=>({...s,time:''}))};}

// Legacy local review adapter, retained for regression tests and untouched preview backups.
// These deliberately visible test identities are not authentication or a security boundary.
export class LocalRaceStore{
  constructor(storage){this.storage=storage;this.owner=null;}
  setOwner(owner){if(owner!==null&&!['demo-a','demo-b'].includes(owner))throw Error('無效的測試身分。');this.owner=owner;}
  requireOwner(){if(!this.owner)throw Error('請先選擇測試身分。');return this.owner;}
  read(key){const owner=this.requireOwner();const raw=this.storage.getItem(`pace-lab-preview-v03:${owner}:${key}`);if(!raw)return[];const parsed=JSON.parse(raw);if(!Array.isArray(parsed))throw Error('本機資料格式異常，請先保留資料再聯絡協助。');return parsed;}
  write(key,value){const owner=this.requireOwner();this.storage.setItem(`pace-lab-preview-v03:${owner}:${key}`,JSON.stringify(value));}
  list(){const owner=this.requireOwner();return this.read('races').filter(r=>r.ownerId===owner).sort((a,b)=>b.date.localeCompare(a.date)||b.updatedAt.localeCompare(a.updatedAt));}
  get(id){const race=this.list().find(r=>r.id===id);if(!race)throw Error('找不到目前身分的賽事紀錄。');return clone(race);}
  save(race){const owner=this.requireOwner();validateRace(race);const rows=this.list();const old=race.id?this.get(race.id):null;if(race.ownerId&&race.ownerId!==owner)throw Error('無法存取其他身分的紀錄。');const now=new Date().toISOString();const item={...clone(race),id:old?.id||crypto.randomUUID(),ownerId:owner,createdAt:old?.createdAt||now,updatedAt:now};this.write('races',[item,...rows.filter(r=>r.id!==item.id)]);return item;}
  remove(id){this.get(id);this.write('races',this.list().filter(r=>r.id!==id));}
  templates(){return this.read('templates');}
  saveTemplate(name,race){const label=name.trim();if(!label||label.length>60)throw Error('賽制名稱請填寫 1 至 60 個字。');const segments=clone(race.segments).map(s=>({...s,time:''}));if(!segments.length||segments.some(s=>!s.label.trim()||s.sport!=='transition'&&!(Number(s.distance)>0)))throw Error('請先填好各運動分段的名稱與距離。');const item={id:crypto.randomUUID(),name:label,kind:race.kind,participation:race.participation,segments};this.write('templates',[...this.templates(),item]);return item;}
}
