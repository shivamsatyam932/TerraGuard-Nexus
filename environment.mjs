const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const remote=async(url,options={})=>{const {timeoutMs=20000,...rest}=options;const r=await fetch(url,{...rest,signal:AbortSignal.timeout(timeoutMs)});if(!r.ok){const e=Error("Provider returned "+r.status);e.providerStatus=r.status;throw e}return r};
const get=async(url,options)=>await (await remote(url,options)).json();
const fix=n=>Number(Number(n).toFixed(4)), round=n=>Math.round(n*10)/10;
const coords=(p)=>{let lat=Number(p?.lat),lon=Number(p?.lon);if(p?.lat===null||p?.lon===null||p?.lat===""||p?.lon===""||!Number.isFinite(lat)||!Number.isFinite(lon)||lat<6||lat>38||lon<67||lon>98){const e=Error("Choose a location within the India map extent.");e.status=400;throw e}return {lat,lon}};
const weatherURL="https://api.open-meteo.com/v1/forecast",floodURL="https://flood-api.open-meteo.com/v1/flood",elevURL="https://api.open-meteo.com/v1/elevation";
const evidenceCache=new Map();
const sumExact=(a,n)=>a.length===n&&a.every(Number.isFinite)?round(a.reduce((s,k)=>s+k,0)):null;
const peak=a=>{const v=(a||[]).filter(Number.isFinite);return v.length?Math.max(...v):null};
const reason=e=>e?.providerStatus?"HTTP "+e.providerStatus:/timeout|abort/i.test(e?.name+" "+e?.message)?"timeout":"network/provider error";
async function attempt(url,options={}){try{return {value:await get(url,{timeoutMs:6500,...options}),error:null}}catch(e){return {value:null,error:e}}}
// Environmental conditions from model grids, never local sensor readings or official alerts.
const environmentalCache=new Map();
const providerCooldown=new Map();
async function environmentAttempt(url,options){const host=new URL(url).hostname;if((providerCooldown.get(host)||0)>Date.now()){const e=Error("Provider rate-limit cooldown");e.providerStatus=429;return {value:null,error:e}}const result=await attempt(url,options);if(result.error?.providerStatus===429)providerCooldown.set(host,Date.now()+60000);return result;}

const WX_CURRENT=['temperature_2m','apparent_temperature','relative_humidity_2m','is_day','precipitation','rain','weather_code','wind_speed_10m','wind_direction_10m','surface_pressure'];
const WX_HOURLY=['temperature_2m','is_day','weather_code','precipitation_probability','precipitation','visibility','uv_index'];
const WX_DAILY=['weather_code','temperature_2m_max','temperature_2m_min','precipitation_probability_max','sunrise','sunset','uv_index_max'];
const MET_URL='https://api.met.no/weatherapi/locationforecast/2.0/complete';
function metConditions(raw,timezone){
 const ts=raw?.properties?.timeseries;if(!Array.isArray(ts)||!ts.length)return null;
 const now=Date.now(),rows=ts.filter(x=>Number.isFinite(Date.parse(x.time))&&Date.parse(x.time)>=now-3600000).slice(0,24);
 if(!rows.length)return null;
 const asLocal=t=>{const dt=new Date(t);if(timezone!=="Asia/Kolkata")return dt.toISOString().slice(0,16);return new Date(+dt+19800000).toISOString().slice(0,16)};
 const convert=x=>{const d=x.data?.instant?.details||{},period=x.data?.next_1_hours||x.data?.next_6_hours||{},n=period.details||{},symbol=period.summary?.symbol_code||"",base=symbol.split("_")[0],code=/thunder/.test(base)?95:/snow|sleet/.test(base)?73:/rain/.test(base)?61:/fog/.test(base)?45:/clearsky/.test(base)?0:/fair/.test(base)?1:/partlycloudy/.test(base)?2:/cloudy/.test(base)?3:null;
 const t=d.air_temperature,rh=d.relative_humidity,wind=d.wind_speed;
 // Australian Bureau of Meteorology shade apparent-temperature approximation.
 const feels=[t,rh,wind].every(Number.isFinite)&&rh>=0&&rh<=100&&wind>=0?round(t+0.33*(rh/100*6.105*Math.exp(17.27*t/(237.7+t)))-0.70*wind-4):null;
 const oneHour=!!x.data?.next_1_hours;
 return {time:asLocal(x.time),temperature_2m:t??null,relative_humidity_2m:rh??null,wind_speed_10m:Number.isFinite(wind)?round(wind*3.6):null,wind_direction_10m:d.wind_from_direction??null,precipitation:oneHour?n.precipitation_amount??null:null,precipitation_probability:oneHour?n.probability_of_precipitation??null:null,weather_code:code,visibility:null,uv_index:null,uv_clear_sky:d.ultraviolet_index_clear_sky??null,apparent_temperature:feels,apparent_temperature_method:feels==null?null:"Derived shade estimate (BoM)",is_day:symbol.endsWith("_day")?1:symbol.endsWith("_night")?0:null,rain:null,surface_pressure:null,sea_level_pressure:d.air_pressure_at_sea_level??null}};
 const current=convert(rows[0]);if(!Number.isFinite(current.temperature_2m))return null;
 return {...current,hourly:rows.map(convert),daily:[],forecastOnly:true};
}
const AQ_CURRENT=['us_aqi','pm2_5','pm10'];
function finiteFields(obj,keys){return Object.fromEntries(keys.map(k=>[k,Number.isFinite(obj?.[k])?obj[k]:null]));}
function validTime(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?)?$/.test(v)?v:null;}
function forecastRows(raw,keys,limit,after=''){
 return (Array.isArray(raw?.time)?raw.time:[]).map((t,i)=>({time:validTime(t),...finiteFields(Object.fromEntries(keys.map(k=>[k,raw[k]?.[i]])),keys)})).filter(r=>r.time&&r.time>=after&&keys.some(k=>r[k]!==null)).slice(0,limit);
}
function environmentCoords(p){const lat=Number(p?.lat),lon=Number(p?.lon);if(p?.lat==null||p?.lon==null||p.lat===''||p.lon===''||!Number.isFinite(lat)||!Number.isFinite(lon)||lat< -90||lat>90||lon< -180||lon>180||(lat===0&&lon===0)){const e=Error('Valid coordinates required.');e.status=400;throw e;}return {lat,lon}}
async function environmentData(input){
 const {lat,lon}=environmentCoords(input),k=fix(lat)+','+fix(lon),cached=environmentalCache.get(k);
 if(cached&&Date.now()-cached.at< (cached.data.weather&&cached.data.air?300000:30000))return cached.data;
 const timezone=lat>=6&&lat<=38&&lon>=67&&lon<=98?'Asia/Kolkata':'auto';
 const common='latitude='+fix(lat)+'&longitude='+fix(lon)+'&timezone='+encodeURIComponent(timezone);
 let [w,a]=await Promise.all([
  environmentAttempt(weatherURL+'?'+common+'&current='+WX_CURRENT.join(',')+'&hourly='+WX_HOURLY.join(',')+'&daily='+WX_DAILY.join(',')+'&forecast_days=5'),
  environmentAttempt('https://air-quality-api.open-meteo.com/v1/air-quality?'+common+'&current='+AQ_CURRENT.join(',')+'&domains=cams_global')
 ]);
 // A rejected optional forecast field must not suppress basic conditions.
 if(w.error?.providerStatus===400){w=await environmentAttempt(weatherURL+'?'+common+'&current='+WX_CURRENT.join(','))}
 if(a.error?.providerStatus===400){a=await environmentAttempt('https://air-quality-api.open-meteo.com/v1/air-quality?'+common+'&current='+AQ_CURRENT.join(','))}
 const current=finiteFields(w.value?.current,WX_CURRENT),air=finiteFields(a.value?.current,AQ_CURRENT);
 const time=validTime(w.value?.current?.time),airTime=validTime(a.value?.current?.time);
 const hourly=forecastRows(w.value?.hourly,WX_HOURLY,24,time?time.slice(0,13)+':00':'');
 const daily=forecastRows(w.value?.daily,WX_DAILY,5).map(row=>({...row,sunrise:validTime(w.value.daily.sunrise?.[w.value.daily.time.indexOf(row.time)]),sunset:validTime(w.value.daily.sunset?.[w.value.daily.time.indexOf(row.time)])}));
 let met=null,metAttempt=null;
 if(!time||!Object.values(current).some(Number.isFinite)){metAttempt=await environmentAttempt(MET_URL+'?lat='+fix(lat)+'&lon='+fix(lon),{headers:{'user-agent':'TerraGuardNexus/7.1 (https://terraguard-nexus-2027.sandyelm16384.chatgpt.site)'},timeoutMs:5000});met=metConditions(metAttempt.value,timezone);if(!met&&metAttempt.error?.providerStatus!==429){metAttempt=await environmentAttempt(MET_URL.replace("/complete","/compact")+'?lat='+fix(lat)+'&lon='+fix(lon),{headers:{'user-agent':'TerraGuardNexus/8.0 (https://terraguard-nexus-2027.sandyelm16384.chatgpt.site)'},timeoutMs:4500});met=metConditions(metAttempt.value,timezone);}}
 const data={lat:fix(lat),lon:fix(lon),retrievedAt:new Date().toISOString(),timezone:w.value?.timezone||a.value?.timezone||timezone,weather:time&&Object.values(current).some(Number.isFinite)?{time,...current,hourly,daily}:met,air:airTime&&Object.values(air).some(Number.isFinite)?{time:airTime,...air}:null,source:{weather:met?'MET Norway location forecast · model estimates':'Open-Meteo forecast model',air:'Open-Meteo / CAMS global model · US AQI scale'},warnings:'Model estimates, not official warnings or measurements. Consult local authorities.',availability:{weather:(w.error?reason(w.error):time?'model response':'missing usable model time')+(metAttempt?'; MET Norway: '+(met?'model forecast retrieved':metAttempt.error?reason(metAttempt.error):'missing usable data'):''),air:a.error?reason(a.error):airTime?'model response':'missing usable model time'}};
 environmentalCache.set(k,{at:Date.now(),data});if(environmentalCache.size>80)environmentalCache.delete(environmentalCache.keys().next().value);return data;
}

const sampleLocations={patna:[25.5995,85.1139],chapra:[25.7792,84.7342],jalalpur:[26.31,82.74],delhi:[28.6139,77.209],london:[51.5074,-0.1278],tokyo:[35.6762,139.6503],rotterdam:[51.9225,4.4792]};
async function sandboxEnvironment(req){const id=new URL(req.url).searchParams.get("city");if(!Object.hasOwn(sampleLocations,id))return json({error:"Choose a fixed public test city."},400);const [lat,lon]=sampleLocations[id];return json(await environmentData({lat,lon}));}
