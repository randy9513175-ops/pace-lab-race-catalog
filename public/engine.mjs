export function parseClock(value,allowZero=false){
  const text=String(value).trim();
  let parts;
  if(/^\d{1,6}$/.test(text)){
    // Read compact input from the right: seconds, minutes, then hours.
    parts=text.length<=4?[text.slice(0,-2)||'0',text.slice(-2)]:[text.slice(0,-4),text.slice(-4,-2),text.slice(-2)];
  }else{
    parts=text.split(':');
  }
  if(parts.length<2||parts.length>3||parts.some(p=>!/^\d+$/.test(p)))throw Error('請輸入時間，例如 530（5:30）、13000（1:30:00），也可使用冒號。');
  const nums=parts.map(Number);
  if(nums.at(-1)>59||(nums.length===3&&nums[1]>59))throw Error('秒數與時:分:秒的分鐘需介於 00–59。');
  const sec=nums.reduce((a,n)=>a*60+n,0);
  if(!Number.isFinite(sec)||sec<0||(!allowZero&&sec===0))throw Error('時間或配速必須大於 0。');
  return sec;
}
export function formatClockInput(value,full=false,allowZero=false){return clock(parseClock(value,allowZero),full);}
export function positive(value){const n=Number(value);if(!Number.isFinite(n)||n<=0)throw Error('請輸入大於 0 的有效數值。');return n;}
export function clock(sec,full=true){if(!Number.isFinite(sec))return '—';const s=Math.round(sec);return full?`${String(Math.floor(s/3600)).padStart(2,'0')}:${String(Math.floor(s/60)%60).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`:`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;}
export function calculate(sport,mode,distance,time,pace){const unit=sport==='swim'?100:1;let d,t,p;if(mode!=='distance')d=positive(distance);if(mode!=='time')t=parseClock(time);if(mode!=='pace')p=sport==='bike'?3600/positive(pace):parseClock(pace)/unit;if(mode==='time')t=d*p;if(mode==='pace')p=t/d;if(mode==='distance')d=t/p;if(![d,t,p].every(n=>Number.isFinite(n)&&n>0)||t>359999999||d>100000)throw Error('數值超出計算範圍，請調整距離、時間或配速。');return{d,t,p,speed:sport==='swim'?3.6/p:3600/p};}
export function splits(d,t,step,strategy='even',weights=[]){positive(d);positive(t);positive(step);const count=Math.ceil(d/step-1e-10);if(count>500)throw Error('分段超過 500 段，請選擇較長分段距離。');let parts=Array.from({length:count},(_,i)=>({distance:Math.min(step,d-i*step),weight:strategy==='negative'?1.04-.08*(count===1?.5:i/(count-1)):strategy==='custom'?(weights[i]??1):1}));if(parts.some(x=>!Number.isFinite(x.weight)||x.weight<=0))throw Error('自訂權重需大於 0。');const sum=parts.reduce((s,x)=>s+x.distance*x.weight,0);let cum=0,dist=0;return parts.map((x,i)=>{const raw=t*x.distance*x.weight/sum;cum+=raw;dist+=x.distance;const end=i===count-1?Math.round(t):Math.round(cum);const start=Math.round(cum-raw);return{distance:dist,seconds:end-start,cumulative:end,pace:raw/x.distance,weight:x.weight};});}
