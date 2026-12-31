import {SCENARIOS} from "./public/mission-core.js";
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'..'),assets={};
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.mjs':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.txt':'text/plain; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.mp4':'video/mp4','.webm':'video/webm','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.wav':'audio/wav'};
const binary=new Set(['.mp4','.webm','.jpg','.jpeg','.png','.webp','.woff2','.wav']);
function scan(dir){for(const i of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,i.name),ext=path.extname(p);if(i.isDirectory())scan(p);else if(types[ext])assets['/'+path.relative(path.join(here,'public'),p).replaceAll('\\','/')]=[types[ext],fs.readFileSync(p,binary.has(ext)?'base64':'utf8'),binary.has(ext)]}}
scan(path.join(here,'public'));
// Retired standalone Atlas code is retained in source history, never exposed as a second application.
for(const obsolete of ['/assets/app.js','/assets/app.css'])delete assets[obsolete];
// Embed the core application CSS in the same release document; a stale or
// unavailable stylesheet can no longer leave the Citizen UI unstyled.
const release=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version;
for(const [name,asset] of Object.entries(assets)){
 if(!name.endsWith('.html'))continue;
 asset[1]=asset[1].replace(/<link rel="stylesheet" href="(\/assets\/(?:nexus|v5|citizen52|phase60|workspace72)\.css)">/g,(_,url)=>'<style data-release="'+release+'" data-asset="'+url+'">'+assets[url][1].replace(/<\/style/gi,'<\\/style')+'</style>');
 asset[1]=asset[1].replace(/(src|href)="(\/assets\/[^"?]+\.(?:css|js))"/g,(_,attr,url)=>attr+'="'+url+'?v='+release+'"');
}
fs.mkdirSync(path.join(root,'dist/server'),{recursive:true});fs.writeFileSync(path.join(root,'dist/server/index.js'),'const TG_ASSETS='+JSON.stringify(assets)+';\nconst TG_ROUTE_FIXTURES='+JSON.stringify(SCENARIOS)+';\n'+fs.readFileSync(path.join(here,'agentic-route-server.mjs'),'utf8')+';\n'+fs.readFileSync(path.join(here,'public/assets/acei.js'),'utf8')+';\n'+fs.readFileSync(path.join(here,'public/assets/assistant5.js'),'utf8')+';\n'+fs.readFileSync(path.join(here,'operations.mjs'),'utf8')+';\n'+fs.readFileSync(path.join(here,'environment.mjs'),'utf8')+';\n'+fs.readFileSync(path.join(here,'public-ai.mjs'),'utf8')+';\n'+fs.readFileSync(path.join(here,'worker.mjs'),'utf8'));console.log('Built worker',Object.keys(assets).length,'assets');
