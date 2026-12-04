import fs from'node:fs/promises';
import path from'node:path';
import{fileURLToPath}from'node:url';
import{parseArgs}from'node:util';
import{ENDPOINT,parseCalendar,mergeCatalog,updateYears}from'./core.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
export async function updateCatalog({input=path.join(root,'public/event-catalog.json'),output=input,fixtures,now=new Date(),fullHistory=false,fetcher=fetch,years=updateYears(now,fullHistory),onProgress=()=>{}}={}){
 const previous=JSON.parse(await fs.readFile(input,'utf8')),batches=[];
 for(const year of years){
  onProgress(year);
  let html;
  if(fixtures)html=await fs.readFile(path.join(fixtures,`races-${year}.html`),'utf8');
  else{
   const response=await fetcher(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({action:'getRaceListByCountryYear',year:String(year),country:'1',sort:'0',type:'0'}),signal:AbortSignal.timeout(45000)});
   if(!response.ok)throw Error(`${year}: HTTP ${response.status}，未取代原清單。`);html=await response.text();
  }
  batches.push({year,events:parseCalendar(html,year)});
 }
 const result=mergeCatalog(previous,batches,now);
 await fs.mkdir(path.dirname(output),{recursive:true});const temp=output+'.tmp';
 try{await fs.writeFile(temp,JSON.stringify(result.catalog));await fs.rename(temp,output);}finally{await fs.rm(temp,{force:true});}
 return result.report;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const{values}=parseArgs({options:{input:{type:'string'},output:{type:'string'},fixtures:{type:'string'},now:{type:'string'},'full-history':{type:'boolean'},years:{type:'string'}}});
 const options={...values,fullHistory:values['full-history']};if(values.now)options.now=new Date(values.now);if(values.years){options.years=values.years.split(',').map(Number);if(options.years.some(y=>!Number.isInteger(y)||y<2018||y>2100))throw Error('年份不正確。');}
 options.onProgress=year=>console.log(`Checking public calendar ${year}...`);console.log(JSON.stringify(await updateCatalog(options)));
 }catch(error){console.error(error.message);process.exitCode=1;}
}
