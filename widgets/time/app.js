(() => {
  'use strict';
  // Deliberately fixed concept values, matching the supplied Figma screens.
  const periods = [
    {name:'1 day', passed:16, total:24, unit:'hours', count:24, color:'#f43fa8'},
    {name:'1 month', passed:27, total:31, unit:'days', count:31, color:'#53aa65'},
    {name:'1 year', passed:65, total:365, unit:'days', count:365, color:'#1a74ec'},
    {name:'all life', passed:27, total:9999, unit:'years', count:27, color:'#fb4a16'}
  ];
  const palette=['#f760b4','#f43fa8','#f992c5','#78c79d','#53aa65','#305e46','#1769de','#0d51b9','#425c86','#fb4a16','#bc270b','#ba9600','#c70091'];
  const screen=document.querySelector('#screen'),canvas=document.querySelector('#balls');
  const buttons=[...document.querySelectorAll('[data-period]')],indicator=document.querySelector('.indicator');
  let selectedBall=null;
  function shapePoints(b){
    const r=b.r;let points;
    if(b.kind===0)points=Array.from({length:16},(_,i)=>[r*Math.cos(i*Math.PI/8),r*Math.sin(i*Math.PI/8)]);
    else if(b.kind===1)points=[[-r,-r],[r,-r],[r,r],[-r,r]];
    else if(b.kind===2)points=[[0,-r],[Math.sqrt(3)*r/2,r/2],[-Math.sqrt(3)*r/2,r/2]];
    else if(b.kind===3)points=[[0,-r],[r,0],[0,r],[-r,0]];
    else points=[[-r*.5,-r],[r*.5,-r],[r,0],[r*.5,r],[-r*.5,r],[-r,0]];
    const c=Math.cos(b.angle||0),s=Math.sin(b.angle||0);return points.map(([x,y])=>[x*c-y*s,x*s+y*c]);
  }
  function paintObject(ctx,b,h,color,alpha=1){
    ctx.save();ctx.globalAlpha=alpha;ctx.translate(b.x,h-b.y);ctx.rotate(b.angle||0);
    ctx.fillStyle=color;ctx.beginPath();
    if(b.cornerRadius!==undefined)ctx.roundRect(-b.r,-b.r,2*b.r,2*b.r,Math.max(0,Math.min(b.r,b.cornerRadius)));
    else if(b.kind===0)ctx.arc(0,0,b.r,0,Math.PI*2);
    else{shapePoints({...b,angle:0}).forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath()}
    ctx.fill();ctx.restore();
  }
  function svgObject(b,h,color=b.color){
    const node=document.createElementNS('http://www.w3.org/2000/svg',b.kind===0?'circle':'polygon');
    if(b.kind===0){node.setAttribute('cx',b.x);node.setAttribute('cy',h-b.y);node.setAttribute('r',b.r)}
    else node.setAttribute('points',shapePoints(b).map(([x,y])=>`${b.x+x},${h-b.y+y}`).join(' '));
    node.setAttribute('fill',color);return node;
  }
  const detail=document.createElement('div');detail.className='ball-detail';detail.hidden=true;detail.setAttribute('role','status');
  screen.appendChild(detail);
  const selectionShape=document.createElementNS('http://www.w3.org/2000/svg','svg');selectionShape.classList.add('selection-shape');selectionShape.hidden=true;screen.appendChild(selectionShape);
  let selected=0,balls=[],pilePeriod=null,pileWidth=0,pointer=null,wheelSum=0,wheelTime=0,ignoreClickUntil=0;
  function random(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
  const packingCache=new Map();
  function pack(width,height,count){
    const cacheKey=`${width}:${height}:${count}:${selected}`;
    if(packingCache.has(cacheKey))return packingCache.get(cacheKey);
    const targetHeight=Math.min(height*.58,height-290);
    const gap=.65;
    function layout(cols){
      const r=(width-gap*(cols-1))/(2*cols),step=2*r+gap;
      const candidates=[];
      const rows=Math.ceil(count/cols)+Math.ceil(width/step);
      for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
        const x=r+col*step,y=r+row*step;
        const side=(x-width/2)/(width/2);
        candidates.push({x,y,r,score:y+width*.28*side*side});
      }
      candidates.sort((a,b)=>a.score-b.score||a.x-b.x);
      return candidates.slice(0,count);
    }
    // Choose all preceding sizes together: fitting to the side edges must
    // never collapse two different periods to the same disk diameter.
    let best=[],minimumColumns=3;
    const counts=[...new Set([...periods.map(p=>p.count),count])].sort((a,b)=>a-b);
    for(const periodCount of counts){
      if(periodCount>count)break;
      const originalCount=count;count=periodCount;
      let error=Infinity,chosenColumns=minimumColumns;
      for(let cols=minimumColumns;cols<=Math.min(90,periodCount);cols++){
        const packed=layout(cols),top=Math.max(...packed.map(b=>b.y+b.r));
        if(Math.abs(top-targetHeight)<error){best=packed;error=Math.abs(top-targetHeight);chosenColumns=cols}
      }
      minimumColumns=chosenColumns+1;count=originalCount;
    }
    if(selected<2){
      const day=selected===0,cols=5,rows=day?5:7;
      const r=(width-gap*(cols-1))/(2*cols);
      const step=2*r+gap;
      const candidates=[];
      for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
        const x=r+col*step,y=r+row*step;
        const side=(x-width/2)/(width/2);
        candidates.push({x,y,r,gridCol:col,gridRow:row,score:y+width*.28*side*side});
      }
      candidates.sort((a,b)=>a.score-b.score||a.x-b.x);
      best=candidates.slice(0,count);
      const topRow=best.filter(b=>b.gridRow===rows-1);
      if(topRow.length>1&&topRow.length<cols){
        topRow.sort((a,b)=>a.x-b.x).forEach((b,i)=>{
          b.x=r+i*step;
          b.gridCol=i;
        });
      }
    }
    const rand=random(1947+selected*91);
    const colorFamilies=[palette.slice(0,3).concat(palette[12]),palette.slice(3,6),palette.slice(6,9),palette.slice(9,11),[palette[11]]];
    // Separate hue families across horizontal, vertical and diagonal neighbors.
    for(let i=colorFamilies.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[colorFamilies[i],colorFamilies[j]]=[colorFamilies[j],colorFamilies[i]]}
    // Cycle through every shade instead of randomly repeating a few colors.
    colorFamilies.forEach(family=>{
      for(let i=family.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[family[i],family[j]]=[family[j],family[i]]}
    });
    const familyUses=colorFamilies.map(()=>0);
    const result=best.map(b=>{
      const step=2*b.r+gap,col=b.gridCol??Math.round((b.x-b.r)/step),row=b.gridRow??Math.round((b.y-b.r)/step);
      const familyIndex=(col+2*row)%colorFamilies.length,family=colorFamilies[familyIndex];
      // A restrained mix of rigid tiles gives the pile two distinct silhouettes.
      return {...b,kind:(col+3*row)%4===0?1:0,angle:0,color:family[familyUses[familyIndex]++%family.length]};
    });
    if(packingCache.size>12)packingCache.clear();packingCache.set(cacheKey,result);
    return result;
  }

  const ballTransition=document.createElement('canvas');
  ballTransition.className='ball-transition-surface';ballTransition.setAttribute('aria-hidden','true');
  screen.appendChild(ballTransition);
  let ballAnimation=0,visibleBalls=null;
  function animateBallChange(before,after,w,h){
    cancelAnimationFrame(ballAnimation);
    const ratio=Math.min(3,window.devicePixelRatio||1);
    ballTransition.width=Math.round(w*ratio);ballTransition.height=Math.round(h*ratio);
    const ctx=ballTransition.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);
    const physics=window.Matter;
    if(!physics){ballTransition.style.display='none';canvas.style.visibility='';visibleBalls=null;return}
    const {Engine,Bodies,Body,Composite}=physics;
    const engine=Engine.create({positionIterations:4,velocityIterations:4,constraintIterations:2,enableSleeping:true});
    engine.gravity.y=1;engine.gravity.scale=.0013;
    const wall={isStatic:true,friction:.7,restitution:.12};
    Composite.add(engine.world,[
      Bodies.rectangle(-40,h/2,80,h*3,wall),
      Bodies.rectangle(w+40,h/2,80,h*3,wall),
      Bodies.rectangle(w/2,h+40,w+160,80,wall),
      Bodies.rectangle(w/2,-40,w+160,80,wall)
    ]);
    const rand=random(39517+selected*131+before.length*17+after.length);
    const clamp=t=>Math.max(0,Math.min(1,t));
    const smooth=t=>t*t*(3-2*t);
    const ordered=[...after];
    for(let i=ordered.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[ordered[i],ordered[j]]=[ordered[j],ordered[i]]}
    const top=after.length?Math.min(...after.map(ball=>h-ball.y-ball.r)):h*.5;
    const radius=after[0]?.r||0;
    const emitter={x:w/2,y:Math.min(h-radius*2,Math.max(radius*2,top+radius*1.7))};
    const moving=[];
    const lead=after.length?75:0;
    const bursty=after.length>100;
    const emitDuration=bursty?1500:after.length*60;
    const birthEvents=[];
    if(bursty){
      let tick=0,count=0;
      while(count<ordered.length){
        tick+=30+rand()*85;
        const burst=7+Math.floor(rand()*22),heading=rand()*Math.PI*2;
        const lateral=(rand()-.5)*Math.min(36,radius*3.5);
        for(let i=0;i<burst&&count<ordered.length;i++,count++)
          birthEvents.push({time:tick+rand()*18,heading:heading+(rand()-.5)*.75,lateral});
      }
      const span=Math.max(...birthEvents.map(event=>event.time));
      birthEvents.sort((a,b)=>a.time-b.time);
      birthEvents.forEach(event=>{event.time=lead+event.time/span*emitDuration});
    }else ordered.forEach((_,i)=>birthEvents.push({time:lead+(i+1)/ordered.length*emitDuration,lateral:0}));
    const minDuration=after.length?lead+emitDuration+(bursty?650:480):180;
    const maxDuration=after.length?lead+emitDuration+(bursty?1550:1200):180;
    const clearTime=after.length?165:180;
    const spawn=(target,event)=>{
      const spread=Math.min(bursty?24:12,target.r*(bursty?2:.65));
      const x=emitter.x+event.lateral+(rand()-.5)*spread,y=emitter.y+(rand()-.5)*spread;
      const options={restitution:target.kind===0?.22:.16,friction:.32,frictionStatic:.65,frictionAir:bursty?.028:.024,density:.001};
      const body=target.kind===0?Bodies.circle(x,y,target.r,options):Bodies.rectangle(x,y,target.r*2,target.r*2,options);
      Body.setAngle(body,(rand()-.5)*.65);
      if(bursty){
        const speed=2+rand()*4.4;
        Body.setVelocity(body,{x:Math.cos(event.heading)*speed,y:Math.sin(event.heading)*speed-.5});
      }else Body.setVelocity(body,{x:(rand()-.5)*3.8,y:rand()*1.5});
      Body.setAngularVelocity(body,(rand()-.5)*.07);
      Composite.add(engine.world,body);moving.push({body,target,priorX:body.position.x,priorY:body.position.y,priorAngle:body.angle});
    };
    ballTransition.style.display='block';canvas.style.visibility='hidden';
    const start=performance.now(),step=1000/60;
    let lastNow=start,accumulator=0;
    const frame=now=>{
      const elapsed=Math.max(0,now-start);
      while(moving.length<ordered.length&&elapsed>=birthEvents[moving.length].time)
        spawn(ordered[moving.length],birthEvents[moving.length]);
      const delta=Math.min(50,Math.max(0,now-lastNow));lastNow=now;accumulator+=delta;
      let updates=0;
      while(accumulator>=step&&updates++<3){
        for(const item of moving){item.priorX=item.body.position.x;item.priorY=item.body.position.y;item.priorAngle=item.body.angle}
        Engine.update(engine,step);accumulator-=step;
      }
      ctx.clearRect(0,0,w,h);visibleBalls=[];
      if(elapsed<clearTime)before.forEach(ball=>{
        const u=clamp(elapsed/clearTime),e=smooth(u),alpha=(1-u)*(1-u);
        const item={...ball,x:ball.x+(emitter.x-ball.x)*e*.12,
          y:ball.y+(h-emitter.y-ball.y)*e*.12,r:ball.r*(1-.15*e)};
        paintObject(ctx,item,h,item.color,alpha);
        if(alpha>.08)visibleBalls.push(item);
      });
      const blend=clamp(accumulator/step);
      moving.forEach(({body,target,priorX,priorY,priorAngle})=>{
        const item={x:priorX+(body.position.x-priorX)*blend,
          y:h-(priorY+(body.position.y-priorY)*blend),r:target.r,
          angle:priorAngle+(body.angle-priorAngle)*blend,kind:target.kind,color:target.color};
        paintObject(ctx,item,h,item.color);visibleBalls.push(item);
      });
      const atRest=moving.length===ordered.length&&moving.every(({body})=>
        body.isSleeping||(body.speed<.18&&body.angularSpeed<.012));
      if(elapsed<maxDuration&&(elapsed<minDuration||!atRest))ballAnimation=requestAnimationFrame(frame);
      else{
        if(after.length){
          balls=visibleBalls.map(ball=>({...ball})).sort((a,b)=>a.y-b.y||a.x-b.x);
          const fragment=document.createDocumentFragment();
          balls.forEach((ball,index)=>{const node=svgObject(ball,h);node.dataset.ballIndex=index;fragment.appendChild(node)});
          canvas.replaceChildren(fragment);
        }
        pilePeriod=selected;pileWidth=w;
        ballTransition.style.display='none';canvas.style.visibility='';visibleBalls=null;ballAnimation=0;
      }
    };
    frame(start);
  }

  function draw(animate=false,direction=0){
    const w=screen.clientWidth,h=screen.clientHeight;
    const before=(visibleBalls||balls).filter(ball=>ball.r>.5).map(ball=>({...ball}));
    canvas.style.setProperty('--color-duration',selected===3?'140ms':selected===2?'180ms':'220ms');
    canvas.setAttribute('viewBox',`0 0 ${w} ${h}`);
    const keepPile=!animate&&!visibleBalls&&pilePeriod===selected&&balls.length&&pileWidth;
    balls=selected===3?[]:keepPile?balls.map(ball=>{
      const scale=w/pileWidth;
      return {...ball,x:ball.x*scale,y:ball.y*scale,r:ball.r*scale};
    }):pack(w,h,periods[selected].count);
    pileWidth=w;
    const fragment=document.createDocumentFragment();
    for(const b of balls){const object=svgObject(b,h);object.dataset.ballIndex=fragment.childNodes.length;fragment.appendChild(object)}
    canvas.replaceChildren(fragment);
    clearBall();
    canvas.dataset.count=balls.length;canvas.dataset.radius=balls.length?balls[0].r.toFixed(2):'0';
    canvas.getAnimations().forEach(animation=>animation.cancel());
    if(animate&&(before.length||balls.length)&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)animateBallChange(before,balls,w,h);
    else{cancelAnimationFrame(ballAnimation);ballTransition.style.display='none';canvas.style.visibility='';visibleBalls=null}
  }

  function clearBall(){
    [detail,...detail.querySelectorAll('.detail-title,.detail-line,.detail-letter')].forEach(element=>element.getAnimations().forEach(animation=>animation.cancel()));
    canvas.querySelectorAll('[data-ball-index]').forEach(circle=>{
      circle.style.removeProperty('--wave-delay');
    });
    selectedBall=null;detail.hidden=true;selectionShape.style.display='none';canvas.classList.remove('has-selection');
    canvas.querySelector('.is-selected')?.classList.remove('is-selected');
  }
  const messages={
    future:[
      ['Leave one minute unclaimed.','See what finds it.'],
      ['Let the map be incomplete.','Take one honest detour.'],
      ['Ask the wrong question.','It may open a better one.'],
      ['Change a tiny ritual.','Watch the room change too.'],
      ['Keep a thought unfinished.','Let it surprise you later.'],
      ['Give silence a task.','See what it reveals.'],
      ['Look at a familiar thing.','Pretend you just arrived.'],
      ['Do one thing off-script.','Keep the reason to yourself.'],
      ['Let a strange idea stay.','It may grow a use.'],
      ['Follow a small curiosity.','Ignore the sensible route.'],
      ['Leave a door unlatched.','Something new may enter.'],
      ['Name what feels unfinished.','Then leave it room.'],
      ['Spend attention, not time.','On a detail you love.'],
      ['Take the longer view once.','The answer may change.'],
      ['Invite one interruption.','Let it rewrite the hour.'],
      ['Make space for a maybe.','Certainty can wait.'],
      ['Find a new vantage point.','Even if you only turn.'],
      ['Keep one promise small.','So you can keep it.']
    ],
    past:[
      ['The quiet parts counted.','They held the day together.'],
      ['Not every turn was loud.','Some paths shifted anyway.'],
      ['What seemed ordinary','may be the lasting part.'],
      ['A pause left its shape.','You may notice it later.'],
      ['This time was lived,','not merely measured.'],
      ['Some meaning arrives late.','Let it take its time.'],
      ['Even a detour belonged.','It changed the route.'],
      ['The day kept its secrets.','You kept yours too.'],
      ['A small choice still echoes.','Listen without hurry.'],
      ['Nothing had to be grand.','Being there was enough.'],
      ['The unfinished matters.','It may still be growing.'],
      ['You cannot replay it.','You can carry its lesson.'],
      ['The ordinary left a mark.','Look for it someday.'],
      ['An answer did not arrive.','The question still grew.'],
      ['You made a shape in time.','Even if no one saw.'],
      ['The day was not a verdict.','It was a passage.'],
      ['What you did not notice','was still part of it.'],
      ['It passed without asking.','It still belongs to you.']
    ]
  };
  const messageQueues={future:[],past:[]},lastMessage={future:-1,past:-1};
  let detailAnimationRound=0;
  function nextMessage(kind){
    if(!messageQueues[kind].length){
      const queue=messages[kind].map((_,index)=>index);
      for(let i=queue.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[queue[i],queue[j]]=[queue[j],queue[i]]}
      if(queue.length>1&&queue.at(-1)===lastMessage[kind]){const end=queue.length-1;[queue[end],queue[end-1]]=[queue[end-1],queue[end]]}
      messageQueues[kind]=queue;
    }
    const index=messageQueues[kind].pop();lastMessage[kind]=index;
    return messages[kind][index];
  }
  function wrapDetailText(text,maxWidth,fontWeight){
    const probe=document.createElement('canvas').getContext('2d');
    probe.font=`${fontWeight} 36px "Overpass Mono"`;
    const fits=line=>probe.measureText(line.toUpperCase()).width-5.04*Math.max(0,line.length-1)+15<=maxWidth;
    const lines=[];let current='';
    for(const word of text.split(' ')){
      const next=current?`${current} ${word}`:word;
      if(current&&!fits(next)){lines.push(current);current=word}else current=next;
    }
    if(current)lines.push(current);
    return lines;
  }
  function pickBall(index){
    if(index===selectedBall){clearBall();return}
    canvas.getAnimations().forEach(animation=>animation.cancel());
    canvas.querySelectorAll('g').forEach(group=>group.getAnimations().forEach(animation=>animation.cancel()));
    clearBall();selectedBall=index;const b=balls[index];
    const number=index+1;
    const label=selected===0?'Hour':selected===3?'Year':'Day';
    const isFuture=number>periods[selected].passed;
    const message=nextMessage(isFuture?'future':'past');
    const titleText=`${label} ${number}#`;
    const bodyText=[`This ${label.toLowerCase()} ${isFuture?'is still ahead.':'has passed.'}`,...message];
    detail.setAttribute('aria-label',`${titleText} ${bodyText.join(' ')}`);
    const channels=[1,3,5].map(position=>parseInt(b.color.slice(position,position+2),16)/255);
    const luminance=channels.reduce((sum,channel,i)=>sum+[.2126,.7152,.0722][i]*(channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4),0);
    detail.style.setProperty('--selection-color',b.color);
    detail.style.setProperty('--selection-text',luminance>.18?'#0e0e0d':'#fff');
    const fontWeight=selected===2?300:450;
    detail.style.setProperty('--detail-weight',fontWeight);
    const maxLineWidth=screen.clientWidth-16;
    const rows=[{text:titleText,title:true},...wrapDetailText(bodyText.join(' '),maxLineWidth,fontWeight).map(line=>({text:line,title:false}))];
    const elements=rows.map(({text,title})=>{
      const element=document.createElement('p');element.className=title?'detail-title':'detail-line';
      const content=document.createElement('span');content.className='detail-text';
      const words=text.toLowerCase().split(' ');
      words.forEach((word,wordIndex)=>{
        if(wordIndex)content.appendChild(document.createTextNode(' '));
        const wrapper=document.createElement('span');wrapper.style.whiteSpace='nowrap';
        if(wordIndex&&words[wordIndex-1].endsWith('.'))wrapper.classList.add('detail-sentence-next');
        [...word].forEach(char=>{
          const letter=document.createElement('span');letter.className='detail-letter';letter.textContent=char;
          letter.style.display='inline-block';wrapper.appendChild(letter);
        });content.appendChild(wrapper);
      });
      element.replaceChildren(content);
      return element;
    });
    detail.replaceChildren(...elements);
    const w=screen.clientWidth,h=screen.clientHeight;
    const cy=h-b.y;
    detail.hidden=false;detail.style.visibility='hidden';detail.style.left='0px';detail.style.top='0px';
    const detailWidth=detail.offsetWidth,detailHeight=detail.offsetHeight;
    const fitsRight=b.x+b.r+detailWidth<=w-8,fitsLeft=b.x-b.r-detailWidth>=8;
    const left=fitsRight?b.x+b.r:fitsLeft?b.x-b.r-detailWidth:b.x<w/2?w-detailWidth-8:8;
    const aboveSpace=cy-b.r-265,belowSpace=h-cy-b.r-8;
    const above=detailHeight<=aboveSpace||aboveSpace>=belowSpace;
    const top=Math.max(70,Math.min(h-detailHeight-8,above?cy-b.r-detailHeight+2:cy+b.r-2));
    detail.style.left=left+'px';detail.style.top=top+'px';detail.style.visibility='visible';
    selectionShape.setAttribute('viewBox',`0 0 ${w} ${h}`);selectionShape.style.display='block';
    const disk=svgObject(b,h);
    selectionShape.replaceChildren(disk);
    const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scatter=random(8817+detailAnimationRound++*97);
    elements.forEach((element,row)=>{
      // The label backgrounds keep their original short, whole-block entrance.
      element.animate([
        {opacity:0,filter:'blur(3px)',transform:'translateY(4px)'},
        {opacity:1,filter:'blur(0)',transform:'translateY(0)'}
      ],{duration:reducedMotion?0:220,delay:reducedMotion?0:row*30,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'});
      // Only the letters assemble from separate pieces, as in the original detail animation.
      element.querySelectorAll('.detail-letter').forEach(letter=>{
        const dx=(scatter()-.5)*140,dy=(scatter()-.5)*90;
        const rotation=(scatter()-.5)*130;
        letter.animate([
          {transform:`translate(${dx}px,${dy}px) rotate(${rotation}deg) scale(.55)`,opacity:0},
          {transform:`translate(${dx*.85}px,${dy*.85}px) rotate(${rotation*.8}deg) scale(.7)`,opacity:.8,offset:.18},
          {transform:'translate(0,0) rotate(0deg) scale(1)',opacity:1}
        ],{duration:reducedMotion?0:320+scatter()*20,delay:reducedMotion?0:row*20+scatter()*12,easing:'cubic-bezier(.4,0,.2,1)',fill:'both'});
      });
    });
    canvas.querySelectorAll('[data-ball-index]').forEach((circle,i)=>{
      const point=balls[i],distance=Math.hypot(point.x-b.x,point.y-b.y);
      const edge=Math.max(0,Math.min(point.x-point.r,w-point.x-point.r,point.y-point.r,h-point.y-point.r));
      circle.style.setProperty('--wave-delay',`${i===index?0:Math.round(180*edge/(edge+distance||1))}ms`);
    });
    canvas.classList.add('has-selection');
    canvas.querySelector(`[data-ball-index="${index}"]`).classList.add('is-selected');
    detail.hidden=false;
  }
  function tapAt(clientX,clientY){
    const rect=screen.getBoundingClientRect();
    const x=(clientX-rect.left)*screen.clientWidth/rect.width;
    const y=screen.clientHeight-(clientY-rect.top)*screen.clientHeight/rect.height;
    const index=balls.findIndex(b=>{
      if(b.kind===0)return Math.hypot(x-b.x,y-b.y)<=b.r;
      const dx=x-b.x,dy=b.y-y,c=Math.cos(b.angle||0),s=Math.sin(b.angle||0);
      return Math.abs(dx*c+dy*s)<=b.r&&Math.abs(-dx*s+dy*c)<=b.r;
    });
    if(index>=0)pickBall(index);else clearBall();
  }
  const values=document.querySelector('.values');
  const layers=new Set();
  let motionSerial=0;
  let finishMorph=null;
  function makeValues(p,index){
    const layer=document.createElement('div');layer.className='value-layer';
    [String(p.passed)+'/',index===3?'error':String(p.total),p.unit].forEach((text,row)=>{
      const line=document.createElement('div');line.className=['passed','total','unit'][row];
      [...text].forEach((char,i)=>{const span=document.createElement('span');span.className='glyph';span.textContent=char;
        if(row===0)span.style.color=p.color;
        span.dataset.order=i;span.dataset.row=row;line.appendChild(span);
      });layer.appendChild(line);
    });return layer;
  }
  function transition(p,index,direction,initial){
    finishMorph?.();
    const serial=++motionSerial;
    const source=[...layers].at(-1);
    const next=makeValues(p,index);values.appendChild(next);layers.add(next);
    if(initial||!source)return;
    source.setAttribute('aria-hidden','true');
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      source.remove();layers.delete(source);return;
    }
    const animations=[],jitter=random(2617+serial*37+index*71);
    [...source.children].forEach((line,row)=>{
      if(row===2){
        animations.push(line.animate([{opacity:1},{opacity:0}],
          {duration:145,easing:'ease-out',fill:'forwards'}));
        return;
      }
      [...line.children].forEach((glyph,i)=>{
        animations.push(glyph.animate([
          {opacity:1,transform:'translateY(0)'},
          {opacity:0,transform:'translateY(-12px)'}
        ],{duration:145,delay:i*12,easing:'cubic-bezier(.4,0,.8,.5)',fill:'forwards'}));
      });
    });
    [...next.children].forEach((line,row)=>{
      if(row===2){
        animations.push(line.animate([
          {opacity:0,transform:'translateY(8px)'},
          {opacity:1,transform:'translateY(0)'}
        ],{duration:280,delay:205,easing:'cubic-bezier(.2,.8,.25,1)',fill:'both'}));
        return;
      }
      [...line.children].forEach((glyph,i)=>{
        const delay=65+row*78+i*34+Math.round(jitter()*25);
        animations.push(glyph.animate([
          {opacity:0,transform:'translateY(16px)'},
          {opacity:1,transform:'translateY(0)'}
        ],{duration:250,delay,easing:'cubic-bezier(.18,.78,.24,1)',fill:'both'}));
      });
    });
    let closed=false;
    const cleanup=()=>{
      if(closed)return;
      closed=true;
      animations.forEach(animation=>animation.cancel());
      source.remove();layers.delete(source);
      if(finishMorph===cleanup)finishMorph=null;
    };
    finishMorph=cleanup;
    Promise.all(animations.map(animation=>animation.finished.catch(()=>{}))).then(()=>{
      if(serial===motionSerial)cleanup();
    });
  }
  const lifeMessage=document.querySelector('.life-message'),lifeLetters=[];
  lifeMessage.querySelectorAll('.life-line > span').forEach(word=>{
    const characters=[...word.textContent].map(character=>{
      const letter=document.createElement('span');
      letter.className='life-letter';letter.textContent=character;
      lifeLetters.push(letter);return letter;
    });
    word.replaceChildren(...characters);
  });
  let lifeAnimationRound=0;
  function animateLifeMessage(){
    const scatter=random(8817+lifeAnimationRound++*97);
    lifeLetters.forEach(letter=>{
      letter.getAnimations().forEach(animation=>animation.cancel());
      const dx=(scatter()-.5)*140,dy=(scatter()-.5)*90;
      const rotation=(scatter()-.5)*130;
      letter.animate([
        {transform:`translate(${dx}px,${dy}px) rotate(${rotation}deg) scale(.55)`,opacity:0},
        {transform:`translate(${dx*.85}px,${dy*.85}px) rotate(${rotation*.8}deg) scale(.7)`,opacity:.8,offset:.18},
        {transform:'translate(0,0) rotate(0deg) scale(1)',opacity:1}
      ],{duration:520+scatter()*40,delay:scatter()*25,easing:'cubic-bezier(.4,0,.2,1)',fill:'both'});
    });
  }
  buttons.forEach(button=>{const label=document.createElement('span');label.textContent=button.textContent;button.replaceChildren(label)});
  function select(index){
    index=Math.max(0,Math.min(periods.length-1,index));if(index===selected&&layers.size)return;
    const initial=layers.size===0,direction=index-selected;
    selected=index;const p=periods[index];
    if(initial)values.replaceChildren();
    transition(p,index,direction,initial);
    screen.classList.toggle('is-life',index===3);
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    indicator.style.top=(13+index*41)+'px';indicator.style.left=buttons[index].offsetWidth+'px';indicator.style.background=p.color;
    canvas.setAttribute('aria-label',index===3?'':`${p.count} objects, one for each of the ${p.total} ${p.unit}`);
    if(index===3)canvas.setAttribute('aria-hidden','true');else canvas.removeAttribute('aria-hidden');
    draw(!initial,direction);
    if(index===3)animateLifeMessage();
    else lifeLetters.forEach(letter=>letter.getAnimations().forEach(animation=>animation.cancel()));
  }
  buttons.forEach((b,i)=>b.addEventListener('click',()=>{if(performance.now()>ignoreClickUntil)select(i)}));
  screen.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY};screen.setPointerCapture(e.pointerId)});
  screen.addEventListener('pointerup',e=>{if(!pointer||pointer.id!==e.pointerId)return;const dy=e.clientY-pointer.y,dx=e.clientX-pointer.x;pointer=null;if(Math.abs(dy)>38&&Math.abs(dy)>Math.abs(dx)*1.15){ignoreClickUntil=performance.now()+350;select(selected+(dy<0?1:-1))}else{const button=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-period]');if(button)select(Number(button.dataset.period));else tapAt(e.clientX,e.clientY)}});
  screen.addEventListener('pointercancel',()=>{pointer=null});
  screen.addEventListener('wheel',e=>{e.preventDefault();const now=performance.now();if(now-wheelTime<380)return;wheelSum+=e.deltaY;if(Math.abs(wheelSum)>35){select(selected+(wheelSum>0?1:-1));wheelSum=0;wheelTime=now}},{passive:false});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')clearBall();if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();select(selected+(e.key==='ArrowDown'?1:-1))}});
  new ResizeObserver(()=>draw()).observe(screen);select(0);
  window.addEventListener('pageshow',()=>requestAnimationFrame(()=>requestAnimationFrame(()=>draw())));
  document.fonts.ready.then(()=>requestAnimationFrame(()=>draw()));
  // Read-only inspection hook for validating packing and counts.
  window.timeConcept={get state(){return {selected,period:periods[selected],balls:balls.map(b=>({...b})),width:screen.clientWidth,height:screen.clientHeight}}};
  if(new URLSearchParams(location.search).has('video'))window.timeConcept.showBall=pickBall;
})();
