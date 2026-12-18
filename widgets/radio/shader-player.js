/* Native WebGPU host for the unchanged Figma Moving blobs setup/render functions.
   The original pre-effect texture replaces DOM capture; no HTML-in-Canvas needed. */
async function runFigmaShader(config) {
  'use strict';
  const canvas = typeof config.canvas === 'string' ? document.querySelector(config.canvas) : config.canvas;
  const fallback = typeof config.fallback === 'string' ? document.querySelector(config.fallback) : config.fallback;
  const status = document.querySelector('.status');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const params = Object.freeze({
    threshold: 59.29999923706055, strength: 100, chromaticAberration: 0,
    detail: 0, shadow: 0, mode: config.mode, speed: 85.30000305175781,
    region: 'Whole Area', softness: 82, scale: 199, ...config.params
  });
  const loopMs = (90 - params.speed / 100 * 78) * 1000;
  let device, input, frame, request = 0, failed = false, disposed = false;
  canvas.disposeShader = () => { disposed=true; cancelAnimationFrame(request); if(device) device.destroy(); };
  let elapsed = 0, previousTime = null;
  function fallbackToStill(reason) {
    if(disposed) return;
    failed = true;
    cancelAnimationFrame(request);
    canvas.hidden = true;
    fallback.hidden = false;
    canvas.dataset.shaderState = 'unavailable';
    if(!config.quiet) status.textContent = 'Часть эффектов статична · WebGPU недоступен';
    console.warn('Figma shader unavailable:', reason);
  }
  try {
    if (!navigator.gpu) throw new Error('WebGPU is unavailable in this browser/context.');
    const adapter = await navigator.gpu.requestAdapter({powerPreference:'low-power'});
    if (!adapter) throw new Error('No WebGPU adapter.');
    device = await adapter.requestDevice();
    if(disposed){device.destroy();return;}
    device.addEventListener('uncapturederror', e => fallbackToStill(e.error.message));
    device.lost.then(info => fallbackToStill(info.message || 'GPU device lost.'));
    const context = canvas.getContext('webgpu');
    if (!context) throw new Error('Cannot create WebGPU canvas.');
    const format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({device,format,alphaMode:'premultiplied'});
    const image = new Image();
    image.src = config.source;
    await image.decode();
    const raster = document.createElement('canvas');
    raster.width = canvas.width; raster.height = canvas.height;
    raster.getContext('2d').drawImage(image,0,0,raster.width,raster.height);
    function addPlayerGrain(){
      if(!canvas.classList.contains('progress-live') && config.source!==window.ShadowlessInitial && !config.grain)return;
      // Same 2x resolution, seed and amplitude as station texture generation.
      const ctx=raster.getContext('2d'),grain=ctx.getImageData(0,0,raster.width,raster.height);
      let seed=7036;
      for(let j=0;j<grain.data.length;j+=4){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const n=(seed/4294967296-.5)*28;
        for(let k=0;k<3;k++)grain.data[j+k]=Math.max(0,Math.min(255,grain.data[j+k]+n));
      }
      ctx.putImageData(grain,0,0);
    }
    // Broad, feathered inset lighting in the source texture, before shader and lettering.
    if(!canvas.classList.contains('progress-live') && !window.hideInnerShadows){
      const inset=new Image();
      inset.src='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="586" height="586" viewBox="0 0 586 586"><defs><filter id="inset" x="0" y="0" width="586" height="586" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="42" result="blur"/><feComposite in="SourceAlpha" in2="blur" operator="out" result="edge"/><feFlood flood-color="#fff4c5" flood-opacity=".85"/><feComposite in2="edge" operator="in"/></filter></defs><rect width="586" height="586" rx="142" filter="url(#inset)"/></svg>`);
      await inset.decode();
      raster.getContext('2d').drawImage(inset,0,0,raster.width,raster.height);
    }
    addPlayerGrain();
    // A clean vector label doubles as the exclusion mask for fine film grain.
    const textMask = document.createElement('canvas');
    textMask.width=raster.width; textMask.height=raster.height;
    textMask.getContext('2d').clearRect(0,0,textMask.width,textMask.height);
    if(config.frequency && window.FrequencyArtwork){
      const label = new Image();
      if(config.frequency && config.frequency!=='103.9'){
        await document.fonts.load('500 64px Kodchasan');
        const lettering=document.createElement('canvas');lettering.width=lettering.height=584;
        const l=lettering.getContext('2d');l.scale(2,2);l.fillStyle='white';l.font='500 64px Kodchasan';
        l.save();l.translate(27,182);l.rotate(-Math.PI/4);l.fillText(config.frequency,0,0);l.restore();
        l.save();l.translate(159,70);l.rotate(Math.PI/4);l.fillText('mhz',0,0);l.restore();
        label.src=lettering.toDataURL();
      }else label.src=window.FrequencyArtwork;
      await label.decode();
      const m=textMask.getContext('2d');
      m.save(); m.translate(293,293); m.rotate(-Math.PI/4);
      m.drawImage(label,(47.055664-195)*2,(223.7578125-395.6758)*2,584,584);
      await document.fonts.load('500 16px Kodchasan');
      const subtitle=document.createElement('canvas');subtitle.width=subtitle.height=292;
      const sub=subtitle.getContext('2d');sub.scale(2,2);
      sub.font='500 16px Kodchasan';sub.fillStyle='white';sub.textAlign='center';
      const country=config.country || 'NEW ZEALAND', spacing=1.1;
      const widths=[...country].map(char=>sub.measureText(char).width);
      const total=widths.reduce((a,b)=>a+b,0)+spacing*(widths.length-1);
      // Rounded chevron baseline: diagonal sides follow the diamond, with a smooth crown.
      const path=[{x:0,y:80,length:0}];
      function point(x,y){const prev=path[path.length-1];path.push({x,y,length:prev.length+Math.hypot(x-prev.x,y-prev.y)});}
      point(49,31);
      for(let i=1;i<=100;i++){
        const t=i/100,q=1-t;
        point(q*q*49+2*q*t*73+t*t*97,q*q*31+2*q*t*7+t*t*31);
      }
      point(146,80);
      let distance=(path[path.length-1].length-total)/2;
      [...country].forEach((char,i)=>{
        const at=distance+widths[i]/2;
        const j=path.findIndex((p,i)=>i>0 && p.length>=at);
        const end=path[j<0?path.length-1:j],start=path[j<0?path.length-2:j-1];
        const t=(at-start.length)/(end.length-start.length);
        sub.save();sub.translate(start.x+(end.x-start.x)*t,start.y+(end.y-start.y)*t);
        sub.rotate(Math.atan2(end.y-start.y,end.x-start.x));sub.fillText(char,0,0);sub.restore();
        distance+=widths[i]+spacing;
      });
      m.drawImage(subtitle,(123.016-195)*2,(317.219-395.6758)*2,292,292);
      m.restore();
      raster.getContext('2d').drawImage(textMask,0,0);
    }
    const grainMask=device.createTexture({size:[raster.width,raster.height,1],format:'rgba8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});
    device.queue.copyExternalImageToTexture({source:textMask},{texture:grainMask},[raster.width,raster.height]);
    const bitmap = await createImageBitmap(raster);
    input = device.createTexture({
      size:[canvas.width,canvas.height,1],format:'rgba8unorm',
      usage:GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT
    });
    device.queue.copyExternalImageToTexture(
      {source:bitmap},{texture:input,premultipliedAlpha:true},[canvas.width,canvas.height]
    );
    bitmap.close();
    frame = {state:{},grainMask,params,input,time:0,renderScale:2,inputPadding:0,outputPadding:0};
    let colorTransition=null,paramTransition=null;
    const duration=420;
    canvas.setShaderSource = async (source,initial=false) => {
      const art=new Image();art.src=initial?window.PlayerInitialGradient:source;await art.decode();
      if(disposed)return;
      const before=document.createElement('canvas');before.width=raster.width;before.height=raster.height;
      before.getContext('2d').drawImage(raster,0,0);
      const paint=raster.getContext('2d');paint.clearRect(0,0,raster.width,raster.height);
      paint.drawImage(art,0,0,raster.width,raster.height);addPlayerGrain();
      const after=document.createElement('canvas');after.width=raster.width;after.height=raster.height;
      after.getContext('2d').drawImage(raster,0,0);
      fallback.src=raster.toDataURL();
      colorTransition={before,after,start:performance.now(),duration:initial||reducedMotion.matches?0:duration};
    };
    canvas.setShaderParams = (next) => {
      const target={...params,...next,edgeMix:next.region==='Edges Only'?1:0};
      const from={...frame.params,edgeMix:frame.params.edgeMix??(frame.params.region==='Edges Only'?1:0)};
      paramTransition={from,target,start:performance.now()};
      canvas.dataset.loopSeconds=String(90-target.speed/100*78);
    };
    device.pushErrorScope('validation');
    config.shader.setup(device,frame);
    const errors = await Promise.all(['vertexModule','fieldModule','compositeModule','shadowModule'].map(async key => {
      const info = await frame.state[key].getCompilationInfo();
      return info.messages.filter(m=>m.type==='error').map(m=>`${key}: ${m.message}`);
    }));
    if(errors.flat().length) throw new Error(errors.flat().join('\n'));
    function draw(time) {
      const now=performance.now();
      if(colorTransition){
        const t=colorTransition.duration?Math.min(1,(now-colorTransition.start)/colorTransition.duration):1;
        const mix=t*t*(3-2*t),paint=raster.getContext('2d');
        paint.globalAlpha=1;paint.clearRect(0,0,raster.width,raster.height);
        paint.drawImage(colorTransition.before,0,0);paint.globalAlpha=mix;
        paint.drawImage(colorTransition.after,0,0);paint.globalAlpha=1;
        device.queue.copyExternalImageToTexture({source:raster},{texture:input,premultipliedAlpha:true},[raster.width,raster.height]);
        if(t===1)colorTransition=null;
      }
      if(paramTransition){
        const t=reducedMotion.matches?1:Math.min(1,(now-paramTransition.start)/duration),mix=t*t*(3-2*t);
        frame.params={...paramTransition.target};
        for(const key of Object.keys(paramTransition.target)){
          if(typeof paramTransition.target[key]==='number' && typeof paramTransition.from[key]==='number')
            frame.params[key]=paramTransition.from[key]+(paramTransition.target[key]-paramTransition.from[key])*mix;
        }
        if(t===1)paramTransition=null;
      }
      frame.time = time;
      frame.output = context.getCurrentTexture();
      config.shader.render(device,frame);
    }
    draw(0);
    const validationError = await device.popErrorScope();
    if(validationError) throw validationError;
    await device.queue.onSubmittedWorkDone();
    if(failed || disposed) return;
    fallback.hidden = true;
    canvas.hidden = false;
    canvas.dataset.shaderState = 'ready';
    canvas.dataset.loopSeconds = String(loopMs/1000);
    if(!config.quiet) status.textContent = 'Живой эффект · демо без аудиопотока';
    function tick(now) {
      if(failed || disposed) return;
      if(previousTime !== null) elapsed += now-previousTime;
      previousTime = now;
      // Figma maps time to a closed 4D noise orbit via cos/sin, including the seam.
      draw(elapsed);
      request = requestAnimationFrame(tick);
    }
    function resume() {
      cancelAnimationFrame(request);
      previousTime = null;
      if(!failed && !disposed && !document.hidden && !reducedMotion.matches) request=requestAnimationFrame(tick);
    }
    const previousDispose = canvas.disposeShader;
    canvas.disposeShader = () => { document.removeEventListener('visibilitychange',resume); reducedMotion.removeEventListener('change',resume); previousDispose(); };
    document.addEventListener('visibilitychange',resume);
    reducedMotion.addEventListener('change',resume);
    const onPageHide=()=>canvas.disposeShader();
    const disposeBeforePageHide=canvas.disposeShader;
    canvas.disposeShader=()=>{removeEventListener('pagehide',onPageHide);disposeBeforePageHide();};
    addEventListener('pagehide',onPageHide,{once:true});
    resume();
  } catch(error) { fallbackToStill(error); }
 }

window.playerShaderReady=runFigmaShader({canvas:'.progress-live',fallback:'.progress',mode:'Invert',source:window.PlayerInitialGradient,shader:window.FigmaMovingBlobs,params:{patternZoom:4}});
window.syncPlayerShader=async (overrides={},source,initial=false)=>{
  await window.playerShaderReady;
  const playerCanvas=document.querySelector('.progress-live');
  if(source)await playerCanvas.setShaderSource?.(source,initial);
  playerCanvas.setShaderParams?.({
    mode:'Invert',threshold:59.29999923706055,strength:100,chromaticAberration:0,
    detail:0,shadow:0,speed:85.30000305175781,region:'Whole Area',softness:82,scale:199,
    ...overrides,patternZoom:4
  });
};
