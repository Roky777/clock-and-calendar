import assert from 'node:assert/strict';
import {LEVEL_PLACES,getOpenLevels,levelRoute,getActivityBank} from '../src/levelCatalog.js';
// Every content bank remains directly reachable without saved progress or a grade.
for(const place of ['home','tower','school','bakery']){
 const levels=getOpenLevels(place);assert.equal(levels.length,3);
 for(let i=0;i<3;i++){
  const route=levelRoute(place,i,{grade:'grade3'},'play');
  assert.equal(route.scene,levels[i].scene);
  assert.equal(getActivityBank(route.data.config),'grade'+(i+1));
  assert.equal(route.data.myDay,false);
 }
}
assert.equal(getActivityBank({grade:'grade3'}),'grade1');
for(let i=0;i<3;i++){
 const route=levelRoute('day',i,{},'play');assert.equal(route.data.myDay.dayIndex,i);assert.equal(route.data.myDay.stepIndex,0);assert.equal(getActivityBank(route.data.config),'grade1');
}
console.log('Open level routing passed: all 12 activities and all 3 story days accessible.');
