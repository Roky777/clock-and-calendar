import test from 'node:test';
import assert from 'node:assert/strict';
import {MON_TO_SUN,MONTHS} from '../src/calendarLogic.js';
import {formatDigital,parseTime} from '../src/clockMath.js';
import {DAYS_OUT,PRACTICE,beginTask,canDeliver,correctChoice,findJourney,moveBoard,normalizedPlan,nudgeTime,putInOrder,turnMonth} from '../src/portrait-plan.js';

test('all three portrait stories combine distinct skills and use reachable clock targets',()=>{
  assert.deepEqual(DAYS_OUT.map(day=>day.id),['school-day','market-trip','birthday']);
  for(const day of DAYS_OUT){
    assert.equal(day.stops.length,day.tasks.length);
    assert.ok(new Set(day.tasks.map(task=>task.type)).size>=4);
    for(const task of day.tasks.filter(task=>task.type==='clock')){
      assert.equal(task.target%task.step,0);
      assert.equal(correctChoice(task,beginTask(task)),false);
    }
  }
});

test('the departure sign and party calendar follow real weekday and month order',()=>{
  const [market,birthday]=DAYS_OUT.slice(1);
  for(const journey of [market,birthday]){
    const task=journey.tasks[0],state=beginTask(task);
    assert.equal(state.board,task.reference);
    assert.equal(correctChoice(task,state),false);
    moveBoard(task,state,1);
    assert.equal(correctChoice(task,state),true);
    moveBoard(task,state,-1);
    assert.equal(state.board,task.reference);
  }
  const nextYear={...birthday.tasks[0],reference:'December',answer:'January'};
  const state=beginTask(nextYear);
  moveBoard(nextYear,state,1);
  assert.equal(correctChoice(nextYear,state),true);
});

test('a delivery requires its prop and the scheduled slot, and bedtime waits for night',()=>{
  for(const journey of DAYS_OUT.slice(0,2)){
    const task=journey.tasks.find(task=>task.delivery);
    const slot=task.rows.findIndex(row=>row.id===task.answer);
    assert.equal(canDeliver(task,task.delivery.id,slot),true);
    assert.equal(canDeliver(task,task.delivery.id,(slot+1)%task.rows.length),false);
    assert.equal(canDeliver(task,'',slot),false);
  }
  const task=DAYS_OUT[0].tasks.at(-1),state=beginTask(task);
  moveBoard(task,state,1);
  assert.equal(state.board,'afternoon');
  assert.equal(correctChoice(task,state),false);
  moveBoard(task,state,1);
  moveBoard(task,state,1);
  assert.equal(state.board,'night');
  assert.equal(correctChoice(task,state),true);
});

test('picture sorting and the week train preserve progress through an incorrect move',()=>{
  const task=findJourney('week').tasks[0],state=beginTask(task);
  assert.deepEqual(task.items.map(item=>item.id),MON_TO_SUN);
  assert.equal(putInOrder(task,state,'Tuesday',0),false);
  assert.equal(putInOrder(task,state,'Monday',1),false);
  assert.equal(putInOrder(task,state,'Monday',0),true);
  assert.equal(putInOrder(task,state,'Monday',0),false);
  assert.deepEqual(state.filled,['Monday']);
  task.items.slice(1).forEach((item,i)=>assert.equal(putInOrder(task,state,item.id,i+1),true));
  assert.equal(state.filled.length,7);
});

test('calendar covers twelve months and requires the right month for a date',()=>{
  const tasks=PRACTICE.find(journey=>journey.id==='calendar').tasks;
  assert.deepEqual(tasks.filter(task=>task.type==='months').flatMap(task=>task.items.map(item=>item.id)),MONTHS.map(month=>month.name));
  const tomorrow=tasks.find(task=>task.reference?.[2]===30);
  const state=beginTask(tomorrow);
  assert.equal(correctChoice(tomorrow,state,1),false);
  turnMonth(state,1);
  assert.equal(correctChoice(tomorrow,state,1),true);
  assert.equal(correctChoice(tomorrow,state,2),false);
  state.month=[2026,11];
  turnMonth(state,1);
  assert.deepEqual(state.month,[2027,0]);
});

test('elapsed time is counted over the hour and a close answer can be retried',()=>{
  const task=findJourney('birthday').tasks.at(-1),state=beginTask(task);
  for(let i=0;i<2;i++)nudgeTime(task,state,5);
  assert.equal(formatDigital(state.time),'4:00');
  assert.equal(correctChoice(task,state),false);
  nudgeTime(task,state,5);
  assert.equal(formatDigital(state.time),'4:05');
  assert.equal(correctChoice(task,state),true);
  nudgeTime(task,state,5);
  assert.equal(correctChoice(task,state),false);
  nudgeTime(task,state,-50);
  assert.equal(state.time,parseTime('3:50'));
  const midnight={...task,start:parseTime('11:55'),target:parseTime('11:55')+15};
  const wrap=beginTask(midnight);
  nudgeTime(midnight,wrap,15);
  assert.equal(formatDigital(wrap.time),'12:10');
  assert.equal(correctChoice(midnight,wrap),true);
});

test('the portrait save keeps checkpoints for multiple journeys and drops invalid records',()=>{
  assert.deepEqual(normalizedPlan({
    checkpoints:{'school-day':2,calendar:4,week:100,unknown:0},
    scores:{'market-trip':1,vague:99,clocks:-1},
  }),{checkpoints:{'school-day':2,calendar:4},scores:{'market-trip':1}});
});
