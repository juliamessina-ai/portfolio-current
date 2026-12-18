// Animate only the shared clipping silhouette: the GPU texture stays continuous.
(() => {
  const art=document.querySelector('.timeline-art');
  const play=document.querySelector('.play');
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('width','0');svg.setAttribute('height','0');
  svg.style.position='absolute';svg.setAttribute('aria-hidden','true');
  const defs=document.createElementNS(ns,'defs');
  const clip=document.createElementNS(ns,'clipPath');
  clip.id='playing-segments';clip.setAttribute('clipPathUnits','userSpaceOnUse');
  const initial=[9,15,7,13,0,10,1,11];
  const segments=initial.map((y,i)=>{
    const rect=document.createElementNS(ns,'rect');
    rect.setAttribute('x',String(i*48));rect.setAttribute('y',String(y));
    rect.setAttribute('width','49');
    rect.setAttribute('height','110');rect.setAttribute('rx','18');
    clip.append(rect);return rect;
  });
  defs.append(clip);svg.append(defs);art.before(svg);
  art.classList.add('equalizer-ready');
  const glow=document.createElementNS(ns,'svg');
  glow.setAttribute('viewBox','0 0 385 95');glow.setAttribute('class','segment-inner-shadow');
  glow.setAttribute('aria-hidden','true');
  glow.innerHTML=`<defs><clipPath id="strip-bottom"><path d="M0 0H385V46C385 73.06 363.06 95 336 95H49C21.94 95 0 73.06 0 46Z"/></clipPath><filter id="strip-inset" x="0" y="0" width="385" height="95" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="5" result="blur"/><feComposite in="blur" in2="SourceAlpha" operator="arithmetic" k2="-1" k3="1"/><feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .38 0"/></filter></defs><g filter="url(#strip-inset)"><g clip-path="url(#strip-bottom)"></g></g>`;
  const shape=glow.querySelector('g[clip-path]');
  const shadowSegments=segments.map(rect=>{const copy=rect.cloneNode();shape.append(copy);return copy;});
  art.after(glow);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let elapsed=0,last=null;
  // Short clustered attacks and softer releases, separated by quiet beats.
  // This is a visual playback indicator, not an audio analyser.
  const beats=[
    [0.00,2.0,1.6,0.85],[0.24,4.2,1.2,1.0],
    [0.63,1.1,.7,.58],[0.95,5.4,1.3,.74],
    [1.29,2.3,1.1,1.0],[1.54,4.8,.65,.57],
    [2.04,6.0,.65,1.0],[2.30,3.8,1.7,.62],
    [2.67,1.8,1.2,.83],[3.13,4.5,1.1,.88],
    [3.46,.8,.7,.65],[3.72,5.6,1.2,.76]
  ];
  const levels=initial.map(y=>1-y/15);
  const cycle=4.4;
  function targetLevel(time,i){
    let level=.035;
    for(const [start,center,width,power] of beats){
      const age=(time-start+cycle)%cycle;
      const attack=.065;
      const envelope=age<attack ? Math.sin(age/attack*Math.PI/2) : Math.exp(-(age-attack)/.17);
      const spatial=Math.exp(-.5*((i-center)/width)**2);
      level+=power*envelope*spatial;
    }
    return Math.min(1,level);
  }
  function frame(now){
    const dt=last===null?0:Math.min(now-last,50);last=now;
    if(!document.hidden && !reduced.matches && play.getAttribute('aria-pressed')==='true'){
      elapsed+=dt;
      segments.forEach((rect,i)=>{
        const target=targetLevel(elapsed/1000,i);
        const response=target>levels[i]?35:12;
        levels[i]+=(target-levels[i])*(1-Math.exp(-dt/1000*response));
        const y=15*(1-levels[i]);
        rect.setAttribute('y',y.toFixed(3));
        shadowSegments[i].setAttribute('y',y.toFixed(3));
      });
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
