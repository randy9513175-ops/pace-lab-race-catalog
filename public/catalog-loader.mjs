function valid(data){
 if(!data||data.country!=='TW'||!Array.isArray(data.events)||!data.events.length||!Array.isArray(data.coverageYears)||!data.coverageYears.length||!Number.isFinite(Date.parse(data.fetchedAt))||data.source?.url!=='https://www.marathonsworld.com/artapp/racelist.php?p=1'||typeof data.source?.name!=='string')throw Error('清單格式不正確');
 for(const e of data.events)if(typeof e.id!=='string'||typeof e.name!=='string'||typeof e.date!=='string'||typeof e.location!=='string'||!['run','bike','swim','tri','multi'].includes(e.kind)||!Array.isArray(e.groups)||!/^https:\/\/www.marathonsworld.com\/artapp\/racedetail.php\?rid=\d+$/.test(e.sourceUrl))throw Error('清單格式不正確');
 return data;
}
export async function loadCatalog({url='',fetcher=fetch}={}){
 async function read(address){const response=await fetcher(address,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error('無法讀取賽事清單');return valid(await response.json());}
 if(url){
  // Anonymous public data only; no login token or entered race information is sent.
  if(!/^https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/race-catalog-data\/event-catalog\.json$/.test(url))throw Error('公開清單網址設定不正確');
  let data;
  try{data=await read(url);}catch{return{data:await read('./event-catalog.json'),fallback:true};}
  try{
   const response=await fetcher(url.replace('event-catalog.json','catalog-status.json'),{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)});
   if(!response.ok)throw Error('無法讀取更新狀態');const status=await response.json();
   if(!['ok','error'].includes(status.state)||!Number.isFinite(Date.parse(status.lastAttemptAt))||!Number.isFinite(Date.parse(status.lastSuccessAt)))throw Error('更新狀態格式不正確');
   return{data,status,fallback:false};
  }catch{return{data,fallback:false,statusUnavailable:true};}
 }
 return{data:await read('./event-catalog.json'),fallback:false};
}
