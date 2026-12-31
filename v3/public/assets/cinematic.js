/* TerraGuard motion library. Authored visuals; no live data or operational claims.
 * TGCinema.mount(target,{mode,language,autoplay,loop,controls,overlay,onComplete})
 * accepts an element or selector, returns {play,pause,skip,destroy}.
 */
(function(global){
  "use strict";
  const instances=new WeakMap();
  const strings={
    en:{introBrand:"INDIA / RESILIENCE",auroraBrand:"TERRAGUARD / GUIDED DEMO",animation:"animation",introTitle:"TerraGuard Nexus",introSub:"Evidence-led resilience · India",auroraTitle:"Intelligence in motion",auroraSub:"Conceptual network visualization",play:"Play",pause:"Pause",skip:"Skip intro",replay:"Replay",mediaError:"Animation unavailable. The experience is still accessible.",mapLabel:"Stylized globe · Natural Earth · not satellite footage",auroraLabel:"Illustrative motion · not live network activity",continue:"Continue"},
    hi:{introBrand:"भारत / सुरक्षा",auroraBrand:"टेरागार्ड / मार्गदर्शित परिचय",animation:"एनिमेशन",introTitle:"टेरागार्ड नेक्सस",introSub:"साक्ष्य आधारित आपदा तैयारी · भारत",auroraTitle:"गतिशील बुद्धिमत्ता",auroraSub:"नेटवर्क का सांकेतिक दृश्य",play:"चलाएँ",pause:"रोकें",skip:"परिचय छोड़ें",replay:"फिर चलाएँ",mediaError:"एनिमेशन उपलब्ध नहीं है। आप आगे जा सकते हैं।",mapLabel:"प्रतीकात्मक ग्लोब · Natural Earth · उपग्रह चित्र नहीं",auroraLabel:"सांकेतिक दृश्य · लाइव नेटवर्क नहीं",continue:"आगे बढ़ें"}
  };
  function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;}
  function mount(target,options={}){
    const container=typeof target==="string"?document.querySelector(target):target;
    if(!container)return null;
    instances.get(container)?.destroy();
    const mode=options.mode==="aurora"?"aurora":"intro";
    const lang=options.language==="hi"?"hi":"en", t=strings[lang];
    const reduced=!!global.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const root=el("section","tg-cinema tg-cinema--"+mode);
    root.setAttribute("aria-label",mode==="intro"?t.introTitle:t.auroraTitle);
    root.lang=lang;
    root.classList.toggle("tg-cinema--reduced",reduced);
    const video=el("video","tg-cinema__video");
    const file=mode==="intro"?"earth-india":"aurora";
    video.src="/assets/media/"+file+".mp4"; video.poster="/assets/media/"+file+".jpg";
    root.style.backgroundImage='url("'+video.poster+'")';
    video.muted=true;video.defaultMuted=true; video.playsInline=true;video.preload="metadata";
    video.setAttribute("playsinline","");video.setAttribute("muted","");
    video.loop=options.loop??mode==="aurora";
    video.setAttribute("aria-hidden","true");video.tabIndex=-1;
    root.append(video,el("div","tg-cinema__shade"));
    if(options.overlay!==false){
      const copy=el("div","tg-cinema__copy");
      const eyebrow=el("span","tg-cinema__brand");
      eyebrow.append(el("span","tg-cinema__brand-mark"),el("span","",mode==="intro"?t.introBrand:t.auroraBrand));
      const h=el("h2","tg-cinema__title",mode==="intro"?t.introTitle:t.auroraTitle);
      const s=el("p","tg-cinema__subtitle",mode==="intro"?t.introSub:t.auroraSub);
      copy.append(eyebrow,h,s);root.append(copy);
    }
    const footer=el("div","tg-cinema__footer");
    const attribution=el("span","tg-cinema__attribution",mode==="intro"?t.mapLabel:t.auroraLabel);
    footer.append(attribution);
    const actions=el("div","tg-cinema__actions");
    const playButton=el("button","tg-cinema__button");
    playButton.type="button";
    const skipButton=el("button","tg-cinema__button tg-cinema__button--primary",mode==="intro"?t.skip:t.continue);
    skipButton.type="button";
    actions.append(playButton);
    if(typeof options.onComplete==="function")actions.append(skipButton);
    if(options.controls!==false)footer.append(actions);
    root.append(footer);
    const progress=el("div","tg-cinema__progress");progress.setAttribute("aria-hidden","true");progress.append(el("span","tg-cinema__bar"));root.append(progress);
    const state=el("div","tg-cinema__error");state.setAttribute("role","status");state.hidden=true;root.append(state);
    container.replaceChildren(root);
    let finished=false,destroyed=false;
    function sync(){
      if(destroyed)return;
      root.classList.toggle("tg-cinema--paused",video.paused);
      playButton.textContent=video.ended?t.replay:video.paused?t.play:t.pause;
      playButton.setAttribute("aria-label",playButton.textContent+" "+t.animation);
      root.querySelector(".tg-cinema__bar").style.width=Number.isFinite(video.duration)?(100*video.currentTime/video.duration)+"%":"0";
    }
    function complete(reason){
      if(destroyed||finished)return;finished=true;video.pause();sync();
      if(typeof options.onComplete==="function")options.onComplete({mode,reason});
    }
    function play(){if(destroyed)return Promise.resolve(false);if(video.ended)video.currentTime=0;return video.play().then(()=>{sync();return true;}).catch(()=>{sync();return false;});}
    function pause(){video.pause();sync();}
    function skip(){complete("skip");}
    function destroy(){
      if(destroyed)return;destroyed=true;
      video.pause();video.removeAttribute("src");video.load();
      if(root.parentNode===container)container.removeChild(root);
      instances.delete(container);
    }
    playButton.addEventListener("click",()=>video.paused?play():pause());
    skipButton.addEventListener("click",skip);
    video.addEventListener("play",sync);video.addEventListener("pause",sync);video.addEventListener("timeupdate",sync);
    video.addEventListener("loadedmetadata",sync);
    video.addEventListener("ended",()=>{sync();if(!video.loop)complete("ended");});
    video.addEventListener("error",()=>{if(destroyed)return;video.hidden=true;state.hidden=false;state.textContent=t.mediaError;playButton.hidden=true;progress.hidden=true;});
    const instance={play,pause,skip,destroy,root,video};instances.set(container,instance);
    sync();
    if(!reduced&&options.autoplay!==false)play();
    return instance;
  }
  global.TGCinema={mount,assets:{intro:"/assets/media/earth-india.mp4",aurora:"/assets/media/aurora.mp4"}};
})(window);
