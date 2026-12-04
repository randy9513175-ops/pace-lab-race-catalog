export function catalogNotice({data,status,remote=false,fallback=false,statusUnavailable=false,now=Date.now()}){
 const date=value=>new Date(value).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false});
 const last=date(data.fetchedAt);
 if(fallback)return`暫時無法取得最新賽事清單，目前使用備份資料（${last}）。仍可搜尋或手動輸入，稍後請重新檢查。`;
 if(remote&&status?.state==='error')return`賽事清單更新失敗，目前沿用上次成功資料（${date(status.lastSuccessAt)}）。最近嘗試：${date(status.lastAttemptAt)}。系統會在下次排程重試，仍可搜尋或手動輸入。`;
 if(remote&&now-Date.parse(data.fetchedAt)>14*24*3600000)return`賽事清單已超過兩週未成功更新（上次成功：${last}），資料可能較舊。仍可搜尋或手動輸入，日期與距離請再確認。`;
 if(remote&&statusUnavailable)return`暫時無法確認自動更新狀態；目前清單更新時間為 ${last}。仍可搜尋或手動輸入，稍後請重新檢查。`;
 return'';
}
