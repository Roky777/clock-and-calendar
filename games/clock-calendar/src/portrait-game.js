import {coachHand, createCoach} from '../../../shared/coach.js?v=2';
import {dragTime,formatDigital,handAngles,pointerAngle,snapTime,wrapDial} from './clockMath.js';
import {MONTHS} from './calendarLogic.js';
import {initBgMusic,setAudioMuted,sfx,stopBgMusic,unlockAudio} from './audio.js';
import {beginTask,canDeliver,correctChoice,findJourney,moveBoard,normalizedPlan,nudgeTime,ordering,putInOrder,turnMonth} from './portrait-plan.js?play=4';
import {art,finishView,installArt,portraitAssetURLs,resultView,routeView,taskView,toppingMark,townView} from './portrait-view.js?play=5';
import {finishLaunch, loadLaunchScene, setLaunchProgress, showLaunchError} from '../../../shared/launch.js?v=2';

const query=new URLSearchParams(location.search);
const root=document.querySelector('#game-root');
const live=document.querySelector('#clock-updates');
const saveKey='clock-calendar:story-days:v2';
const muteKey='little-world:muted';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const read=(key,fallback)=>{
  try { return JSON.parse(localStorage.getItem(key))??fallback; } catch { return fallback; }
};
const write=(key,value)=>{
  try { localStorage.setItem(key,JSON.stringify(value)); } catch {}
};

if(query.has('classic')||query.has('tracks')){
  await startClassic(query.has('tracks'));
}else{
  try{
    setLaunchProgress(16);
    const response=await fetch('./asset_map.json');
    if(!response.ok)throw new Error('Town artwork missing');
    mount(await response.json());
    setLaunchProgress(55);
    await loadLaunchScene(root, [coachHand, ...portraitAssetURLs()], 55, ['600 1em Fredoka', '700 1em Fredoka']);
    finishLaunch();
    if(window.parent!==window)window.parent.postMessage({source:'little-world-game',type:'ready'},location.origin);
  }catch(error){
    console.error(error);
    if(!showLaunchError())root.innerHTML='<p class="startup">The town couldn’t open. <a href="./">Try again</a></p>';
  }
}

async function startClassic(tracks){
  setLaunchProgress(12);
  document.body.classList.add('classic-clock');
  window.__CLOCK_TRACKS=tracks;
  root.replaceChildren();
  try{
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='../../assets/vendor/phaser.min.js';
      script.onload=resolve;
      script.onerror=reject;
      document.head.append(script);
    });
    await import('../../../shared/boot.js?launch=2');
  }catch(error){
    console.error(error);
    if(!showLaunchError())root.innerHTML='<p class="startup">The train couldn’t open. <a href="./">Back to town</a></p>';
  }
}

function mount(assets){
  installArt(assets);
  const saved=read(saveKey,null);
  const plan=normalizedPlan(saved??read('clock-calendar:story-days:v1',null));
  // Old stop 3 followed the timetable. Resume it at the train before delivery.
  if(!saved&&plan.checkpoints['market-trip']===3)plan.checkpoints['market-trip']=2;
  let muted=Boolean(read(muteKey,false)),audioStarted=false;
  initBgMusic(assets.bg_music?.url,.105);
  setAudioMuted(muted);
  let screen='town',tab='days',journey,index=0,task,state,selected='',notice='',hint=false,toppings=0;
  let activeHand='hour',dialDrag,reorderDrag,swallowClick=0;
  const save=()=>write(saveKey,plan);
  const announce=message=>{live.textContent=message;};

  const coach=createCoach('clock');
  const timeLesson=task=>task.board?'first-'+task.type+'-board':{
    clock:'first-clock',date:'first-date',duration:'first-timer',part:task.bedtime?'first-bedtime':undefined
  }[task.type];
  function teachTask(){
    if(screen!=='task')return coach.hide();
    if(ordering(task)){
      const next=task.items[state.filled.length];
      if(!next)return coach.hide();
      const target=selected===next.id?'[data-slot]:not(:disabled)':`[data-item="${next.id}"]`;
      return coach.show('first-order',root.querySelector(target),
        selected===next.id?'Drag the picture here or tap the empty spot.':'Choose what comes first. You can tap or drag it.');
    }
    if(task.type==='clock'){
      const ready=correctChoice(task,state);
      const control=ready?'[data-action="confirm"]':'[data-dial]';
      const prompt=ready?'Tap Set clock.':task.step===60?'Drag the short hand to the hour.':'Drag a hand, or use − and +.';
      return coach.show('first-clock',root.querySelector(control),prompt);
    }
    if(task.board||task.bedtime||task.type==='duration'){
      const ready=correctChoice(task,state);
      const button=ready?'[data-action="confirm"]':task.bedtime?'[data-action="advance-sky"]':
        task.board?`[data-action="board-turn"][data-value="${task.shift===-1?-1:1}"]`:
        `[data-action="nudge"][data-value="${state.time>task.target?-1:1}"]`;
      const target=root.querySelector(button);
      const prompt=ready?`Tap ${target?.textContent.trim()}.`:task.bedtime?'Tap to watch day turn into night.':
        task.board?(task.type==='day'?'Tap the arrow to change the day.':'Tap the arrow to turn the month.'):
        'Each tap changes the timer by five minutes.';
      return coach.show(timeLesson(task),target,prompt);
    }
    if(task.type==='date'){
      const current=state.month[0]*12+state.month[1];
      const goal=task.answer[0]*12+task.answer[1];
      const target=current===goal?root.querySelector('.calendar-grid'):
        root.querySelector(`[data-action="month"][data-value="${goal>current?1:-1}"]`);
      return coach.show('first-date',target,current===goal?'Find the day and tap its number.':
        'Tap the arrow to turn to the right month.',current!==goal);
    }
    coach.hide();
  }

  function render(focus){
    root.dataset.screen=screen;
    if(screen==='town')root.innerHTML=townView(plan,tab,muted);
    if(screen==='route')root.innerHTML=routeView(journey,index,muted);
    if(screen==='task')root.innerHTML=taskView(journey,index,task,state,{muted,selected,notice,hint,activeHand});
    if(screen==='result')root.innerHTML=resultView(journey,index,task,muted);
    if(screen==='finish')root.innerHTML=finishView(journey,muted);
    teachTask();
    if(focus){
      const target=root.querySelector(focus)||root.querySelector('h1');
      if(target?.matches('h1'))target.tabIndex=-1;
      target?.focus({preventScroll:true});
    }
  }

  function begin(id,again=false,focus){
    journey=findJourney(id);
    if(!journey)return;
    index=again?0:plan.checkpoints[id]??0;
    openStop(focus);
  }

  function openStop(focus){
    if(!journey.stops)return openTask(focus);
    screen='route';
    render(focus);
    announce('Next stop: '+journey.stops[index]);
  }

  function openTask(focus){
    task=journey.tasks[index];
    state=beginTask(task);
    plan.checkpoints[journey.id]=index;
    save();
    selected=notice='';
    hint=false;
    toppings=0;
    activeHand=task.step===60?'hour':'minute';
    screen='task';
    render(focus);
    announce(task.prompt);
  }

  function finishTask(){
    screen='result';
    const final=index===journey.tasks.length-1;
    if(final){
      delete plan.checkpoints[journey.id];
      plan.scores[journey.id]=(plan.scores[journey.id]||0)+1;
    }else plan.checkpoints[journey.id]=index+1;
    save();
    if(reduced.matches)sfx.risingChime(index);
    else if(task.picture?.id==='bell')sfx.ding();
    else sfx.risingChime(index);
    render('[data-action="next"]');
    announce(task.result);
  }

  function showStatus(message){
    notice=message;
    const status=root.querySelector('.task-status');
    if(status){
      const label=document.createElement('span');
      label.textContent=message;
      status.replaceChildren(label);
    }
    announce(message);
  }

  function check(value){
    if(correctChoice(task,state,value)){
      coach.complete(timeLesson(task));
      return finishTask();
    }
    if(task.board)return showStatus(task.type==='day'?'Look for the day after '+task.reference+'.':'Look for the month after '+task.reference+'.');
    if(task.bedtime)return showStatus('Let time pass until night.');
    if(task.type==='clock'){
      const sameHour=Math.floor(state.time/60)===Math.floor(task.target/60);
      return showStatus(sameHour?'Try the long minute hand.':'Try the short hour hand.');
    }
    if(task.type==='duration'){
      return showStatus(state.time<task.target?'Count a little more.':'Go back five minutes.');
    }
    return showStatus('Try another one.');
  }

  function place(slot,item,focus){
    if(task.delivery){
      if(canDeliver(task,item,slot))return finishTask();
      return showStatus(item?'Look for the right time on the timetable.':'Pick up the picture first.');
    }
    if(!item)return showStatus('Pick a picture or word first.');
    if(!putInOrder(task,state,item,slot)){
      return showStatus('Try a different one.');
    }
    coach.complete('first-order');
    selected=notice='';
    hint=false;
    if(state.filled.length===task.items.length)return finishTask();
    sfx.pop();
    render(focus?'[data-item]':undefined);
    announce('In place. What comes next?');
  }

  function giveHint(){
    hint=true;
    if(task.type==='clock'){
      const sameHour=Math.floor(state.time/60)===Math.floor(task.target/60);
      activeHand=sameHour&&task.step!==60?'minute':'hour';
      showStatus(activeHand==='hour'?'The short hand shows the hour.':'Each big tick is five minutes.');
    }else if(task.type==='duration'){
      showStatus('Each step adds five minutes.');
    }else if(task.type==='date'&&(task.answer[0]!==state.month[0]||task.answer[1]!==state.month[1])){
      showStatus('Turn to '+MONTHS[task.answer[1]].name+'.');
    }else if(task.board){
      showStatus(task.type==='day'?'Turn the sign forward one day.':'Turn the page forward one month.');
    }else if(task.bedtime){
      showStatus('Watch for the Moon.');
    }else if(task.delivery){
      const row=task.rows.find(row=>row.id===task.answer);
      showStatus('Bring the picture to '+formatDigital(row.time)+'.');
    }else if(ordering(task)&&!selected){
      showStatus('Look for the next picture or word.');
    }
    render('[data-action="hint"]');
  }

  function updateDial(){
    const angles=handAngles(state.time);
    const output=root.querySelector('[data-clock-time]');
    if(output)output.textContent=formatDigital(state.time);
    for(const hand of ['hour','minute']){
      root.querySelector(`[data-dial-hand="${hand}"]`)?.style.setProperty('--angle',angles[hand]+'rad');
      root.querySelector(`[data-action="hand"][data-value="${hand}"]`)?.setAttribute('aria-pressed',String(activeHand===hand));
    }
    if(!dialDrag)teachTask();
  }

  function setMute(value){
    muted=Boolean(value);
    write(muteKey,muted);
    setAudioMuted(muted);
    const toggle=root.querySelector('[data-action="sound"]');
    toggle?.setAttribute('aria-label',muted?'Turn sound on':'Turn sound off');
    if(toggle)toggle.innerHTML=art(muted?'sound-muted-gloss':'sound-gloss');
  }

  function toTown(){
    stopDrag();
    dialDrag=null;
    screen='town';
    render('[aria-pressed="true"]');
    announce('Clock and Calendar Town');
  }

  root.addEventListener('click',event=>{
    const control=event.target.closest('button');
    if(!control)return;
    if(event.detail&&performance.now()<swallowClick){swallowClick=0;return;}
    audioStarted=true;
    unlockAudio();
    const keyboard=event.detail===0;
    const {action,value,item,slot,dialHand}=control.dataset;
    if(dialHand&&screen==='task'&&task.type==='clock'){
      activeHand=dialHand;
      updateDial();
      return;
    }
    if(item&&screen==='task'&&(ordering(task)||task.delivery)){
      selected=item;
      notice='';
      return render(keyboard?'[data-slot]:not(:disabled)':undefined);
    }
    if(slot!==undefined&&screen==='task')return place(Number(slot),selected,keyboard);
    switch(action){
      case 'sound':return setMute(!muted);
      case 'town':return toTown();
      case 'tab':
        tab=value;
        return render(`[data-action="tab"][data-value="${tab}"]`);
      case 'start':return begin(value,false,keyboard?'h1':undefined);
      case 'again':return begin(journey.id,true,keyboard?'h1':undefined);
      case 'route':if(screen==='task'&&journey.stops)return openStop('[aria-current="step"]');return;
      case 'visit':
        if(screen!=='route'||Number(value)!==index)return;
        sfx.pop();
        return openTask(keyboard?'h1':undefined);
      case 'decorate':
        if(screen!=='result'||!task.decorate||toppings>=6)return;
        root.querySelector('.reward-art').insertAdjacentHTML('beforeend',toppingMark(value,toppings++));
        sfx.pop();
        if(toppings===6)root.querySelectorAll('[data-action="decorate"]').forEach(button=>{button.disabled=true;});
        return;
      case 'next':
        if(screen!=='result')return;
        if(index+1===journey.tasks.length){
          screen='finish';
          render('h1');
          return announce(journey.end);
        }
        index++;
        return openStop(journey.stops?'[aria-current="step"]':keyboard?'h1':undefined);
    }
    if(screen!=='task')return;
    switch(action){
      case 'hint':return giveHint();
      case 'answer':case 'confirm':return check(value);
      case 'board-turn':case 'advance-sky':
        moveBoard(task,state,Number(value??1));
        notice='';
        render(keyboard?(task.bedtime&&state.board==='night'?'[data-action="confirm"]':
          action==='advance-sky'?'[data-action="advance-sky"]':`[data-action="board-turn"][data-value="${value}"]`):undefined);
        return announce(state.board);
      case 'month':
        turnMonth(state,Number(value));
        notice='';
        return render(keyboard?`[data-action="month"][data-value="${value}"]`:undefined);
      case 'hand':
        activeHand=value;
        return updateDial();
      case 'nudge': {
        const amount=task.type==='duration'?5:activeHand==='hour'?60:task.step;
        const previousTime=state.time;
        nudgeTime(task,state,Number(value)*amount);
        notice='';
        if(task.type==='clock'){
          root.querySelector('.task-status').replaceChildren();
          updateDial();
        }else{
          render(keyboard?`[data-action="nudge"][data-value="${value}"]`:undefined);
          const train=root.querySelector('.ride-scene .rail-train');
          if(train&&previousTime!==state.time&&!reduced.matches){
            const previousPosition=Math.min(1,(previousTime-task.start)/task.minutes);
            train.animate([{left:`${72-44*previousPosition}%`},{left:getComputedStyle(train).left}],{duration:360,easing:'ease-out'});
          }
        }
      }
    }
  });

  function stopDrag(){
    reorderDrag?.ghost?.remove();
    reorderDrag?.node.classList.remove('drag-origin');
    reorderDrag=null;
  }

  root.addEventListener('pointerdown',event=>{
    if(event.button===0)swallowClick=0;
    if(event.button!==0||screen!=='task')return;
    const dial=event.target.closest('[data-dial]');
    if(dial&&!dialDrag){
      const box=dial.getBoundingClientRect();
      const x=box.x+box.width/2,y=box.y+box.height/2;
      if(Math.hypot(event.clientX-x,event.clientY-y)<box.width*.09)return;
      const direct=event.target.closest('[data-dial-hand]')?.dataset.dialHand;
      const angle=pointerAngle(event.clientX-x,event.clientY-y);
      activeHand=direct||(task.step===60?'hour':activeHand);
      dialDrag={id:event.pointerId,x,y,angle,minRadius:box.width*.11};
      if(!direct){
        const fraction=angle/(2*Math.PI);
        const whole=Math.floor(state.time/60)*60;
        state.time=activeHand==='hour'
          ?wrapDial(Math.round(fraction*12)*60+state.time%60)
          :whole+Math.round(fraction*60/task.step)*task.step%60;
      }
      event.preventDefault();
      dial.setPointerCapture(event.pointerId);
      updateDial();
      return;
    }
    const node=event.target.closest('[data-item]');
    if(node&&!reorderDrag)reorderDrag={node,x:event.clientX,y:event.clientY,id:event.pointerId};
  });

  window.addEventListener('pointermove',event=>{
    if(dialDrag?.id===event.pointerId){
      const dx=event.clientX-dialDrag.x,dy=event.clientY-dialDrag.y;
      if(Math.hypot(dx,dy)>=dialDrag.minRadius){
        const angle=pointerAngle(dx,dy);
        state.time=dragTime(state.time,activeHand,dialDrag.angle,angle);
        dialDrag.angle=angle;
        updateDial();
      }
      return;
    }
    if(reorderDrag?.id!==event.pointerId)return;
    if(!reorderDrag.ghost&&Math.hypot(event.clientX-reorderDrag.x,event.clientY-reorderDrag.y)>9){
      const node=reorderDrag.node;
      reorderDrag.ghost=node.cloneNode(true);
      reorderDrag.ghost.removeAttribute('data-item');
      reorderDrag.ghost.setAttribute('aria-hidden','true');
      reorderDrag.ghost.tabIndex=-1;
      reorderDrag.ghost.classList.add('clock-ghost');
      node.classList.add('drag-origin');
      root.append(reorderDrag.ghost);
    }
    if(reorderDrag.ghost)reorderDrag.ghost.style.transform=`translate(${event.clientX}px,${event.clientY}px) translate(-50%,-61%)`;
  });
  function endDial(){
    dialDrag=null;
    if(state&&task?.type==='clock'){
      state.time=snapTime(state.time,task.step===60?'hour':task.step===30?'half':'five');
      updateDial();
      root.querySelector('.task-status')?.replaceChildren();
    }
  }
  window.addEventListener('pointerup',event=>{
    if(dialDrag?.id===event.pointerId){endDial();return;}
    if(reorderDrag?.id!==event.pointerId)return;
    const item=reorderDrag.node.dataset.item;
    const dragged=Boolean(reorderDrag.ghost);
    stopDrag();
    if(!dragged)return;
    swallowClick=performance.now()+380;
    const slot=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-slot]');
    if(slot)place(Number(slot.dataset.slot),item,false);
  });
  window.addEventListener('pointercancel',event=>{
    if(dialDrag?.id===event.pointerId)endDial();
    if(reorderDrag?.id===event.pointerId)stopDrag();
  });
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&screen!=='town')return toTown();
    const hand=event.target.closest('[data-dial-hand]')?.dataset.dialHand;
    if(!hand||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();
    activeHand=hand;
    const sign=['ArrowRight','ArrowUp'].includes(event.key)?1:-1;
    nudgeTime(task,state,sign*(hand==='hour'?60:task.step));
    updateDial();
    announce(formatDigital(state.time));
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){stopBgMusic();stopDrag();if(dialDrag)endDial();}
    else if(audioStarted&&!muted)unlockAudio();
  });
  window.addEventListener('message',event=>{
    if(window.parent===window||event.origin!==location.origin||event.data?.source!=='little-world-hub')return;
    if(event.data.type==='menu')toTown();
    if(event.data.type==='mute')setMute(event.data.muted);
  });
  window.showGameMenu=toTown;
  render();
}
