// Learning tasks for emerging readers. Captions supplement pictures; they never determine an answer.
export const DAYS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
export const MONTH_NAMES=['January','February','March','April','May','June','July','August','September','October','November','December'];
export const LEARNING={
 home:[{title:'Day & night',kind:'sort'},{title:'Little stories',kind:'order'},{title:'Before & after',kind:'gap'}],
 tower:[{title:'Clock pairs',kind:'matchClock'},{title:'Move the hands',kind:'setClock'},{title:'Minute steps',kind:'setClock'}],
 school:[{title:'Day Train Adventure',kind:'railRoute'},{title:'My calendar',kind:'months'},{title:'Picture timetable',kind:'schedule'}],
 bakery:[{title:'Oven clock',kind:'bakeClock'},{title:'Baking time',kind:'timer'},{title:'Ready, set, bake',kind:'bakeClock'}],
};
const item=(id,image=id,extra={})=>({id,image,...extra});
const routine=id=>item(id,'routine_'+id);
const time=(target,extra={})=>({kind:'setClock',target,snap:target%30?'five':'half',...extra});
export function shufflePictures(items,random=Math.random){const out=[...items];for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}if(out.length>1&&out.every((v,i)=>v===items[i]))out.push(out.shift());return out;}
export function getPictureRounds(place,level=1){
 const n=Math.max(1,Math.min(3,Number(level)||1));
 if(place==='home'){
  if(n===1)return[{kind:'sort',item:routine('breakfast'),answer:'sun'},{kind:'sort',item:routine('sleep'),answer:'moon'},{kind:'sort',item:routine('wake'),answer:'sun'}];
  if(n===2)return[['socks','shoes'],['wake','breakfast','school'],['dinner','bath','sleep']].map(ids=>({kind:'order',items:ids.map(routine)}));
  return[{kind:'gap',direction:'before',reference:routine('shoes'),sequence:['socks','shoes','school'].map(routine),choices:[routine('socks'),routine('school')],answer:'socks'},{kind:'gap',direction:'after',reference:routine('breakfast'),sequence:['wake','breakfast','school'].map(routine),choices:[routine('wake'),routine('school')],answer:'school'},{kind:'gap',direction:'before',reference:routine('bath'),sequence:['dinner','bath','sleep'].map(routine),choices:[routine('dinner'),routine('sleep')],answer:'dinner'}];
 }
 if(place==='tower'){
  if(n===1)return[[180,360],[120,540,660],[60,240,600]].map(times=>({kind:'matchClock',items:times.map(t=>item(String(t),null,{time:t}))}));
  return(n===2?[180,150,450]:[65,195,385]).map(target=>time(target,{snap:n===2?'half':'five'}));
 }
 if(place==='school'){
  if(n===1)return[3,5,7].map(count=>({kind:'week',items:DAYS.slice(0,count).map((id,i)=>item(id,null,{number:i+1,caption:id}))}));
  if(n===2)return[{kind:'months',items:MONTH_NAMES.slice(0,4).map((id,i)=>item(id,'symbol_calendar',{number:i+1,caption:id}))},{kind:'date',year:2026,month:4,targetDay:7,focus:[5,6,7,8,9]},{kind:'date',year:2026,month:4,targetDay:14,referenceDay:13,focus:[12,13,14,15,16]}];
  return[[{id:'breakfast',image:'routine_breakfast',time:420},{id:'reading',image:'symbol_book',time:540},{id:'snack',image:'symbol_snack',time:720}],[{id:'reading',image:'symbol_book',time:540},{id:'art',image:'symbol_art',time:600},{id:'science',image:'symbol_science',time:660}],[{id:'reading',image:'symbol_book',time:540},{id:'art',image:'symbol_art',time:630},{id:'science',image:'symbol_science',time:720}]].map(items=>({kind:'schedule',items}));
 }
 if(place==='bakery'){
  if(n===1)return[300,120,480].map(target=>({kind:'bakeClock',target,start:0,snap:'hour'}));
  if(n===2)return[1,2,3].map(steps=>({kind:'timer',start:180,end:180+steps*5,steps,answer:steps,choices:steps===1?[1,2]:[1,2,3]}));
  return[{start:130,steps:2},{start:250,steps:3},{start:465,steps:3}].map(q=>({...q,kind:'bakeClock',target:(q.start+q.steps*5)%720,snap:'five'}));
 }
 return[];
}
export function getStoryRound(day,step,visit=0){
 const days=[['wake','breakfast','school'],['wake','socks','shoes'],['bath','dress','party']];
 const d=Math.max(0,Math.min(2,Number(day)||0));
 if(step===0)return{kind:'order',items:days[d].map(id=>id==='party'?item(id,'cupcake'):routine(id))};
 if(step===1){const lap=Math.max(0,Math.trunc(Number(visit)||0)),precision=lap===0?60:lap<3?30:5,target=([480,600,180][d]+lap*precision)%720;return time(target,{snap:precision===60?'hour':precision===30?'half':'five'});}
 const sets=[['breakfast','snack','sleep'],['breakfast','shoes','bath'],['dress','party','sleep']];
 return{kind:'dayParts',items:sets[d].map((id,i)=>item(id,id==='snack'?'symbol_snack':id==='party'?'cupcake':'routine_'+id,{target:['morning','afternoon','night'][i]}))};
}
export function answerIsCorrect(round,value){if(round.kind==='date')return Number(value)===round.targetDay;if(round.kind==='setClock'||round.kind==='bakeClock')return Number(value)===round.target;return value===round.answer;}
export function dropIsCorrect(cardId,targetId){return String(cardId)===String(targetId);}
export function minuteSteps(start,steps){return Array.from({length:steps},(_,i)=>(start+(i+1)*5)%720);}
