import{parseClock}from'./engine.mjs';
export const TIME_LABELS={chip:'晶片時間',gun:'大會時間',legacy:'原登錄時間',splits:'分段加總',none:'時間待補'};
const fields=team=>team?{gun:'teamGunTime',chip:'teamChipTime',legacy:'teamTotal'}:{gun:'gunTime',chip:'chipTime',legacy:'total'};
const seconds=value=>String(value??'').trim()===''?null:parseClock(value,true);
export function resolveTiming(race,team=false,fallback=null){
  const keys=fields(team),gun=seconds(race[keys.gun]),chip=seconds(race[keys.chip]),legacy=seconds(race[keys.legacy]);
  const source=chip!==null?'chip':gun!==null?'gun':legacy!==null?'legacy':fallback!==null?'splits':'none';
  return{gun,chip,legacy,seconds:chip??gun??legacy??fallback,source,label:TIME_LABELS[source],derived:source==='splits',chipLonger:chip!==null&&gun!==null&&chip>gun};
}
export function validateOfficialTimes(race,team=false){const keys=fields(team);for(const key of ['gun','chip']){const value=race[keys[key]];if(String(value??'').trim()==='')continue;try{if(!(parseClock(value)>0))throw Error('時間需大於 0');}catch(e){throw Error(`${team?'隊伍':'個人'}${TIME_LABELS[key]}：${e.message}`);}}}
export function classifyLegacyTime(race,team=false,target='chip'){
  if(!['chip','gun'].includes(target))throw Error('請選擇大會或晶片時間。');const keys=fields(team);
  if(String(race[keys[target]]??'').trim())throw Error('該時間已填寫，請先確認或清空，避免覆蓋。');
  const original=race[keys.legacy];if(String(original??'').trim()==='')throw Error('沒有可分類的原登錄時間。');parseClock(original,true);
  return{...race,[keys[target]]:original,[keys.legacy]:''};
}
