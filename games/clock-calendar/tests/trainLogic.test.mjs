import assert from 'node:assert/strict';
import {createTrainBoard,ports,rotateRail,traceTrain,solutionForStation,stationPlan,firstRouteHint,trainMotion,pointOnMotion,nextDay,normalizeTrainProgress,mergeTrainProgress} from '../src/trainLogic.js';
for(let mission=0;mission<6;mission++)for(let seed=0;seed<80;seed++){
 const b=createTrainBoard(mission,seed);assert.equal(b.cells.length,25);const start=b.cells[b.start];assert.ok(start.fixed);assert.equal(rotateRail(b,b.start),false);assert.ok(firstRouteHint(b,stationPlan(b).goal));
 for(let delivered=0;delivered<stationPlan(b).total;delivered++){
  const goal=stationPlan(b,delivered);assert.equal(new Set(goal.labels).size,3);assert.equal(goal.labels[goal.goal],nextDay(goal.current,goal.step));
  for(const step of solutionForStation(b,goal.goal))b.cells[step.index].rotation=step.rotation;
  const result=traceTrain(b);assert.equal(result.type,'station');assert.equal(result.station,goal.goal);assert.ok(result.segments.length<=25);
  const motion=trainMotion(result);assert.ok(motion.length>300);for(let i=0;i<=10;i++){const p=pointOnMotion(motion,motion.length*i/10);assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.angle));}assert.ok(pointOnMotion(motion,-94).x<pointOnMotion(motion,0).x);
 }
 for(const c of b.cells)if(!c.fixed){const before=ports(c);rotateRail(b,c.index);assert.ok(ports(c).length===before.length);}assert.ok(['station','broken','loop'].includes(traceTrain(b).type));
}
assert.equal(nextDay(6),0);assert.equal(nextDay(0,-1),6);assert.deepEqual(normalizeTrainProgress({clears:[-1,2],lastMission:99}).clears,[0,2,0,0,0,0]);
const progress=mergeTrainProgress({clears:[1,0]},{clears:[0,2],lastMission:2});assert.deepEqual(progress.clears,[1,2,0,0,0,0]);assert.equal(progress.lastMission,2);
console.log('Train routing: 480 generated boards, all delivery solutions, bounded traces, smooth motion, weekday wraparound and progress merging passed.');
