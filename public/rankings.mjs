export const RANK_TYPES={overall:'總名次',gender:'性別名次',group:'分組名次'};
export function blankRankings(){return{overall:{rank:'',total:''},gender:{rank:'',total:''},group:{rank:'',total:''},genderName:'',groupName:''};}
export function normalizeRankings(value){const result=blankRankings();for(const key of Object.keys(RANK_TYPES))for(const part of ['rank','total'])result[key][part]=String(value?.[key]?.[part]??'');for(const key of ['genderName','groupName'])result[key]=String(value?.[key]??'');return result;}
export function validateRankings(value,label='排名'){
  if(value==null)return;
  if(typeof value!=='object'||Array.isArray(value))throw Error(`${label}資料格式不正確。`);
  for(const[key,name]of Object.entries(RANK_TYPES)){
    const pair=value[key];if(pair==null)continue;
    if(typeof pair!=='object'||Array.isArray(pair))throw Error(`${label}的${name}格式不正確。`);
    for(const part of ['rank','total']){const text=String(pair[part]??'').trim();if(text&&!/^[0-9]{1,7}$/.test(text)||text&&Number(text)<1)throw Error(`${label}的${name}${part==='rank'?'名次':'總人數'}請填 1–9,999,999 的整數，或留空。`);}
    const rank=String(pair.rank??'').trim(),total=String(pair.total??'').trim();if(rank&&total&&Number(rank)>Number(total))throw Error(`${label}的${name}不能大於總人數。`);
  }
  for(const key of ['genderName','groupName'])if(String(value[key]??'').length>60)throw Error(`${label}的組別名稱請填寫 60 字以內。`);
}
export function hasRankings(value){const r=normalizeRankings(value);return Object.keys(RANK_TYPES).some(k=>r[k].rank||r[k].total)||Boolean(r.genderName||r.groupName);}
export function rankingText(pair){const rank=String(pair?.rank??'').trim(),total=String(pair?.total??'').trim();return rank||total?`${rank||'—'} / ${total||'—'}`:'尚未填寫';}
