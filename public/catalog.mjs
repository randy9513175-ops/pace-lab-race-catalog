import{blankRace,clone,PRESETS}from'./races.mjs';
export function searchEvents(events,{query='',date='',year='all',mode='name'}={}){
  const normalize=s=>String(s).normalize('NFKC').toLowerCase().replaceAll('臺','台').replace(/[\s\p{P}\p{S}]/gu,'');
  const needle=normalize(query);
  return events.filter(e=>mode==='date'?Boolean(date)&&e.date===date:(year==='all'||e.date.startsWith(String(year)))&&(!needle||normalize(`${e.name} ${e.location}`).includes(needle)));
}
export function applyEvent(draft,event,groupId){
  if(!event||!/^\d{4}-\d{2}-\d{2}$/.test(event.date))throw Error('賽事日期無效，請改用手動填寫。');
  const group=event.groups.find(g=>g.id===groupId);
  if(event.groups.length&&!group)throw Error('請先選擇組別。');
  // Recognize standard running groups without replacing a source's nonstandard distance.
  let preset='custom';
  if(event.kind==='run'&&group){
    const label=group.label.replace(/\s/g,'');
    if(/^(全馬|全程馬拉松)(?:$|[（(])/.test(label))preset='full';
    else if(/^(半馬|半程馬拉松)(?:$|[（(])/.test(label))preset='half';
    else preset=PRESETS.run.find(p=>['5k','10k','half','full'].includes(p[0])&&Number.isFinite(group.distanceKm)&&Math.abs(p[2][0].distance-group.distanceKm)<0.00001)?.[0]||'custom';
  }
  const base=blankRace(event.kind,preset);
  if(['run','bike','swim'].includes(event.kind)){
    const s=base.segments[0];s.distance=group?.distanceKm==null?(preset==='custom'?'':s.distance):Number((group.distanceKm*(event.kind==='swim'?1000:1)).toFixed(6));s.unit=event.kind==='swim'?'m':'km';
  }else if(event.kind==='multi'){
    // The public list supplies only a total, not the order or distance of each discipline.
    base.segments=[{sport:'other',label:'請依賽事新增分段',distance:'',unit:'km',time:'',owned:false}];
  }
  // Preserve official results and notes; reset the old course and segment times only after explicit selection.
  return{...clone(draft),name:event.name,date:event.date,location:event.location,kind:event.kind,preset,formatName:preset==='custom'?(group?.label||'自訂賽制'):base.formatName,segments:base.segments,catalogSource:{id:event.id,url:event.sourceUrl,group:group?.label||'',date:event.date}};
}
