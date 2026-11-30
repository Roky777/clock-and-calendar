import assert from 'node:assert/strict';
import {getPictureRounds,getStoryRound,answerIsCorrect,dropIsCorrect,minuteSteps,shufflePictures} from '../src/pictureLogic.js';
for(const place of ['home','tower','school','bakery'])for(let level=1;level<=3;level++){
 const rounds=getPictureRounds(place,level);assert.equal(rounds.length,3);
 for(const q of rounds){
  if(q.items){assert.equal(new Set(q.items.map(v=>v.id)).size,q.items.length);assert.ok(q.items.length<=7);}
  if(q.target!==undefined){assert.ok(q.target>=0&&q.target<720);assert.ok(answerIsCorrect(q,q.target));assert.equal(answerIsCorrect(q,(q.target+5)%720),false);}
  if(q.kind==='timer'){assert.equal(q.end-q.start,q.steps*5);assert.ok(q.choices.includes(q.answer));assert.ok(answerIsCorrect(q,q.steps));}
  if(q.kind==='gap'){assert.equal(q.choices.filter(v=>v.id===q.answer).length,1);assert.notEqual(q.reference.id,q.answer);const at=q.sequence.findIndex(v=>v.id===q.reference.id);assert.equal(q.sequence[at+(q.direction==='before'?-1:1)].id,q.answer);assert.ok(q.choices.every(v=>v.id!==q.reference.id));}
  if(q.kind==='date'){assert.ok(q.focus.includes(q.targetDay));assert.ok(answerIsCorrect(q,q.targetDay));if(q.referenceDay)assert.equal(q.targetDay,q.referenceDay+1);}
 }
}
assert.deepEqual(getPictureRounds('home',1).map(q=>q.kind),['sort','sort','sort']);
assert.equal(getPictureRounds('home',2)[0].kind,'order');assert.equal(getPictureRounds('home',3)[0].kind,'gap');
assert.equal(getPictureRounds('bakery',2)[0].kind,'timer');assert.ok(getPictureRounds('bakery',3).every(q=>q.target===(q.start+q.steps*5)%720));
for(let day=0;day<3;day++){assert.equal(getStoryRound(day,0).kind,'order');assert.equal(getStoryRound(day,1).kind,'setClock');assert.equal(getStoryRound(day,2).kind,'dayParts');const schedule=getStoryRound(day,2);assert.deepEqual(schedule.items.map(v=>v.target),['morning','afternoon','night']);}
assert.equal(getStoryRound(2,0).items.at(-1).image,'cupcake');
for(let visit=0;visit<25;visit++){const clock=getStoryRound(0,1,visit);assert.ok(clock.target>=0&&clock.target<720);assert.equal(clock.target%5,0);assert.equal(clock.snap,visit===0?'hour':visit<3?'half':'five');}
assert.notEqual(getStoryRound(0,1,0).target,getStoryRound(0,1,1).target);
assert.deepEqual(minuteSteps(715,3),[0,5,10]);assert.ok(dropIsCorrect('Monday','Monday'));assert.equal(dropIsCorrect('Monday','Tuesday'),false);
const data=[{id:1},{id:2},{id:3}];assert.deepEqual(shufflePictures(data,()=>.999).map(v=>v.id),[2,3,1]);assert.deepEqual(data.map(v=>v.id),[1,2,3]);
console.log('Picture curriculum: all 12 activities, unambiguous answers, clock wraparound and all 3 story stages passed.');
