// Deterministic, solvable route-planning puzzles. All six missions are open.
export const TRAIN_MISSIONS=6;
export const VECTORS=[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}];
export const opposite=d=>(d+2)%4;
export const indexOf=(x,y)=>y*5+x;
export function nextDay(day,step=1){return((day+step)%7+7)%7;}
export function seededRandom(seed){let n=(seed>>>0)+0x6d2b79f5;return()=>{n+=0x6d2b79f5;let t=n;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
const direction=(a,b)=>{const ax=a%5,ay=Math.floor(a/5),bx=b%5,by=Math.floor(b/5);return bx>ax?1:bx<ax?3:by>ay?2:0;};
export function ports(cell,rotation=cell.rotation){if(cell.kind==='station')return[3];if(cell.kind==='I')return rotation%2?[0,2]:[1,3];if(cell.kind==='L')return[(0+rotation)%4,(3+rotation)%4];if(cell.kind==='switch')return[3,[1,0,2][rotation%3]];return[];}
export function orientation(kind,wanted){const count=kind==='I'?2:kind==='L'?4:3;for(let r=0;r<count;r++)if(ports({kind,rotation:r}).every(p=>wanted.includes(p)))return r;return 0;}
export function stationPlan(board,delivered=0){const goals=board.mission<4?[[1],[0],[2],[board.seed%2?2:0]][board.mission]:board.mission===4?[0,2,1]:[2,0,1];let current=board.initialDay;for(let i=0;i<delivered;i++)current=nextDay(current,board.mission>=3&&(i+board.seed)%2===0?-1:1);const step=board.mission>=3&&(delivered+board.seed)%2===0?-1:1,target=nextDay(current,step),goal=goals[Math.min(delivered,goals.length-1)],labels=[];labels[goal]=target;labels[(goal+1)%3]=current;labels[(goal+2)%3]=nextDay(current,step*2);return{current,target,step,goal,labels,total:goals.length};}
export function createTrainBoard(mission=0,seed=0){
 const m=Math.max(0,Math.min(5,Math.trunc(Number(mission)||0))),s=Math.max(0,Math.trunc(Number(seed)||0)),random=seededRandom(s+m*101),pivot=m>=3?2:1;
 const prefix=Array.from({length:pivot+1},(_,x)=>indexOf(x,2));
 const middle=[...prefix,...Array.from({length:4-pivot},(_,i)=>indexOf(pivot+1+i,2))];
 const top=[...prefix,indexOf(pivot,1),indexOf(pivot,0),...Array.from({length:4-pivot},(_,i)=>indexOf(pivot+1+i,0))];
 const bottom=[...prefix,indexOf(pivot,3),indexOf(pivot,4),...Array.from({length:4-pivot},(_,i)=>indexOf(pivot+1+i,4))];
 const paths=m===0?[[],middle,[]]:m===1?[top,middle,[]]:[top,middle,bottom];
 const cells=Array.from({length:25},(_,i)=>({index:i,kind:'empty',rotation:0,fixed:true,obstacle:null})),sets=Array.from({length:25},()=>new Set());
 for(const path of paths)path.forEach((cell,i)=>{sets[cell].add(i?direction(cell,path[i-1]):3);if(i<path.length-1)sets[cell].add(direction(cell,path[i+1]));});
 [0,2,4].forEach((row,station)=>{const c=cells[indexOf(4,row)];c.kind='station';c.station=station;});
 cells.forEach((cell,i)=>{const connections=[...sets[i]];if(cell.kind==='station')return;if(!connections.length){if(random()<.22)cell.obstacle=random()<.5?'tree':'rock';return;}cell.kind=connections.length>2?'switch':connections[0]%2===connections[1]%2?'I':'L';cell.rotation=orientation(cell.kind,connections);cell.baseRotation=cell.rotation;cell.fixed=i===indexOf(0,2);});
 const board={mission:m,seed:s,initialDay:(s+m)%7,start:indexOf(0,2),cells,paths,pivot};
 const plan=stationPlan(board),solution=solutionForStation(board,plan.goal),mutable=solution.filter(v=>!cells[v.index].fixed&&cells[v.index].kind!=='station');
 for(const cell of cells)if(!cell.fixed)cell.rotation=Math.floor(random()*(cell.kind==='I'?2:cell.kind==='L'?4:3));
 const needed=Math.min(m===0?2:m===1?3:m===2?4:5,mutable.length);let wrong=mutable.filter(v=>cells[v.index].rotation!==v.rotation).length;
 for(const v of mutable){if(wrong>=needed)break;if(cells[v.index].rotation===v.rotation){const c=cells[v.index],n=c.kind==='I'?2:c.kind==='L'?4:3;c.rotation=(c.rotation+1)%n;wrong++;}}
 return board;
}
export function solutionForStation(board,station){const path=board.paths[station]||[];return path.map((index,i)=>{const cell=board.cells[index];if(cell.kind==='station')return{index,rotation:0};const wanted=[i?direction(index,path[i-1]):3,direction(index,path[i+1])];return{index,rotation:orientation(cell.kind,wanted)};});}
export function rotateRail(board,index){const cell=board.cells[index];if(!cell||cell.fixed||cell.kind==='empty'||cell.kind==='station')return false;const count=cell.kind==='I'?2:cell.kind==='L'?4:3;cell.rotation=(cell.rotation+1)%count;return true;}
export function traceTrain(board){let index=board.start,entry=3;const seen=new Set(),segments=[];for(let n=0;n<30;n++){
 const cell=board.cells[index];if(!cell||seen.has(index))return{type:'loop',segments,fault:index};seen.add(index);const open=ports(cell);if(!open.includes(entry))return{type:'broken',segments,fault:index};if(cell.kind==='station'){segments.push({index,entry,exit:null});return{type:'station',station:cell.station,segments};}
 const exit=open.find(d=>d!==entry);if(exit===undefined)return{type:'broken',segments,fault:index};segments.push({index,entry,exit});const v=VECTORS[exit],x=index%5+v.x,y=Math.floor(index/5)+v.y;if(x<0||x>4||y<0||y>4)return{type:'broken',segments,fault:index};const next=indexOf(x,y);if(board.cells[next].kind==='empty')return{type:'broken',segments,fault:index};index=next;entry=opposite(exit);
 }return{type:'loop',segments,fault:index};}
export function firstRouteHint(board,goal){return solutionForStation(board,goal).find(v=>!board.cells[v.index].fixed&&board.cells[v.index].kind!=='station'&&board.cells[v.index].rotation!==v.rotation)||null;}
export function railPoints(entry,exit,size=112,start=false,end=false){const h=size/2,a=start?{x:0,y:0}:{x:VECTORS[entry].x*h,y:VECTORS[entry].y*h},b=end?{x:-20,y:0}:{x:VECTORS[exit].x*h,y:VECTORS[exit].y*h},curved=!start&&!end&&opposite(entry)!==exit,out=[];for(let i=0;i<=18;i++){const t=i/18,u=1-t;out.push(curved?{x:u*u*a.x+t*t*b.x,y:u*u*a.y+t*t*b.y}:{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});}return out;}
export function trainMotion(trace,{size=112,x=136,y=430}={}){const points=[];let distance=0;trace.segments.forEach((segment,i)=>{const cx=x+(segment.index%5)*size,cy=y+Math.floor(segment.index/5)*size;for(const p of railPoints(segment.entry,segment.exit,size,i===0,segment.exit===null)){const point={x:cx+p.x,y:cy+p.y};if(points.length){const prev=points.at(-1);const d=Math.hypot(point.x-prev.x,point.y-prev.y);if(d<.01)continue;distance+=d;}points.push({...point,distance});}});return{points,length:distance};}
export function pointOnMotion(motion,distance){const pts=motion.points;if(!pts.length)return{x:0,y:0,angle:90};if(distance<0&&pts.length>1){const a=pts[0],b=pts[1],length=Math.hypot(b.x-a.x,b.y-a.y)||1;return{x:a.x+(b.x-a.x)/length*distance,y:a.y+(b.y-a.y)/length*distance,angle:Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI+90};}const d=Math.max(0,Math.min(motion.length,distance));let index=pts.findIndex(p=>p.distance>=d);if(index<1)index=1;if(index>=pts.length)index=pts.length-1;const a=pts[index-1]||pts[0],b=pts[index]||a,t=b.distance>a.distance?(d-a.distance)/(b.distance-a.distance):0;return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,angle:Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI+90};}
export function normalizeTrainProgress(raw){const clears=Array.from({length:6},(_,i)=>Math.max(0,Math.min(100000,Math.trunc(Number(raw?.clears?.[i])||0)))),sessions={};for(let m=0;m<6;m++){const a=raw?.sessions?.[m];if(a&&Number.isInteger(a.seed)&&a.seed>=0&&Array.isArray(a.rotations)&&a.rotations.length===25)sessions[m]={seed:Math.min(a.seed,10000000),rotations:a.rotations.map(v=>Math.max(0,Math.trunc(Number(v)||0))%4),delivered:Math.max(0,Math.min(m<4?0:2,Math.trunc(Number(a.delivered)||0)))};}return{clears,sessions,lastMission:Math.max(0,Math.min(5,Math.trunc(Number(raw?.lastMission)||0)))};}

export function mergeTrainProgress(local,remote){const a=normalizeTrainProgress(local),b=normalizeTrainProgress(remote),sessions={};for(let m=0;m<6;m++){const preferred=b.clears[m]>a.clears[m]?b.sessions[m]:a.sessions[m]||b.sessions[m];if(preferred)sessions[m]=preferred;}return normalizeTrainProgress({clears:a.clears.map((v,i)=>Math.max(v,b.clears[i])),sessions,lastMission:a.clears.reduce((s,v)=>s+v,0)>=b.clears.reduce((s,v)=>s+v,0)?a.lastMission:b.lastMission});}
