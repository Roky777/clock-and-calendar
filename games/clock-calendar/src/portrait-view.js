import {MONTHS,buildMonthGrid} from './calendarLogic.js';
import {formatDigital,handAngles} from './clockMath.js';
import {DAYS_OUT,JOURNEYS,PLACES,PRACTICE,ordering} from './portrait-plan.js?play=4';

const hiddenSymbols=new Set(['symbol_book','symbol_art','symbol_snack','symbol_calendar','check','postcard','hand','sound-gloss','sound-muted-gloss']);
// Portrait artwork is bundled with the view. A cached classic manifest can still
// supply the older sprites without suppressing the newer backgrounds and cards.
const portraitArt={
  portrait_town:'clock-square',
  portrait_dial:'brass-clock',
  portrait_school_story:'school-story',
  portrait_market_story:'market-story',
  portrait_birthday_story:'birthday-story',
  portrait_home:'story-house',
  portrait_tower:'clock-workroom',
  portrait_school:'school-room',
  portrait_bakery:'baking-nook',
  portrait_station:'day-platform',
  portrait_station_deck:'station-deck',
  portrait_calendar_desk:'calendar-desk'
};
let paths;
export function installArt(manifest){paths=manifest;}
export function artURL(id){
  const local=portraitArt[id]??(hiddenSymbols.has(id)?id:null);
  if (portraitArt[id]) return new URL(`../portrait-assets/${local}.webp`,import.meta.url).href;
  return local?new URL(`../portrait-assets/${local}.png`,import.meta.url).href:paths?.[id]?.url;
}
export function portraitAssetURLs(){
  const tasks=JOURNEYS.flatMap(journey=>journey.tasks);
  const taskPictures=tasks.flatMap(task=>[
    task.picture,task.delivery,...(task.items??[]),...(task.options??[]),...(task.rows??[])
  ]);
  const ids=[
    ...Object.keys(portraitArt),...hiddenSymbols,...Object.values(PLACES).map(place=>place.art),
    ...taskPictures.map(picture=>picture?.image),
    'ui_train_car','day_sun','night_moon','cupcake','candy_flower','blueberries','sugar_stars'
  ];
  return [
    ...ids.map(artURL).filter(Boolean),
    ...['play-button-face','play-green-face'].map(name=>new URL(`../portrait-assets/${name}.png`,import.meta.url).href)
  ];
}
export const art=(id,cls='')=>id&&artURL(id)?`<img class="${cls}" src="${artURL(id)}" alt="" draggable="false">`:'';
const button=(action,label,{value,primary=false,image,cls='',aria}={})=>`<button type="button" class="control ${primary?'primary':''} ${cls}" data-action="${action}"
  ${value===undefined?'':`data-value="${value}"`} ${aria?`aria-label="${aria}"`:''}>${art(image)}${label?`<span>${label}</span>`:''}</button>`;
const soundControl=muted=>button('sound','',{image:muted?'sound-muted-gloss':'sound-gloss',cls:'circle sound-toggle',aria:muted?'Turn sound on':'Turn sound off'});

export function townView(save,tab,muted){
  const trips=tab==='days';
  return `<section class="town-screen">
    <div class="town-backdrop" style="--scene:url('${artURL('portrait_town')}')"></div>
    <header class="town-top">${soundControl(muted)}</header>
    <div class="town-title"><h1>Clock &amp;<br>Calendar Town</h1></div>
    <div class="town-menu">
      <div class="menu-tabs" role="group" aria-label="Choose an activity type">
        <button type="button" data-action="tab" data-value="days" aria-pressed="${trips}">Story days</button>
        <button type="button" data-action="tab" data-value="practice" aria-pressed="${!trips}">Practice</button>
      </div>
      <div class="${trips?'story-list':'place-list'}">
        ${(trips?DAYS_OUT:PRACTICE).map(journey=>{
          const resume=save.checkpoints[journey.id]!==undefined;
          return `<button type="button" class="trip" data-action="start" data-value="${journey.id}">
            ${art(journey.art,'trip-art')}
            <span class="trip-copy"><strong>${journey.title}</strong>${trips?`<small>${resume?'Continue your day':journey.tag}</small>`:''}</span>
            ${save.scores[journey.id]?art('check','trip-stamp'):trips?'<span class="trip-go" aria-hidden="true">›</span>':''}
          </button>`;
        }).join('')}
      </div>
      ${trips?'':`<a class="track-link" href="?tracks=1">${art('ui_train_engine')} Track Builders <span aria-hidden="true">›</span></a>`}
    </div>
  </section>`;
}

export function routeView(journey,index,muted){
  return `<section class="route-screen">
    <div class="town-backdrop" style="--scene:url('${artURL('portrait_town')}')"></div>
    <header class="town-top">${button('town','‹',{cls:'circle',aria:'Back to town'})}${soundControl(muted)}</header>
    <div class="route-title"><h1>${journey.title}</h1><p>${journey.tag}</p></div>
    <ol class="route-stops" aria-label="Stops around town">
      ${journey.stops.map((name,i)=>{
        const task=journey.tasks[i];
        const image=task.type==='clock'?PLACES.tower.art:task.delivery?.image||task.picture?.image||PLACES[task.place].art;
        return `<li><button type="button" data-action="visit" data-value="${i}"
          ${i>index?'disabled':''} ${i===index?'aria-current="step"':''} ${i<index?'disabled aria-label="'+name+', completed"':''}>
          ${art(image,'route-stop-art')}<strong>${name}</strong>
          ${i<index?art('check','route-stamp'):i===index?'<span class="route-arrow" aria-hidden="true">›</span>':''}
        </button></li>`;
      }).join('')}
    </ol>
  </section>`;
}

function head(journey,index,muted,result=false){
  return `<header class="play-top">
    ${button(journey.stops&&!result?'route':'town','‹',{cls:'circle',aria:journey.stops&&!result?'Back to your route':'Back to town'})}
    <div class="play-progress"><strong>${journey.title}</strong><div class="path-marks" aria-label="Stop ${index+1} of ${journey.tasks.length}">
      ${journey.tasks.map((_,i)=>`<span class="${i<index?'checked':i===index?'current':''}"></span>`).join('')}</div></div>
    <div class="play-tools">${soundControl(muted)}${result?'':button('hint','?',{cls:'circle',aria:'Show a hint'})}</div>
  </header>`;
}

const tickPoints=(n,r,callback)=>Array.from({length:n},(_,i)=>callback(i,50+r*Math.sin(i*Math.PI*2/n),50-r*Math.cos(i*Math.PI*2/n))).join('');
const dialNumbers=tickPoints(12,35,(i,x,y)=>`<span class="dial-number" style="--x:${x}%;--y:${y}%">${i||12}</span>`);
const dialTicks=tickPoints(60,41,(i,x,y)=>`<span class="dial-tick ${i%5===0?'major':''}" style="--x:${x}%;--y:${y}%;--angle:${i*6}deg"></span>`);
export function face(time,{editable=false,small=false}={}){
  const angles=handAngles(time);
  const hand=id=>editable?
    `<button type="button" class="clock-arm ${id}" data-dial-hand="${id}" aria-label="${id==='hour'?'Hour':'Minute'} hand" style="--angle:${angles[id]}rad"></button>`:
    `<span class="clock-arm ${id}" style="--angle:${angles[id]}rad"></span>`;
  return `<div class="clock-face ${editable?'editable':''} ${small?'mini-clock':''}" ${editable?'data-dial role="group" aria-label="Adjust the clock hands"':`role="img" aria-label="${formatDigital(time)} on the clock"`}>
    ${art('portrait_dial','dial-case')}${dialTicks}${dialNumbers}${hand('hour')}${hand('minute')}<span class="dial-pin"></span>
  </div>`;
}

function choice(def,{small=false,hinted=false}={}){
  return `<button type="button" class="choice ${small?'short':''} ${hinted?'hinted':''}" data-action="answer" data-value="${def.id}">
    ${art(def.image)}<span>${def.label}</span>
  </button>`;
}

function railScene(image,cls=''){
  return `<div class="rail-scene ${cls}" aria-hidden="true">
    ${art('portrait_station_deck','scene-plate')}${art(image,'rail-train')}
  </div>`;
}

function monthPage(label){
  return `<div class="month-page ${label==='?'?'unknown-month':''}">
    ${art('symbol_calendar')}<strong>${label}</strong>
  </div>`;
}

function deskScene(month,next){
  return `<div class="calendar-desk">
    ${art('portrait_calendar_desk','scene-plate')}
    <div class="month-pages">
      ${monthPage(month)}${next?`<span class="month-arrow" aria-hidden="true">→</span>${monthPage(next)}`:''}
    </div>
  </div>`;
}

function queue(task,state,selected,hint){
  const weekdays=task.type==='week',months=task.type==='months';
  const pending=task.items.filter(({id})=>!state.filled.includes(id));
  const next=task.items[state.filled.length];
  const choices=pending.length>1?[...pending.slice(1),pending[0]]:pending;
  return `<div class="ordering ${weekdays?'weekly':months?'monthly':'routine'}">
    ${weekdays?railScene('ui_train_engine','week-engine'):''}
    ${months?`<div class="month-strip" aria-label="Months of the year">${MONTHS.map((month,i)=>`<span class="${i>=task.items[0].position-1&&i<task.items.at(-1).position?'month-on':''}">${i+1}</span>`).join('')}</div>`:''}
    <div class="slot-row" style="--slots:${task.items.length}">
      ${task.items.map((item,index)=>{
        const filled=index<state.filled.length;
        const current=index===state.filled.length;
        return `<button type="button" class="slot ${filled?'filled':''} ${current?'next-slot':''} ${hint&&selected&&current?'hinted':''}" data-slot="${index}" ${current?'':'disabled'}
          aria-label="${filled?item.label:'Place '+(item.position??index+1)}">
          ${weekdays?art('ui_train_car','slot-car'):''}
          ${filled?(art(item.image)||`<span>${item.label.slice(0,3)}</span>`):`<strong>${item.position??index+1}</strong>`}
        </button>`;
      }).join('')}
    </div>
    <div class="card-bank" style="--cards:${Math.min(4,task.items.length)}">
      ${choices.map(item=>`<button type="button" class="choice reorder ${hint&&item===next&&!selected?'hinted':''}" data-item="${item.id}" aria-pressed="${selected===item.id}">
        ${art(item.image)}${months?`<strong>${item.position}</strong>`:''}<span>${item.label}</span>
      </button>`).join('')}
    </div>
  </div>`;
}

function goalPicture(picture,caption,cls=''){
  return picture?`<div class="goal-picture ${cls}">${art(picture.image)}<span>${caption||picture.label}</span></div>`:'';
}

function calendar(task,state,hint){
  const [year,month]=state.month;
  const reference=task.reference[0]===year&&task.reference[1]===month?task.reference[2]:null;
  return `<div class="calendar-book">
    <div class="calendar-top">
      ${button('month','‹',{value:-1,cls:'circle',aria:'Previous month'})}
      <strong class="month-name">${MONTHS[month].name}</strong>
      ${button('month','›',{value:1,cls:'circle',aria:'Next month'})}
    </div>
    <div class="calendar-grid">
      ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(name=>`<span class="day-name">${name}</span>`).join('')}
      ${buildMonthGrid(year,month).map(day=>day?`<button type="button" class="date ${day===reference?'reference-day':''} ${hint&&year===task.answer[0]&&month===task.answer[1]&&day===task.answer[2]?'hinted':''}"
        data-action="answer" data-value="${day}" aria-label="${MONTHS[month].name} ${day}${day===reference?', today':''}">${day}</button>`:'<span></span>').join('')}
    </div>
  </div>`;
}

function durationConsole(task,state,hint){
  const spent=state.time-task.start;
  return `<div class="timer-console" role="group" aria-label="${task.decorate?'Oven timer controls':'Elapsed time controls'}">
    <div class="timer-display">
      <div class="timing-track" aria-label="Each marker is five minutes">
        ${Array.from({length:task.minutes/5},(_,i)=>`<span class="${(i+1)*5<=spent?'crossed':''}"></span>`).join('')}
      </div>
      <div class="clock-readout"><output>${formatDigital(state.time)}</output><span>${spent} min</span></div>
    </div>
    <div class="time-controls">
      ${button('nudge','−5',{value:-1,cls:'circle',aria:'Back five minutes'})}
      ${button('nudge','+5 min',{value:1,primary:true,aria:'Add five minutes'})}
      ${button('confirm',task.decorate?'Bake':task.picture.id==='train'?'Arrive':'Ready',{cls:'duration-confirm'+(hint?' hinted':'')})}
    </div>
  </div>`;
}

function boardControls(task){
  const day=task.type==='day';
  return `<div class="time-controls">
    ${button('board-turn','‹',{value:-1,cls:'circle',aria:day?'Previous day':'Previous month'})}
    ${button('confirm',day?'Set sign':'Pin month',{primary:true})}
    ${button('board-turn','›',{value:1,cls:'circle',aria:day?'Next day':'Next month'})}
  </div>`;
}

function bedtime(state){
  const night=state.board==='night';
  return `<div class="bedtime-sky ${state.board}">
    ${art(night?'night_moon':'day_sun')}
    <strong>${{morning:'Morning',afternoon:'Afternoon',night:'Night'}[state.board]}</strong>
  </div>
  <div class="time-controls">
    ${night?'':button('advance-sky','Let time pass')}
    ${button('confirm','Tuck in',{image:'routine_sleep',primary:night})}
  </div>`;
}

function stageBody(task,state,selected,hint,activeHand){
  if(ordering(task))return queue(task,state,selected,hint);
  switch(task.type){
    case 'part':{
      if(task.bedtime)return bedtime(state);
      const parts=[{id:'morning',label:'Morning',image:'day_sun'},{id:'afternoon',label:'Afternoon',image:'symbol_snack'},{id:'night',label:'Night',image:'night_moon'}];
      return `${goalPicture(task.picture,'','story-picture')}<div class="choice-row">${parts.map(def=>choice(def,{hinted:hint&&def.id===task.answer})).join('')}</div>`;
    }
    case 'gap':
      return `${goalPicture(task.picture,'','story-picture')}<div class="choice-row">${task.options.map(def=>choice(def,{hinted:hint&&def.id===task.answer})).join('')}</div>`;
    case 'read':
      return `${goalPicture(task.picture)}${face(task.reference)}
        <div class="choice-row time-choices">${task.options.map(def=>choice(def,{small:true,hinted:hint&&def.id===task.answer})).join('')}</div>`;
    case 'clock':
      return `${goalPicture(task.picture,`${task.picture.label} · ${formatDigital(task.target)}`)}
        ${face(state.time,{editable:true})}
        <div class="clock-readout"><output data-clock-time>${formatDigital(state.time)}</output></div>
        <div class="hand-controls" role="group" aria-label="Choose the hand to adjust">
          ${['hour','minute'].map(hand=>`<button type="button" class="hand-choice ${hand}" data-action="hand" data-value="${hand}" aria-pressed="${activeHand===hand}">${hand==='hour'?'Short hour':'Long minute'}</button>`).join('')}
        </div>
        <div class="time-controls">
          ${button('nudge','−',{value:-1,cls:'circle',aria:'Move selected hand back'})}
          ${button('confirm','Set clock',{primary:true})}
          ${button('nudge','+',{value:1,cls:'circle',aria:'Move selected hand forward'})}
        </div>`;
    case 'day':
      return `${railScene('ui_train_engine')}
        <div class="linked-days">
          ${task.shift===-1?`<b>${state.board??'?'}</b><span>→</span><strong>${task.reference}</strong>`:`<strong>${task.reference}</strong><span>→</span><b>${state.board??'?'}</b>`}
        </div>
        ${task.board?boardControls(task):`<div class="choice-row day-choices">${task.options.map(def=>choice(def,{small:true,hinted:hint&&def.id===task.answer})).join('')}</div>`}`;
    case 'month':
      return `${deskScene(task.reference,state.board??'?')}
        ${task.board?boardControls(task):`<div class="choice-row month-choices">${task.options.map(def=>choice(def,{small:true,hinted:hint&&def.id===task.answer})).join('')}</div>`}`;
    case 'date':
      return calendar(task,state,hint);
    case 'table':
      return `${task.delivery?`<button type="button" class="choice reorder delivery-item" data-item="${task.delivery.id}" aria-pressed="${selected===task.delivery.id}">
        ${art(task.delivery.image)}<span>${task.delivery.label}</span></button>
        <small class="delivery-guide">Drag it to the timetable</small>`:''}
        <div class="timetable" aria-label="Timetable">${task.rows.map((row,i)=>
        `<button type="button" class="time-row ${hint&&row.id===task.answer?'hinted':''}" ${task.delivery?`data-slot="${i}"`:`data-action="answer" data-value="${row.id}"`}>
          <strong>${formatDigital(row.time)}</strong>${art(row.image)}<span>${row.label}</span>
        </button>`).join('')}</div>`;
    case 'duration':
      return `${task.picture.id==='train'?railScene('ui_train_engine','ride-scene'):''}<div class="duration-dial">
          ${goalPicture(task.picture,`${formatDigital(task.start)} + ${task.minutes} min`)}
          ${face(state.time,{small:true})}
        </div>
        ${durationConsole(task,state,hint)}`;
  }
}

function sceneLayout(task){
  if(task.type==='day'||task.type==='week'||task.type==='duration'&&task.picture?.id==='train')return 'station';
  if(task.type==='month')return 'calendar';
  return task.place==='bakery'?'bakery':'room';
}

export function taskView(journey,index,task,state,{muted,selected,notice,hint,activeHand}){
  const place=PLACES[task.place];
  return `<section class="lesson-screen" data-layout="${sceneLayout(task)}" style="--scene:url('${artURL(place.background)}')">
    ${head(journey,index,muted)}
    <div class="lesson-title"><span>${place.name}</span><h1>${task.prompt}</h1></div>
    <div class="lesson-body mode-${task.type}" ${task.type==='duration'&&task.picture.id==='train'?`style="--ride:${Math.min(1,(state.time-task.start)/task.minutes)}"`:''}>
      ${stageBody(task,state,selected,hint,activeHand)}
    </div>
    <div class="task-status" aria-hidden="true">${notice?`<span>${notice}</span>`:''}</div>
  </section>`;
}

const toppingPositions=[[37,39],[57,33],[65,46],[44,54],[57,56],[32,50]];
export const toppingMark=(id,i)=>`<span class="topping" style="--x:${toppingPositions[i][0]}%;--y:${toppingPositions[i][1]}%">${art(id)}</span>`;
export function resultView(journey,index,task,muted){
  const place=PLACES[task.place];
  const image=task.decorate?'cupcake':task.delivery?.image||task.picture?.image||task.items?.at(-1)?.image||place.art;
  const trainRide=task.picture?.id==='train';
  const train=task.type==='day'||task.type==='week'||trainRide;
  const staged=train||task.type==='month';
  return `<section class="lesson-screen result-screen" data-layout="${train?'station':sceneLayout(task)}" style="--scene:url('${artURL(train?PLACES.station.background:place.background)}')">
    ${head(journey,index,muted,true)}
    <div class="lesson-title"><span>${place.name}</span><h1>${task.result}</h1></div>
    <div class="reward-art ${task.decorate?'baked':''} ${staged?'staged-reward':''}">
      ${task.decorate?art('pink_oven','bake-oven'):''}
      ${train?railScene('ui_train_engine',trainRide?'train-arrive':''):task.type==='month'?deskScene(task.answer):art(image,'reward-main')}
      ${task.type==='day'&&task.board?`<strong class="linked-days">${task.answer}</strong>`:''}
      ${art('check','reward-check')}
    </div>
    ${task.decorate?`<div class="toppings" role="group" aria-label="Decorate your cupcake">
      ${[['candy_flower','Flower'],['blueberries','Berries'],['sugar_stars','Star']].map(([image,label])=>button('decorate','',{image,value:image,aria:'Add '+label.toLowerCase()})).join('')}
      </div>`:''}
    <div class="finish-actions">${button('next',index===journey.tasks.length-1?'Finish':journey.stops?'Back to route':'Keep going',{primary:true})}</div>
  </section>`;
}

export function finishView(journey,muted){
  return `<section class="lesson-screen finish-screen" style="--scene:url('${artURL('portrait_town')}')">
    <header class="town-top">${button('town','‹',{cls:'circle',aria:'Back to town'})}${soundControl(muted)}</header>
    <div class="finish-card">${art('postcard','final-postcard')}${art(journey.art,'finished-trip')}
      <h1>${journey.end}</h1>
      <div class="finish-actions">${button('town','Back to town',{primary:true})}${button('again','Play again')}</div>
    </div>
  </section>`;
}
