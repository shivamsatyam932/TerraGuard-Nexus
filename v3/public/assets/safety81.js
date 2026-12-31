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
 text+=tr("I cannot confirm that the area or roads are safe. Check official warnings. If you are in immediate danger, dial 112. Tell us what is happening for more help.","इलाके या सड़कों को सुरक्षित घोषित नहीं किया जा सकता। आधिकारिक चेतावनियाँ देखें। तुरंत खतरा हो तो 112 डायल करें। अधिक मदद के लिए अपनी स्थिति बताएँ।");
 return {title,text};
}
g.TG81Safety={summary,numbers};
})(globalThis);
