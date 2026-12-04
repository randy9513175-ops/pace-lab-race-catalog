import fs from'node:fs/promises';
import path from'node:path';
import os from'node:os';
import{execFileSync}from'node:child_process';
import{fileURLToPath}from'node:url';
import{updateCatalog}from'./update.mjs';
const branch='race-catalog-data';
// The data branch contains only public catalog facts and update status, never app/user data.
export async function publishCatalog({repo=process.cwd(),updater=updateCatalog}={}){
 const git=(args,input)=>execFileSync('git',args,{cwd:repo,input,encoding:'utf8',maxBuffer:25*1024*1024}).trim();
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'pace-catalog-'));
 try{
  const input=path.join(directory,'previous.json'),output=path.join(directory,'event-catalog.json');
  const exists=git(['ls-remote','--heads','origin',`refs/heads/${branch}`]);let parent;
  if(exists){git(['fetch','--no-tags','origin',`refs/heads/${branch}`]);parent=git(['rev-parse','FETCH_HEAD']);await fs.writeFile(input,git(['show',`${parent}:event-catalog.json`]));}
  else await fs.copyFile(path.join(repo,'public/event-catalog.json'),input);
  let report,failure;
  try{report=await updater({input,output});}catch(error){failure=error;await fs.copyFile(input,output);}
  const data=JSON.parse(await fs.readFile(output,'utf8'));
  const status={version:1,state:failure?'error':'ok',lastAttemptAt:new Date().toISOString(),lastSuccessAt:data.fetchedAt};
  const blob=git(['hash-object','-w','--stdin'],await fs.readFile(output));
  const statusBlob=git(['hash-object','-w','--stdin'],JSON.stringify(status));
  const tree=git(['mktree'],`100644 blob ${blob}\tevent-catalog.json\n100644 blob ${statusBlob}\tcatalog-status.json\n`);
  const commit=git(['-c','user.name=PACE LAB catalog bot','-c','user.email=pace-catalog@users.noreply.github.com','commit-tree',tree,...(parent?['-p',parent]:[]),'-m','Update public race catalog']);
  git(['push','origin',`${commit}:refs/heads/${branch}`]);
  if(failure)throw Error('公開賽事更新失敗；已保留原清單並發布失敗狀態。');
  return report;
 }finally{const target=path.resolve(directory);if(!target.startsWith(path.resolve(os.tmpdir())+path.sep)||!path.basename(target).startsWith('pace-catalog-'))throw Error('Temporary cleanup path is invalid.');await fs.rm(target,{recursive:true,force:true});}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.env.GITHUB_ACTIONS!=='true'){console.error('發布只在 GitHub 排程執行；本機請使用 update.mjs 測試。');process.exitCode=1;}
 else try{console.log(JSON.stringify(await publishCatalog()));}catch(error){console.error(error.message);process.exitCode=1;}
}
