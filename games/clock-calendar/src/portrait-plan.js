import {MONTHS,MON_TO_SUN as DAYS} from './calendarLogic.js';
import {parseTime,wrapDial} from './clockMath.js';

const picture=(id,label,image='routine_'+id)=>({id,label,image});
const pictures={
  wake:picture('wake','Wake up'),breakfast:picture('breakfast','Breakfast'),
  school:picture('school','Walk to school'),socks:picture('socks','Socks'),shoes:picture('shoes','Shoes'),
  sleep:picture('sleep','Bedtime'),snack:picture('snack','Snack','symbol_snack'),
  reading:picture('reading','Reading','symbol_book'),art:picture('art','Painting','symbol_art'),
  party:picture('party','Birthday party','portrait_birthday_story'),train:picture('train','Catch the train','portrait_market_story'),
  bake:picture('bake','Bake cupcakes','pink_oven'),market:picture('market','Market opens','place_bakery'),
  bell:picture('bell','School starts','portrait_school_story')
};
const moment=(key,time)=>({...pictures[key],time:parseTime(time)});
const order=(keys,result)=>({type:'order',place:'home',prompt:'Put the pictures in order',items:keys.map(key=>pictures[key]),result});
const part=(key,answer,result)=>({type:'part',place:'home',prompt:'When does this happen in our story?',picture:pictures[key],answer,result});
const read=(key,time,choices,result)=>({type:'read',place:'tower',prompt:'What time does the clock show?',picture:pictures[key],
  reference:parseTime(time),options:choices.map(value=>({id:value,label:value})),answer:time,result});
const clock=(key,start,due,step,result)=>({type:'clock',place:'tower',prompt:'Set the town clock',picture:pictures[key],
  start:parseTime(start),target:parseTime(due),step,result});
const day=(reference,shift,choices,result)=>({type:'day',place:'station',prompt:shift===1?'What day comes next?':'What day comes before?',
  reference,shift,options:choices.map(label=>({id:label,label})),answer:DAYS[(DAYS.indexOf(reference)+shift+7)%7],result});
const date=(prompt,reference,answer,result)=>({type:'date',place:'calendar',prompt,reference,answer,result});
const table=(prompt,rows,key,result)=>({type:'table',place:'school',prompt,rows,answer:key,result});
const duration=(key,start,minutes,result)=>({type:'duration',place:key==='bake'?'bakery':'station',
  prompt:key==='bake'?'Set the oven timer':'Count the minutes',picture:pictures[key],start:parseTime(start),minutes,
  target:parseTime(start)+minutes,result,decorate:key==='bake'});
const schoolRows=[moment('bell','8:00'),moment('reading','8:30'),moment('art','9:00')];
const marketRows=[moment('train','9:30'),moment('market','10:15'),moment('snack','10:45')];

export const PLACES={
  home:{name:'Story House',art:'place_home',background:'portrait_home'},
  tower:{name:'Clock Tower',art:'place_tower',background:'portrait_tower'},
  station:{name:'Day Train',art:'ui_train_engine',background:'portrait_station'},
  calendar:{name:'Calendar Station',art:'symbol_calendar',background:'portrait_school'},
  school:{name:'Timetable',art:'place_school',background:'portrait_school'},
  market:{name:'Market Stall',art:'place_bakery',background:'portrait_town'},
  bakery:{name:'Cupcake Bakery',art:'place_bakery',background:'portrait_bakery'}
};
export const DAYS_OUT=[
  {id:'school-day',title:'School Day',art:'portrait_school_story',tag:'Get to school on time',end:'You made it through the school day!',stops:['Home','School bell','Reading room','Bedtime'],tasks:[
    {...order(['wake','breakfast','school'],'Ready to leave!'),prompt:'Get ready for school'},
    clock('bell','7:00','8:00',60,'The school bell rings!'),
    {...table('Bring the book at 8:30',schoolRows,'reading','Story time can start!'),delivery:pictures.reading},
    {...part('sleep','night','Good night!'),prompt:'Tuck in when it’s night',bedtime:true}
  ]},
  {id:'market-trip',title:'Market Trip',art:'portrait_market_story',tag:'Catch the market train',end:'Your delivery made it to the market!',stops:['Departure board','Station clock','Train ride','Market stall'],tasks:[
    {...day('Saturday',1,['Sunday','Friday','Monday'],'Sunday is market day!'),board:true,prompt:'Set the sign for tomorrow'},
    clock('train','8:00','9:30',30,'The train is ready!'),
    {...duration('train','9:30',20,'The train has arrived!'),prompt:'Ride for 20 minutes'},
    {...table('Bring the basket when the market opens',marketRows,'market','The stall has its delivery!'),place:'market',
      delivery:picture('basket','Market basket','ui_wicker_basket')}
  ]},
  {id:'birthday',title:'Birthday',art:'portrait_birthday_story',tag:'Plan the party',end:'The party is ready!',stops:['Party month','Party date','Party clock','Bakery'],tasks:[
    {type:'month',place:'calendar',prompt:'Turn to the month after April',reference:'April',board:true,answer:'May',result:'The party is in May!'},
    date('Mark the day after May 14',[2026,4,14],[2026,4,15],'May 15 is party day!'),
    clock('party','3:00','4:05',5,'The party starts at 4:05!'),
    duration('bake','3:50',15,'Cupcakes ready at 4:05!')
  ]}
];

const week={type:'week',place:'station',prompt:'Build the week train',items:DAYS.map((label,i)=>({id:label,label,position:i+1})),result:'Seven days make one week!'};
const monthRounds=Array.from({length:4},(_,index)=>({type:'months',place:'calendar',prompt:'Put the months in order',
  items:MONTHS.slice(index*3,index*3+3).map((month,i)=>({id:month.name,label:month.name,position:index*3+i+1})),
  result:index===3?'Twelve months make a year!':MONTHS[index*3+2].name+' comes next.'}));
const afterLunch=part('snack','afternoon','Our snack is after lunch.');
afterLunch.picture={...afterLunch.picture,label:'After-lunch snack'};
const parts=[part('breakfast','morning','Breakfast starts our day.'),afterLunch,part('sleep','night','Bedtime is at night.')];

export const PRACTICE=[
  {id:'routines',title:'Story House',art:'place_home',end:'Story complete!',tasks:[
    ...parts,order(['socks','shoes','school'],'Socks, shoes, then school.'),
    {type:'gap',place:'home',prompt:'What goes on before shoes?',picture:pictures.shoes,
      options:[pictures.socks,pictures.school],answer:'socks',result:'Socks come first.'}
  ]},
  {id:'clocks',title:'Clock Tower',art:'place_tower',end:'Clock tower ready!',tasks:[
    read('school','8:00',['7:00','8:00','8:30'],'Eight o’clock.'),
    read('snack','2:30',['2:00','3:30','2:30'],'Half past two.'),
    clock('reading','1:00','2:15',5,'Quarter past two.'),
    clock('art','3:30','4:45',5,'Quarter to five.'),
    clock('party','4:00','5:20',5,'Twenty past five.')
  ]},
  {id:'week',title:'Day Train',art:'ui_train_engine',end:'Week train ready!',tasks:[
    week,day('Tuesday',1,['Monday','Wednesday','Friday'],'Wednesday comes after Tuesday.'),
    day('Friday',-1,['Saturday','Thursday','Tuesday'],'Thursday comes before Friday.'),
    day('Sunday',1,['Saturday','Monday','Tuesday'],'Monday starts a new week.')
  ]},
  {id:'calendar',title:'Calendar Station',art:'symbol_calendar',end:'Calendar ready!',tasks:[
    ...monthRounds,
    {type:'month',place:'calendar',prompt:'Which month starts the new year?',reference:'December',arrow:'→',
      options:['November','February','January'].map(label=>({id:label,label})),answer:'January',result:'January comes after December.'},
    date('Find May 14',[2026,4,null],[2026,4,14],'Found May 14!'),
    date('It’s April 30. Find tomorrow.',[2026,3,30],[2026,4,1],'Tomorrow is May 1.'),
    date('It’s May 1. Find yesterday.',[2026,4,1],[2026,3,30],'Yesterday was April 30.')
  ]},
  {id:'timetable',title:'Timetable',art:'place_school',end:'Day planned!',tasks:[
    table('What starts at 8:30?',schoolRows,'reading','Reading starts at 8:30.'),
    table('What happens just before snack?',marketRows,'market','The market opens before snack.'),
    duration('reading','9:45',30,'Reading ends at 10:15!')
  ]},
  {id:'bakery',title:'Cupcake Bakery',art:'place_bakery',end:'Treats delivered!',tasks:[
    duration('bake','2:00',10,'Cupcakes ready at 2:10!'),
    duration('bake','4:50',20,'Cupcakes ready at 5:10!')
  ]}
];
export const JOURNEYS=[...DAYS_OUT,...PRACTICE];
export const findJourney=id=>JOURNEYS.find(journey=>journey.id===id);
export const ordering=task=>['order','week','months'].includes(task.type);
export const SKY_STAGES=['morning','afternoon','night'];

export function beginTask(task){
  return {filled:[],time:task.start??0,month:task.type==='date'?task.reference.slice(0,2):null,
    board:task.bedtime?SKY_STAGES[0]:task.board?task.reference:null};
}

export function moveBoard(task,state,direction){
  if(task.bedtime){
    const index=SKY_STAGES.indexOf(state.board);
    state.board=SKY_STAGES[Math.min(index+1,SKY_STAGES.length-1)];
  }else{
    const labels=task.type==='day'?DAYS:MONTHS.map(month=>month.name);
    state.board=labels[(labels.indexOf(state.board)+direction+labels.length)%labels.length];
  }
}

export function canDeliver(task,item,slot){
  return Boolean(task.delivery&&task.delivery.id===item&&task.rows[slot]?.id===task.answer);
}

export function normalizedPlan(raw){
  const scores={},checkpoints={};
  for(const journey of JOURNEYS){
    const value=raw?.scores?.[journey.id];
    if(Number.isInteger(value)&&value>0)scores[journey.id]=value;
    const index=raw?.checkpoints?.[journey.id];
    if(Number.isInteger(index)&&index>=0&&index<journey.tasks.length)checkpoints[journey.id]=index;
  }
  return {scores,checkpoints};
}

export function putInOrder(task,state,id,slot){
  if(!ordering(task)||state.filled.length>=task.items.length||!Number.isInteger(slot)||slot!==state.filled.length||
    task.items[slot]?.id!==id)return false;
  state.filled.push(id);
  return true;
}
export function correctChoice(task,state,value){
  if(task.board||task.bedtime)return state.board===task.answer;
  switch(task.type){
    case 'date':return [state.month[0],state.month[1],Number(value)].every((part,index)=>part===task.answer[index]);
    case 'clock':return state.time===task.target;
    case 'duration':return state.time===task.target;
    default:return value===task.answer;
  }
}

export function nudgeTime(task,state,amount){
  state.time=task.type==='duration'
    ?Math.min(task.start+60,Math.max(task.start,state.time+amount))
    :wrapDial(state.time+amount);
}

export function turnMonth(state,amount){
  const date=new Date(Date.UTC(state.month[0],state.month[1]+amount,1));
  state.month=[date.getUTCFullYear(),date.getUTCMonth()];
}
