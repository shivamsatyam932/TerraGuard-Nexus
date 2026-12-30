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
const WX_CURRENT=['temperature_2m','apparent_temperature','relative_humidity_2m','is_day','precipitation','rain','weather_code','wind_speed_10m','wind_direction_10m','surface_pressure'];
const WX_HOURLY=['temperature_2m','is_day','weather_code','precipitation_probability','precipitation','visibility','uv_index'];
const WX_DAILY=['weather_code','temperature_2m_max','temperature_2m_min','precipitation_probability_max','sunrise','sunset','uv_index_max'];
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
  attempt(weatherURL+'?'+common+'&current='+WX_CURRENT.join(',')+'&hourly='+WX_HOURLY.join(',')+'&daily='+WX_DAILY.join(',')+'&forecast_days=5'),
  attempt('https://air-quality-api.open-meteo.com/v1/air-quality?'+common+'&current='+AQ_CURRENT.join(',')+'&domains=cams_global')
 ]);
 // A rejected optional forecast field must not suppress basic conditions.
 if(w.error?.providerStatus===400){w=await attempt(weatherURL+'?'+common+'&current='+WX_CURRENT.join(','))}
 if(a.error?.providerStatus===400){a=await attempt('https://air-quality-api.open-meteo.com/v1/air-quality?'+common+'&current='+AQ_CURRENT.join(','))}
 const current=finiteFields(w.value?.current,WX_CURRENT),air=finiteFields(a.value?.current,AQ_CURRENT);
 const time=validTime(w.value?.current?.time),airTime=validTime(a.value?.current?.time);
 const hourly=forecastRows(w.value?.hourly,WX_HOURLY,24,time?time.slice(0,13)+':00':'');
 const daily=forecastRows(w.value?.daily,WX_DAILY,5).map(row=>({...row,sunrise:validTime(w.value.daily.sunrise?.[w.value.daily.time.indexOf(row.time)]),sunset:validTime(w.value.daily.sunset?.[w.value.daily.time.indexOf(row.time)])}));
 const data={lat:fix(lat),lon:fix(lon),retrievedAt:new Date().toISOString(),timezone:w.value?.timezone||a.value?.timezone||timezone,weather:time&&Object.values(current).some(Number.isFinite)?{time,...current,hourly,daily}:null,air:airTime&&Object.values(air).some(Number.isFinite)?{time:airTime,...air}:null,source:{weather:'Open-Meteo forecast model',air:'Open-Meteo / CAMS global model · US AQI scale'},warnings:'Model estimates, not official warnings or measurements. Consult local authorities.',availability:{weather:w.error?reason(w.error):time?'model response':'missing usable model time',air:a.error?reason(a.error):airTime?'model response':'missing usable model time'}};
 environmentalCache.set(k,{at:Date.now(),data});if(environmentalCache.size>80)environmentalCache.delete(environmentalCache.keys().next().value);return data;
}

const sampleLocations={patna:[25.5941,85.1376],chapra:[25.7792,84.7342],jalalpur:[26.31,82.74],delhi:[28.6139,77.209],london:[51.5074,-0.1278],tokyo:[35.6762,139.6503]};
async function sandboxEnvironment(req){const id=new URL(req.url).searchParams.get("city");if(!Object.hasOwn(sampleLocations,id))return json({error:"Choose a fixed public test city."},400);const [lat,lon]=sampleLocations[id];return json(await environmentData({lat,lon}));}
