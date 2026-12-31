// Minimal Mapbox Vector Tile decoder. Real OSM footprints and roads; no generated geometry.
(function(){
class P{constructor(b){this.b=b;this.i=0}v(){let n=0,s=0;while(this.i<this.b.length){let c=this.b[this.i++];n+=(c&127)*2**s;if(!(c&128))return n;s+=7;if(s>56)throw Error("Invalid protobuf")}throw Error("Truncated protobuf")}bytes(){let n=this.v(),a=this.b.subarray(this.i,this.i+n);this.i+=n;return a}text(){return new TextDecoder().decode(this.bytes())}skip(w){if(w===0)this.v();else if(w===1)this.i+=8;else if(w===2){let n=this.v();this.i+=n;}else if(w===5)this.i+=4;else throw Error("Unsupported wire type")}fields(fn){while(this.i<this.b.length){let t=this.v();fn(t>>3,t&7,this)}}}
const zig=v=>v%2?-(v+1)/2:v/2;
function packed(b){let p=new P(b),a=[];while(p.i<b.length)a.push(p.v());return a}
function value(b){let v;new P(b).fields((t,w,p)=>{if(t===1)v=p.text();else if(t===2){v=new DataView(p.b.buffer,p.b.byteOffset+p.i,4).getFloat32(0,true);p.i+=4}else if(t===3){v=new DataView(p.b.buffer,p.b.byteOffset+p.i,8).getFloat64(0,true);p.i+=8}else if(t===4||t===5||t===7)v=p.v();else if(t===6)v=zig(p.v());else p.skip(w)});return v}
function feature(b){let f={tags:[],type:0,geometry:[]};new P(b).fields((t,w,p)=>{if(t===2)f.tags=packed(p.bytes());else if(t===3)f.type=p.v();else if(t===4)f.geometry=packed(p.bytes());else p.skip(w)});return f}
function rings(g){let a=[],x=0,y=0,i=0,r;while(i<g.length){let op=g[i++],c=op>>3,id=op&7;if(id===7){if(r?.length)r.push(r[0]);continue}if(id!==1&&id!==2)break;for(let j=0;j<c;j++){x+=zig(g[i++]);y+=zig(g[i++]);if(id===1){r=[];a.push(r)}r?.push([x,y])}}return a}
function decode(b){let layers=[];new P(b).fields((t,w,p)=>{if(t!==3){p.skip(w);return}let layer={name:"",features:[],keys:[],values:[],extent:4096};new P(p.bytes()).fields((t,w,q)=>{if(t===1)layer.name=q.text();else if(t===2)layer.features.push(feature(q.bytes()));else if(t===3)layer.keys.push(q.text());else if(t===4)layer.values.push(value(q.bytes()));else if(t===5)layer.extent=q.v();else q.skip(w)});layers.push(layer)});return layers}
function world(lon,lat,z){let n=2**z;return [(lon+180)/360*n,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n]}
let city=null,rotation=-.3,sequence=0;
async function loadCity(lon,lat,canvas,count){
 const seq=++sequence; const z=14,[wx,wy]=world(lon,lat,z),x0=Math.floor(wx),y0=Math.floor(wy);
 const r=await fetch('/map/tilejson');if(!r.ok)throw Error('Tile registry unavailable');let info=await r.json(),template=info.tiles[0].replace(/^https?:\/\/[^/]+/,'');
 const tiles=await Promise.allSettled(Array.from({length:9},(_,i)=>{let x=x0+i%3-1,y=y0+Math.floor(i/3)-1;return fetch(template.replace('{z}',z).replace('{x}',x).replace('{y}',y)).then(async r=>{if(!r.ok)throw Error('Tile unavailable');return {x,y,layers:decode(new Uint8Array(await r.arrayBuffer()))}})}));
 const fs=[],metersPerTile=40075016.686*Math.cos(lat*Math.PI/180)/2**z;
 for(const tile of tiles){if(tile.status!=='fulfilled')continue;let {x,y,layers}=tile.value;for(const l of layers){if(!['building','transportation','water','landcover','landuse','park'].includes(l.name))continue;for(const f of l.features){if(f.type===1)continue;const props={};for(let i=0;i<f.tags.length;i+=2)props[l.keys[f.tags[i]]]=l.values[f.tags[i+1]];let geom=rings(f.geometry).map(r=>r.map(([px,py])=>[(x+px/l.extent-wx)*metersPerTile,(y+py/l.extent-wy)*metersPerTile]));if(!geom.some(r=>r.some(p=>Math.abs(p[0])<1250&&Math.abs(p[1])<1250)))continue;fs.push({name:l.name,props,geom})}}}
 if(!fs.length)throw Error('No decoded local map features; zoom or choose another place.');
 if(seq!==sequence)return;city={fs,canvas};const buildings=fs.filter(f=>f.name==='building').length;count.textContent=buildings.toLocaleString()+' mapped footprint features · local area';draw();
}
let zoomFactor=1;
function draw(){if(!city)return;const {canvas,fs}=city,rect=canvas.getBoundingClientRect();if(rect.width<1||rect.height<1)return;const d=Math.min(devicePixelRatio,2);canvas.width=rect.width*d;canvas.height=rect.height*d;const c=canvas.getContext('2d');c.scale(d,d);let w=rect.width,h=rect.height,s=Math.min(w/2450,h/1400)*zoomFactor,a=rotation,cos=Math.cos(a),sin=Math.sin(a);const project=(p,z=0)=>[w/2+(p[0]*cos-p[1]*sin)*s,h*.51+(p[0]*sin+p[1]*cos)*s*.56-z*s*1.28];const path=(r,z=0)=>{r.forEach((p,i)=>{let [x,y]=project(p,z);i?c.lineTo(x,y):c.moveTo(x,y)})};c.fillStyle='#203b40';c.fillRect(0,0,w,h);
 const grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#20353b');grad.addColorStop(1,'#314b45');c.fillStyle=grad;c.fillRect(0,0,w,h);
 for(const f of fs.filter(x=>['landcover','landuse','park','water'].includes(x.name))){c.beginPath();for(const r of f.geom)path(r);c.fillStyle=f.name==='water'?'#468493':f.name==='park'?'#4d6d53':f.props.class==='wood'?'#3c604e':'#405348';c.fill('evenodd')}
 for(const f of fs.filter(x=>x.name==='transportation')){c.beginPath();for(const r of f.geom)path(r);let major=['motorway','trunk','primary','secondary'].includes(f.props.class);c.strokeStyle=major?'#baaea0':'#73837e';c.lineWidth=major?3.5:1.2;c.lineJoin='round';c.stroke();if(major){c.strokeStyle='#ded5bc';c.lineWidth=1.1;c.stroke()}}
 let buildings=fs.filter(f=>f.name==='building').map(f=>{const pt=f.geom[0]?.[0]||[0,0];return {...f,depth:pt[0]*sin+pt[1]*cos}}).sort((a,b)=>a.depth-b.depth);
 for(const f of buildings){const height=Math.min(350,Math.max(3,Number(f.props.render_height)||8));for(const r of f.geom){if(r.length<3)continue;for(let i=1;i<r.length;i++){let p=r[i-1],q=r[i],p0=project(p),q0=project(q),ph=project(p,height),qh=project(q,height);c.beginPath();c.moveTo(...p0);c.lineTo(...q0);c.lineTo(...qh);c.lineTo(...ph);c.closePath();c.fillStyle=q[0]-p[0]>0?'#647a83':'#354f5d';c.fill()}c.beginPath();path(r,height);c.closePath();c.fillStyle=f.props.color&&/^#[0-9a-f]{6}$/i.test(f.props.color)?f.props.color:'#9eafb2';c.fill();c.strokeStyle='#cfdbd96b';c.lineWidth=.4;c.stroke()}}
 c.beginPath();c.arc(w/2,h*.51,4,0,2*Math.PI);c.fillStyle='#50ebc7';c.fill();
}
window.TG3D={load:loadCity,draw,rotate:n=>{rotation+=n;draw()},zoom:n=>{zoomFactor=Math.max(.6,Math.min(5,zoomFactor*n));draw()},decode};
})();
