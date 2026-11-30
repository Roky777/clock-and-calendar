import {LEARNING} from './pictureLogic.js';
// Open activity library. Legacy question-bank names are internal content adapters only.
export const LEVEL_PLACES = Object.freeze({
 home:{title:'Home',scene:'PicturePlay',icon:'place_home',levels:['Morning & night','A busy day','Minute by minute']},
 tower:{title:'Clock Tower',scene:'PicturePlay',icon:'place_tower',levels:['On the hour','Half past','Five-minute time']},
 school:{title:'School',scene:'PicturePlay',icon:'place_school',levels:['The Week Train','Months & dates','School timetable']},
 bakery:{title:"Coco's Bakery",scene:'PicturePlay',icon:'place_bakery',levels:['Cupcake clocks','Bake & wait','Kitchen timers']},
 day:{title:'My Day',scene:'PicturePlay',icon:'routine_wake',levels:['School Day','Weekend Day','Birthday Day']},
});
export function getActivityBank(config={}){const level=Number(config.activityLevel);return 'grade'+(Number.isInteger(level)&&level>=1&&level<=3?level:1);}
export function getOpenLevels(place){const entry=LEVEL_PLACES[place]||LEVEL_PLACES.home;return (LEARNING[place]?.map(v=>v.title)||entry.levels).map((title,index)=>({title,index,scene:place==='school'&&index===0?'TrainRoute':entry.scene,icon:entry.icon}));}
export function levelRoute(place,index,config={},mode='play'){
 const selected=getOpenLevels(place)[Math.max(0,Math.min(2,Math.trunc(Number(index)||0)))];
 return {scene:selected.scene,data:{place:place==='day'?'home':place,level:place==='day'?1:selected.index+1,story:place==='day'?{day:selected.index,step:0}:null,config:{...config,activityLevel:place==='day'?1:selected.index+1},mode,myDay:place==='day'?{dayIndex:selected.index,stepIndex:0,mistakes:0}:false}};
}
