import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
export function localDb(filename=':memory:'){
 const db=new DatabaseSync(filename);
 db.exec('PRAGMA foreign_keys=ON;');
 const migrations=fileURLToPath(new URL('../drizzle/',import.meta.url));
 for(const name of fs.readdirSync(migrations).filter(n=>n.endsWith('.sql')).sort())db.exec(fs.readFileSync(migrations+name,'utf8'));
 const prepare=(sql,params=[])=>({bind:(...v)=>prepare(sql,v),first:async()=>db.prepare(sql).get(...params)||null,all:async()=>({results:db.prepare(sql).all(...params)}),run:()=>({meta:{changes:Number(db.prepare(sql).run(...params).changes)}})});
 return {prepare,batch(statements){db.exec('BEGIN IMMEDIATE');try{const r=[];for(const s of statements)r.push(s.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}},close:()=>db.close()};
}
