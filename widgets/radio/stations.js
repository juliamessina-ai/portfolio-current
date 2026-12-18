/* Diagonal lattice: one next/previous action moves exactly one neighbouring card. */
(() => {
  const art=document.querySelector('.art'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const initialFallback=art.querySelector('.effect'), initialCanvas=art.querySelector('.effect-live');
  const captions=[...art.querySelectorAll('.label')];
  art.replaceChildren();
  const board=document.createElement('div');board.className='station-board';art.append(board);
  const cards=new Map(), textures=new Map();
  const DX=244.56,DY=185.12,ROW=370.12;
  let index=0,row=0,running=false;

  const queue=[];
  const mod=(n,m)=>(n%m+m)%m;
  function artwork(u,v){
    // Seven-color lattice: the center and its six neighbours are all distinct.
    // A right step (u+1,v-1) still advances by one variant.
    return [5,8,9,10,11,12,3][mod(3*u+2*v,7)];
  }
  function focusPose(card,focusU,focusV){
    // A single uniform grid zoom keeps every gap identical; no per-neighbour nudges.
    const zoom=1.06;
    const dx=(card.u-focusU)*DX,dy=(card.u-focusU)*DY+(card.v-focusV)*ROW;
    return {x:dx*(zoom-1),y:dy*(zoom-1),scale:zoom};
  }
  function poseTransform(card,pose){return `translate3d(${card.offsetX+pose.x}px,${card.offsetY+pose.y}px,0) scale(${pose.scale})`;}
  function make(u,v){
    const key=`${u},${v}`;if(cards.has(key))return cards.get(key);
    const el=document.createElement('div');el.className='station-card';el.dataset.station=key;
    el.style.left=`${-13.56+(u-index)*DX}px`;el.style.top=`${187.12+(u-index)*DY+(v-row)*ROW}px`;
    const surface=document.createElement('div');surface.className='station-surface';
    const rings=new Image();rings.src=window.StationArtwork[artwork(u,v)];rings.className='station-rings';rings.alt='';if(window.StationVariants[artwork(u,v)]) rings.style.marginLeft='1.24px';surface.append(rings);
    const reveal=document.createElement('div');reveal.className='station-reveal';
    const label=document.createElement('div');label.className='station-caption';
    captions.forEach(c=>label.append(c.cloneNode(true)));
    el.append(surface,reveal,label);board.append(el);
    const card={key,u,v,el,rings,reveal,label,asset:artwork(u,v),offsetX:0,offsetY:0};cards.set(key,card);el.style.transform=poseTransform(card,focusPose(card,index,row));return card;
  }
  function populate(center,centerRow=0){for(let u=center-2;u<=center+2;u++)for(let v=centerRow-2;v<=centerRow+2;v++)make(u,v);}
  function texture(id){
    if(window.StationVariants[id])return Promise.resolve(window.StationVariants[id].source);
    if(id===8)return Promise.resolve(window.Shadowless1809);
    if(textures.has(id))return textures.get(id);
    const promise=(async()=>{
      const img=new Image();img.src=window.StationArtwork[id];await img.decode();
      const sample=document.createElement('canvas');sample.width=sample.height=96;
      const ctx=sample.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,96,96);
      const pixels=ctx.getImageData(0,0,96,96).data,bins=new Map();
      for(let i=0;i<pixels.length;i+=4){const rgb=[pixels[i],pixels[i+1],pixels[i+2]],hi=Math.max(...rgb),lo=Math.min(...rgb);if(pixels[i+3]<180||hi-lo<35)continue;const key=rgb.map(c=>Math.round(c/32)).join(',');const bin=bins.get(key)||{n:0,sum:[0,0,0]};bin.n++;rgb.forEach((c,j)=>bin.sum[j]+=c);bins.set(key,bin);}
      const groups=[...bins.values()].sort((a,b)=>b.n-a.n),colors=[];
      for(const bin of groups){const color=bin.sum.map(v=>Math.round(v/bin.n));if(colors.every(c=>Math.hypot(...c.map((v,j)=>v-color[j]))>65))colors.push(color);if(colors.length===3)break;}
      if(!colors.length)colors.push([200,160,140]);if(colors.length===1)colors.push(colors[0]);
      const out=document.createElement('canvas');out.width=out.height=586;const c=out.getContext('2d');
      c.beginPath();c.roundRect(0,0,586,586,142);c.clip();
      const gradient=c.createRadialGradient(293,293,0,293,293,420);
      const sequence=[colors[0],colors[1],colors[2]||colors[0],colors[1],colors[0]];
      const strip=document.createElement('canvas');strip.width=770;strip.height=190;
      const stripContext=strip.getContext('2d'),linear=stripContext.createLinearGradient(0,0,770,0);
      sequence.forEach((rgb,i)=>linear.addColorStop(i/4,`rgb(${rgb.join(',')})`));
      stripContext.fillStyle=linear;stripContext.fillRect(0,0,770,190);
      window.PlayerStationGradients[id]=strip.toDataURL();
      sequence.forEach((rgb,i)=>gradient.addColorStop(i/4,`rgb(${rgb.join(',')})`));c.fillStyle=gradient;c.fillRect(0,0,586,586);
      // Card inset lighting is applied consistently by the shader host.
      const grain=c.getImageData(0,0,586,586);let seed=7036;
      for(let j=0;j<grain.data.length;j+=4){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const n=(seed/4294967296-.5)*28;
        for(let k=0;k<3;k++)grain.data[j+k]=Math.max(0,Math.min(255,grain.data[j+k]+n));
      }
      c.putImageData(grain,0,0);
      return out.toDataURL('image/png');
    })();textures.set(id,promise);return promise;
  }
  async function activate(card,initial=false){
    let canvas,fallback,source;
    if(initial){canvas=initialCanvas;fallback=initialFallback;source=window.ShadowlessInitial;fallback.classList.add('original-effect');}
    else {source=await texture(card.asset);fallback=new Image();fallback.src=source;fallback.className='station-texture';canvas=document.createElement('canvas');canvas.width=canvas.height=586;canvas.className='effect-live';canvas.hidden=true;}
    const frequency=['103.9','101.7','106.2','98.5','104.8'][mod(card.u,5)];
    const country=['NEW ZEALAND','JAPAN','FRANCE','BRAZIL','ICELAND','ITALY','CANADA'][mod(card.u,7)];
    card.el.dataset.frequency=frequency;card.el.dataset.country=country;card.source=source;
    card.reveal.replaceChildren(fallback,canvas);card.canvas=canvas;
    // Finish GPU preparation offscreen, so the visible reveal never swaps renderers.
    await runFigmaShader({canvas,fallback,source,frequency,country,grain:!!window.StationVariants[card.asset],params:window.StationVariants[card.asset]?.params ?? (card.asset===8?{threshold:52.900001525878906,softness:40,region:'Edges Only'}:undefined),mode:window.StationVariants[card.asset]?.params.mode || 'Invert',shader:window.FigmaMovingBlobs,quiet:true});
  }
  function organicReveal(card){
    if(reduced.matches)return;
    const radius=Math.min(112,Math.max(70,(card.rings.naturalWidth||220)*.36));
    const inset=417.117/2-radius;
    const reveal=card.reveal;
    reveal.style.maskImage='';reveal.style.webkitMaskImage='';
    // Match the slide's gentle acceleration and deceleration.
    const frames=Array.from({length:81},(_,i)=>{
      const t=i/80,p=(1-Math.cos(Math.PI*t))/2;
      return {offset:t,clipPath:`inset(${inset+(62.203-inset)*p}px round ${radius+(71-radius)*p}px)`,opacity:1};
    });
    reveal.animate(frames,{duration:1000,easing:'linear'});
    const ringFrames=Array.from({length:81},(_,i)=>{
      const t=i/80,p=(1-Math.cos(Math.PI*t))/2;
      return {offset:t,transform:`scale(${1+1.25*p})`,opacity:1-p};
    });
    card.rings.animate(ringFrames,{duration:1000,easing:'linear'});
    // A brief travelling highlight follows the reveal boundary, then disappears.
    const wave=document.createElement('div');
    wave.style.cssText='position:absolute;inset:0;pointer-events:none;transform:rotate(45deg);clip-path:inset(62.203px round 71px);z-index:2';
    const rim=document.createElement('div');
    rim.style.cssText='position:absolute;inset:0;border:1.5px solid rgba(255,255,255,.65);box-shadow:inset 0 0 9px rgba(255,255,255,.14);pointer-events:none';
    wave.append(rim);card.el.append(wave);
    const waveFrames=Array.from({length:81},(_,i)=>{
      const t=i/80,p=(1-Math.cos(Math.PI*t))/2;
      const edge=inset+(62.203-inset)*p;
      return {offset:t,inset:`${edge}px`,borderRadius:`${radius+(71-radius)*p}px`,opacity:Math.sin(Math.PI*p)*.65};
    });
    const accent= rim.animate(waveFrames,{duration:1000,easing:'linear'});
    accent.finished.then(()=>wave.remove()).catch(()=>wave.remove());

  }
  async function travel(){
    if(running)return;running=true;
    try{while(queue.length){
      const direction=queue.shift();
      const next=index+(direction==='right'?1:-1);
      const nextRow=row+(direction==='right'?-1:0);
      populate(next,nextRow);
      const old=make(index,row),incoming=make(next,nextRow);
      await activate(incoming);
      await window.syncPlayerShader(window.StationVariants[incoming.asset]?.params ?? (incoming.asset===8?{threshold:52.900001525878906,softness:40,region:'Edges Only'}:{}),window.PlayerStationGradients[incoming.asset]);
      const duration=reduced.matches?0:1000;
      board.style.transitionDuration=`${duration}ms`;
      incoming.el.classList.add('arriving');
      // Establish the closed reveal before switching its target on the next paint.
      incoming.el.getBoundingClientRect();
      old.el.classList.remove('active');old.el.classList.add('departing');
      incoming.el.classList.add('active');
      organicReveal(incoming);
      // Navigate to the upper neighbour: incoming upper card moves into the active slot.
      const shiftX=direction==='right'?-DX:DX;
      const shiftY=direction==='right'?(ROW-DY):DY;
      const moving=[...cards.values()];
      const animations=moving.map(card=>{
        const fromPose=focusPose(card,index,row);
        const fromX=card.offsetX+fromPose.x,fromY=card.offsetY+fromPose.y;
        card.offsetX+=shiftX;card.offsetY+=shiftY;
        const toPose=focusPose(card,next,nextRow);
        const toX=card.offsetX+toPose.x,toY=card.offsetY+toPose.y;
        // Zero velocity at both ends prevents a sudden launch or stop.
        const frames=Array.from({length:81},(_,i)=>{
          const t=i/80,progress=(1-Math.cos(Math.PI*t))/2;
          return {offset:t,transform:`translate3d(${fromX+(toX-fromX)*progress}px,${fromY+(toY-fromY)*progress}px,0) scale(${fromPose.scale+(toPose.scale-fromPose.scale)*progress})`};
        });
        frames[80].transform=poseTransform(card,toPose);
        return card.el.animate(frames,{duration,easing:'linear',fill:'forwards'});
      });
      await Promise.all(animations.map(animation=>animation.finished));
      // Retain the exact compositor transform; do not switch to left/top at rest.
      moving.forEach(card=>{
        card.el.style.transform=poseTransform(card,focusPose(card,next,nextRow));
      });
      animations.forEach(animation=>animation.cancel());
      index=next;row=nextRow;old.el.classList.remove('departing');incoming.el.classList.remove('arriving');
      old.canvas?.disposeShader?.();old.reveal.replaceChildren();old.canvas=null;
      for(const [key,card]of cards){if(Math.abs(card.u-index)>2 || Math.abs(card.v-row)>2){card.canvas?.disposeShader?.();card.el.remove();cards.delete(key);}}
      document.querySelector('.status').textContent=`Станция ${mod(index,5)+1} · демо без аудиопотока`;
    }}finally{running=false;}
  }
  populate(0);const first=make(0,0);first.el.classList.add('active');activate(first,true).then(()=>window.syncPlayerShader(window.StationVariants[5].params,first.source,true));
  function arrowFeedback(button){
    button.querySelectorAll('.arrow-shimmer').forEach(el=>el.remove());
    const icon=button.querySelector('img');
    const right=button.classList.contains('next');
    icon.getAnimations().forEach(animation=>animation.cancel());
    icon.animate([
      {transform:'scale(1)'},
      {transform:'scale(.96)',offset:.25},
      {transform:'scale(1.015)',offset:.62},
      {transform:'scale(1)'}
    ],{duration:reduced.matches?100:520,easing:'cubic-bezier(.22,.65,.3,1)'});
    const shimmer=document.createElement('span');shimmer.className='arrow-shimmer';
    const source=icon.getAttribute('src');
    shimmer.style.maskImage=`url("${source}")`;shimmer.style.webkitMaskImage=`url("${source}")`;
    button.append(shimmer);
    const animation=shimmer.animate([
      {backgroundPosition:right?'0% 0':'100% 0',opacity:0},
      {opacity:1,offset:.2},
      {opacity:.9,offset:.65},
      {backgroundPosition:right?'100% 0':'0% 0',opacity:0}
    ],{duration:reduced.matches?120:760,easing:'cubic-bezier(.4,0,.2,1)'});
    animation.finished.then(()=>shimmer.remove()).catch(()=>shimmer.remove());
  }
  document.querySelectorAll('.timeline .skip').forEach(button=>{
    button.addEventListener('pointerdown',()=>arrowFeedback(button));
    button.addEventListener('click',event=>{if(event.detail===0)arrowFeedback(button);});
  });
  document.querySelector('.next').addEventListener('click',()=>{if(queue.length<3)queue.push('right');travel();});
  document.querySelector('.previous').addEventListener('click',()=>{if(queue.length<3)queue.push('left');travel();});
})();
