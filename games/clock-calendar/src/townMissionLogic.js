const bounded=n=>Math.max(0,Math.min(999,Math.trunc(Number(n)||0)));
export function normalizeTownMission(raw={}){raw=raw&&typeof raw==='object'?raw:{};return{day:bounded(raw.day),served:Math.max(0,Math.min(3,Math.trunc(Number(raw.served)||0))),stars:bounded(raw.stars),best:bounded(raw.best)};}
export function townOrder(day,index,place='bakery'){
 const step=day===0?60:day===1?30:day===2?15:5;
 const target=((day*85+index*125+180)/step|0)*step%720;
 return{target,start:(target+120+step)%720,snap:step===60?'hour':step===30?'half':step===15?'quarter':'five',step,title:place==='bakery'?['Birthday cake','Picnic treat','Party cupcake'][index]:['Wake the houses','Send the train','Light the town'][index],picture:place==='bakery'?'cupcake':['place_home','ui_train_engine','place_tower'][index]};
}
export function serveTownOrder(raw){const state=normalizeTownMission(raw);if(state.served===3)return state;return{...state,served:state.served+1,stars:state.stars+1,best:Math.max(state.best,state.served+1)};}
export function nextTownDay(raw){const state=normalizeTownMission(raw);return state.served===3?{...state,day:state.day+1,served:0}:state;}
