// Presentation adapter; all messages still go through the official agent runtime.
export function decorateAI(root,r,{status,connect,advanced,mic,speak,stop,language=()=> "en",onState=()=>{},voiceStatus}={}){
 const q=id=>root.querySelector("#"+id),settings=root.querySelector(".ns-settings"),input=q("ns-input"),message=q("ns-msgs");
 let capture=null,base="",verified=false,failed=false;
 const ready=()=>!!(r.engine.publisherFundedLLM||(r.engine.byokKey&&r.engine.byokKey!=="demo"));
 function render(){const ok=ready();if(status){status.textContent=verified?"Live AI · response received":failed?"AI temporarily unavailable":ok?"AI ready":"Free AI · connect once";status.dataset.state=verified?"live":failed?"error":ok?"ready":"pending"}if(connect){connect.hidden=ok&&!failed;connect.textContent=failed?"Connection options":"Connect free AI"}onState({ready:ok,verified,failed})}
 root.classList.add("tg91-runtime");if(settings)settings.open=false;
 if(message?.firstElementChild){message.firstElementChild.textContent=ready()?"Hi, I’m TerraGuard AI. Ask me about your surroundings or a training incident.":"Hi, I’m TerraGuard AI. Connect free AI once to ask questions. Safety tools and the training demo work without AI."}
 input.placeholder="Ask TerraGuard anything…";q("ns-send").setAttribute("aria-label","Send message");q("ns-newchat").textContent="New chat";
 const openSettings=()=>{root.classList.add("tg91-advanced");if(settings)settings.open=true;settings?.scrollIntoView({block:"nearest",behavior:"smooth"})};
 if(advanced)advanced.onclick=()=>{const show=!root.classList.contains("tg91-advanced");root.classList.toggle("tg91-advanced",show);advanced.setAttribute("aria-expanded",String(show));if(show)openSettings();else if(settings)settings.open=false};
 if(connect)connect.onclick=()=>{if(!ready()&&!failed&&q("ns-connect-openrouter"))q("ns-connect-openrouter").click();else{root.classList.add("tg91-advanced");advanced?.setAttribute("aria-expanded","true");openSettings()}};
 r.trace.addEventListener("event",({detail:e})=>{if(e.kind==="model_call"&&e.phase==="end"){if(e.status==="error"){failed=true;verified=false}else if(!e.mock){verified=true;failed=false}render()}});
 const disposeVoice=()=>{capture?.destroy();capture=null;if(mic)mic.setAttribute("aria-pressed","false")};
 if(mic)mic.onclick=()=>{if(capture?.active()){capture.toggle();return}disposeVoice();if(!window.TGVoiceCapture){if(voiceStatus)voiceStatus.textContent="Microphone unavailable on this device.";return}const lang=language()==="hi"?"hi-IN":"en-IN";base=input.value;capture=window.TGVoiceCapture.create({language:lang,localLanguage:lang.slice(0,2),onText:t=>{input.value=(base+" "+t).trim().slice(0,1500);input.dispatchEvent(new Event("input",{bubbles:true}));input.focus()},onState:(state,msg)=>{mic.setAttribute("aria-pressed",String(["opening","listening","transcribing"].includes(state)));if(voiceStatus)voiceStatus.textContent=msg||""}});capture.start()};
 if(speak)speak.onclick=()=>{const last=Array.from(root.querySelectorAll(".ns-msg.bot:not(.ns-turn-status):not(.ns-consent):not(.ns-private-note)")).at(-1)?.textContent?.trim();if(!last)return;if(window.TGVoice72)window.TGVoice72.speak(last,language()==="hi"?"hi-IN":"en-IN",t=>{if(voiceStatus)voiceStatus.textContent=t});else if(window.speechSynthesis){speechSynthesis.cancel();let u=new SpeechSynthesisUtterance(last.slice(0,1500));u.lang=language()==="hi"?"hi-IN":"en-IN";u.rate=.9;speechSynthesis.speak(u)}};
 if(stop)stop.onclick=()=>{window.TGVoice72?.stop();window.speechSynthesis?.cancel();disposeVoice()};
 // Keep advanced controls reachable but never force them into the visitor experience.
 const inUse=q("ns-in-use");if(inUse)new MutationObserver(render).observe(inUse,{childList:true,subtree:true,characterData:true});
 render();return {render,openSettings,disposeVoice,ready};
}
