export const THEMES=[{id:'classic',name:'Sunny',cost:0,color:null},{id:'peach',name:'Peach',cost:40,color:'#ffd399'},{id:'lilac',name:'Lilac',cost:80,color:'#d4beff'},{id:'lagoon',name:'Lagoon',cost:120,color:'#9eefe0'}];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,Math.trunc(Number(n)||0)));
export function normalizeArcade(raw={}){raw=raw&&typeof raw==='object'?raw:{};const medals={};for(const[k,v]of Object.entries(raw.medals||{}))if(/^\d+$/.test(k)&&Number(k)<10000&&Number(v)>0)medals[k]=clamp(v,1,3);const themes=[...new Set(['classic',...(Array.isArray(raw.themes)?raw.themes:[]).filter(id=>THEMES.some(t=>t.id===id))])];return{themes,theme:themes.includes(raw.theme)?raw.theme:'classic',level:clamp(raw.level,0,9999),medals,coins:clamp(raw.coins,0,999999),plays:clamp(raw.plays,0,99999)};}
export function completeArcade(raw,level,stars=3){const p=normalizeArcade(raw);if(!Number.isInteger(level)||level<0||level>p.level)return p;p.medals[level]=Math.max(p.medals[level]||0,clamp(stars,1,3));p.coins+=5+clamp(stars,1,3)*5;p.level=Math.max(p.level,level+1);p.plays++;return p;}
export function randomFrom(seed){let value=(seed+1)>>>0;return()=>{value=(value*1664525+1013904223)>>>0;return value/4294967296;};}
export function makeSort(level,seed=0){const per=2+Math.min(3,Math.floor(level/4)),random=randomFrom(level*101+seed),items=[];for(let group=0;group<3;group++)for(let i=0;i<per;i++)items.push({id:group*per+i,group,sorted:false});for(let i=items.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[items[i],items[j]]=[items[j],items[i]];}return{items,per,counts:[0,0,0]};}
export function sortItem(model,id,group){const item=model.items.find(i=>i.id===id);if(!item||item.sorted||item.group!==group)return false;item.sorted=true;model.counts[group]++;return true;}
export function sortComplete(model){return model.items.every(i=>i.sorted);}
// N=0,E=1,S=2,W=3. A route is solved by connections, not a fixed rotation answer.
export function ports(tile){return tile.base.map(p=>(p+tile.rotation)%4);}
export function makeRoute(level,seed=0){const cols=4+Math.min(2,Math.floor(level/5)),rows=3,random=randomFrom(level*313+seed),middle=1,branch=level%2?0:2,path=[{x:0,y:middle},{x:1,y:middle},{x:1,y:branch}];for(let x=2;x<cols-1;x++)path.push({x,y:branch});path.push({x:cols-2,y:middle},{x:cols-1,y:middle});const direction=(a,b)=>b.x>a.x?1:b.x<a.x?3:b.y>a.y?2:0;const tiles=path.map((p,i)=>{const incoming=i?direction(p,path[i-1]):3,outgoing=i<path.length-1?direction(p,path[i+1]):1;return{...p,id:i,base:[incoming,outgoing],rotation:Math.floor(random()*4)};});if(tiles.every(t=>t.rotation===0))tiles[0].rotation=1;const model={cols,rows,tiles,path};if(connectedRoute(model))tiles[0].rotation=(tiles[0].rotation+1)%4;return model;}
export function connectedRoute(model){const visited=new Set(),result=[];let tile=model.tiles.find(t=>t.x===0&&t.y===1),incoming=3;while(tile&&!visited.has(tile.id)){visited.add(tile.id);const p=ports(tile);if(!p.includes(incoming))return null;result.push(tile);const out=p.find(v=>v!==incoming);if(tile.x===model.cols-1&&tile.y===1&&out===1)return result;const dx=[0,1,0,-1][out],dy=[-1,0,1,0][out];incoming=(out+2)%4;tile=model.tiles.find(t=>t.x===tile.x+dx&&t.y===tile.y+dy);}return null;}
export function makeRecipe(level){const kind=['pizza','sandwich','fruit'][Math.floor(level/3)%3],available=kind==='pizza'?[0,1,2,3,4].slice(0,Math.min(5,3+Math.floor(level/2))):kind==='sandwich'?[6,7,8,0,2]:[9,10,5];const random=randomFrom(level*131),pool=[...available];for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}const wanted=pool.slice(0,Math.min(available.length,3+Math.floor(level/4)));return{kind,unlocked:Math.min(11,3+Math.floor(level/2)),available,wanted,required:wanted.length,toppings:[],phase:'make',cooked:0,slices:0,toolReady:false};}
export function missingIngredients(recipe){return(recipe.wanted||[]).filter(id=>!recipe.toppings.some(t=>t.id===id));}
export function addIngredient(recipe,id,x=.5,y=.5){if(recipe.phase!=='make'||!Number.isInteger(id)||!(recipe.available||Array.from({length:recipe.unlocked},(_,i)=>i)).includes(id)||recipe.toppings.length>=18)return false;let spot={x:Math.max(.12,Math.min(.88,x)),y:Math.max(.12,Math.min(.88,y))};const clearance=p=>recipe.toppings.reduce((distance,t)=>Math.min(distance,Math.hypot(p.x-t.x,p.y-t.y)),1);if(clearance(spot)<.22){const candidates=Array.from({length:12},(_,i)=>({x:.5+Math.cos(i*Math.PI/6)*.32,y:.5+Math.sin(i*Math.PI/6)*.32}));spot=candidates.reduce((best,p)=>clearance(p)>clearance(best)?p:best,spot);}recipe.toppings.push({id,...spot});return true;}
export function beginCooking(recipe){if(recipe.phase!=='make'||recipe.toppings.length<recipe.required||missingIngredients(recipe).length)return false;recipe.phase=recipe.kind==='pizza'?'bake':'serve';return true;}
export function tickCooking(recipe,dt){if(recipe.phase!=='bake')return;recipe.cooked=Math.min(4,recipe.cooked+Math.max(0,Math.min(.1,dt)));if(recipe.cooked>=4)recipe.phase='slice';}
export function sliceRecipe(recipe){if(recipe.phase!=='slice')return false;recipe.slices++;if(recipe.slices>=4)recipe.phase='serve';return true;}

export function chooseTheme(raw,id){const p=normalizeArcade(raw),t=THEMES.find(t=>t.id===id);if(!t)return p;if(!p.themes.includes(id)){if(p.coins<t.cost)return p;p.coins-=t.cost;p.themes.push(id);}p.theme=id;return p;}

// A real swipe follows the pictured cutting guide. Reversing the swipe is fine.
export function cutRecipe(recipe,from,to,plate){
 if(recipe.phase!=='slice'||!from||!to||!plate?.r)return false;
 const dx=to.x-from.x,dy=to.y-from.y,length=Math.hypot(dx,dy);
 if(length<plate.r*.8)return false;
 const a=recipe.slices*Math.PI/4;
 if(Math.abs((dx*Math.cos(a)+dy*Math.sin(a))/length)<.76)return false;
 const t=Math.max(0,Math.min(1,((plate.x-from.x)*dx+(plate.y-from.y)*dy)/(length*length)));
 if(Math.hypot(from.x+dx*t-plate.x,from.y+dy*t-plate.y)>plate.r*.35)return false;
 return sliceRecipe(recipe);
}

export function shareRecipe(recipe,guest){if(recipe.phase!=="party"||![0,1].includes(guest))return false;recipe.shared??=[];if(recipe.shared.includes(guest))return false;recipe.shared.push(guest);return true;}
