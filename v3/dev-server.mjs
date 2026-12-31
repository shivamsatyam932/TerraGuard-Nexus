import http from 'node:http';
import {spawn} from 'node:child_process';
import worker from '../dist/server/index.js';
import {localDb} from './local-db.mjs';
const DB=localDb(process.env.TG_OPS_DB||'.tg-training.sqlite');
const arg=name=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:null};
const requested=Number(arg('--port')||process.env.PORT||4173),host=arg('--host')||'127.0.0.1';
const mayOpen=process.argv.includes('--open'),nextPort=process.argv.includes('--next-port');
const server=http.createServer(async(req,res)=>{
 try{
  const chunks=[];for await(const c of req)chunks.push(c);
  const body=Buffer.concat(chunks),url='http://'+(req.headers.host||'localhost:'+requested)+req.url;
  const r=await worker.fetch(new Request(url,{method:req.method,headers:req.headers,...(['GET','HEAD'].includes(req.method)?{}:{body})}),{...process.env,DB},{waitUntil(job){Promise.resolve(job).catch(e=>console.error("Background exercise job failed",e?.message))}});
  res.writeHead(r.status,Object.fromEntries(r.headers));if(r.body)for await(const c of r.body)res.write(c);res.end();
 }catch{res.writeHead(500);res.end('Request failed')}
});
let port=requested;
server.on('error',e=>{if(e.code==='EADDRINUSE'&&nextPort&&port<requested+10){port++;server.listen(port,host);return}console.error('TerraGuard could not start:',e.message);process.exitCode=1});
server.on('listening',()=>{
 const url='http://127.0.0.1:'+server.address().port+'/';
 console.log('TerraGuard Nexus 5.9 is ready at '+url);
 if(mayOpen&&process.platform==='win32'){try{const child=spawn('explorer.exe',[url],{detached:true,stdio:'ignore'});child.on('error',()=>console.log('Open the URL above manually.'));child.unref()}catch{console.log('Open the URL above manually.')}}
});
server.listen(port,host);
