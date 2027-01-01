/* Plain language citizen safety summary and dialer directory. No false safe state. */
(function(g){
const numbers=[["112","All emergencies","सभी आपात स्थितियाँ","tg72-red","siren"],["108","Emergency ambulance*","आपात एम्बुलेंस*","tg81-peach","ambulance"],["102","Patient transport*","रोगी परिवहन*","tg81-mint","heart-pulse"],["101","Fire rescue*","अग्निशमन*","tg81-peach","flame"],["100","Police*","पुलिस*","tg81-sky","shield-check"],["1077","District disaster control*","जिला आपदा नियंत्रण*","tg81-violet","radar"],["1070","State disaster relief*","राज्य आपदा राहत*","tg81-aqua","hand-helping"],["1033","National highway help","राष्ट्रीय राजमार्ग सहायता","tg81-cream","car"],["1098","Child helpline","बाल सहायता","tg81-pink","baby"],["181","Women helpline*","महिला सहायता*","tg81-violet","users"]];
function summary({assessment,alerts,location,lang="en"}){
 const hi=lang==="hi",tr=(a,b)=>hi?b:a,w=assessment?.evidence?.weather,available=assessment?.available||0;
 const warnings=alerts?.official?.warnings||[],indicators=alerts?.indicators||[];
 const title=warnings.length?tr("Official warning found","आधिकारिक चेतावनी मिली"):available?tr("Local information checked","स्थानीय जानकारी जाँची गई"):tr("Local safety not verified","स्थानीय सुरक्षा की पुष्टि नहीं हुई");
 let text=tr("I checked the selected area: ","आपके चुने क्षेत्र की जाँच की: ")+location+". ";
 if(!available)text+=tr("Current local information is unavailable. ","अभी स्थानीय जानकारी उपलब्ध नहीं है। ");
 else{
  if(Number.isFinite(w?.futureTotal))text+=tr("Forecast rainfall: "+w.futureTotal+" mm. ","पूर्वानुमानित वर्षा: "+w.futureTotal+" मिमी। ");
  if(Number.isFinite(w?.maxTemperature))text+=tr("Forecast highest temperature: "+w.maxTemperature+"°C. ","पूर्वानुमानित अधिकतम तापमान: "+w.maxTemperature+"°C। ");
  if(available<3)text+=tr("Some local information is missing. ","कुछ स्थानीय जानकारी उपलब्ध नहीं है। ");
 }
 if(warnings.length)text+=tr("Official warning(s): ","आधिकारिक चेतावनी: ")+warnings.map(x=>hi?({"Flood":"बाढ़","Heavy rainfall":"भारी बारिश","Cyclone":"चक्रवात","Earthquake":"भूकंप","Severe storm":"तूफ़ान","Heatwave":"लू","Cold wave":"शीतलहर"}[x.category]||"स्थानीय चेतावनी — विवरण देखें"):x.category||"Local warning").join(", ")+". ";
 else if(alerts?.official?.feedAvailable)text+=tr("No matching warning found in the alerts checked. ","जाँची गई चेतावनियों में इस इलाके की चेतावनी नहीं मिली। ");else text+=tr("Official local alerts could not be checked. ","आधिकारिक स्थानीय चेतावनी की जाँच नहीं हो सकी। ");
 if(indicators.length)text+=tr("Weather data indicates a possible hazard. See Local alerts for details. ","मौसम जानकारी संभावित खतरे का संकेत देती है। स्थानीय चेतावनी देखें। ");
 text+=tr("I cannot confirm that the area or roads are safe. Check official warnings. If you are in immediate danger, call your local emergency number (112 in India). Tell us what is happening for more help.","इलाके या सड़कों को सुरक्षित घोषित नहीं किया जा सकता। आधिकारिक चेतावनियाँ देखें। तुरंत खतरा हो तो स्थानीय आपात नंबर (भारत में 112) डायल करें। अधिक मदद के लिए अपनी स्थिति बताएँ।");
 return {title,text};
}
function cards({assessment,alerts,facilities,reported,lang="en"}){
 const tr=(a,b)=>lang==="hi"?b:a, un=tr("Unavailable","उपलब्ध नहीं"), w=alerts?.environment?.weather, air=alerts?.environment?.air, model=assessment?.evidence?.weather, warnings=alerts?.official?.warnings||[], indicators=alerts?.indicators||[], mapped=Array.isArray(facilities?.places)?facilities.places:[], nearest=mapped[0];
 const metric=(v,u)=>Number.isFinite(v)?v+u:null;
 const conditions=[metric(w?.temperature_2m,"°C"),metric(w?.relative_humidity_2m,"% "+tr("humidity","नमी")),metric(w?.wind_speed_10m," km/h "+tr("wind","हवा"))].filter(Boolean);
 return [
 {title:tr("Local conditions","स्थानीय मौसम"),icon:"cloud-sun",theme:"tg93-sky",main:conditions.join(" · ")||un,detail:[Number.isFinite(model?.futureTotal)?tr("Forecast rain: ","पूर्वानुमानित वर्षा: ")+model.futureTotal+" mm":null,Number.isFinite(air?.us_aqi)?"US AQI "+air.us_aqi:null,tr("Model estimates, not official warnings.","मॉडल अनुमान, आधिकारिक चेतावनी नहीं।")].filter(Boolean).join(" · ")},
 {title:tr("Disaster warnings","आपदा चेतावनी"),icon:"bell-ring",theme:"tg93-cream",main:warnings.length?warnings.map(x=>x.category||tr("Warning","चेतावनी")).join(", "):alerts?.official?.feedAvailable?tr("No matching warning found","मिलती चेतावनी नहीं मिली"):tr("Coverage unavailable","चेतावनी उपलब्ध नहीं"),detail:tr("Missing or unmatched warnings do not establish safety.","चेतावनी न मिलना सुरक्षा की पुष्टि नहीं है।")},
 {title:tr("Reported hazards","बताए गए खतरे"),icon:"triangle-alert",theme:"tg93-violet",main:reported&&reported!=="Unspecified"?reported:tr("No hazard selected","कोई खतरा नहीं चुना"),detail:indicators.length?indicators.map(x=>x.title||x.category).join(" · "):tr("User selection and model indicators are not verified incidents.","बताए गए खतरे और मॉडल संकेत सत्यापित घटना नहीं हैं।")},
 {title:tr("Nearby medical facilities","नज़दीकी अस्पताल"),icon:"hospital",theme:"tg93-mint",main:nearest?String(nearest.name).split(",")[0]:(facilities?tr("No mapped hospitals returned","मानचित्र पर अस्पताल नहीं मिला"):un),detail:nearest?((Number.isFinite(nearest.distanceKm)?nearest.distanceKm+" km "+tr("straight-line","सीधी दूरी")+". ":"")+tr("Opening, access and availability not verified.","खुलने, पहुँच और उपलब्धता की पुष्टि नहीं।")):tr("Use Find hospitals to retry.","अस्पताल खोजें बटन से पुनः प्रयास करें।")},
 {title:tr("Route options","मार्ग विकल्प"),icon:"route",theme:"tg93-sky",main:tr("Compare mapped routes","मानचित्र मार्गों की तुलना"),detail:tr("Plan a route to see available alternatives. Road closures and hazard exposure may be unknown.","मार्ग विकल्प देखें। सड़क बंद होने और खतरों की जानकारी अधूरी हो सकती है।")},
 {title:tr("Next steps","अगले कदम"),icon:"shield-check",theme:"tg93-peach",main:tr("Follow local official advice","स्थानीय आधिकारिक सलाह मानें"),detail:tr("For immediate danger contact local emergency services. Training requests never dispatch real teams.","तत्काल खतरे में स्थानीय आपात सेवा से संपर्क करें। अभ्यास अनुरोध वास्तविक टीम नहीं भेजते।")}
 ];
}
g.TG81Safety={summary,numbers,cards};
})(globalThis);
