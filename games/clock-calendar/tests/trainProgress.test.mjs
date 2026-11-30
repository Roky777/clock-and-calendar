import assert from 'node:assert/strict';
let stored=null,remote=null;
globalThis.window={localStorage:{getItem:()=>stored,setItem:(_,s)=>stored=s},lib:{saveUserGameState:s=>{remote=s}},gameConfig:{audio:{sound:false}}};
const {loadProgressSync,getTrainProgress,saveTrainSession,flushTrainProgress,recordTrainWin}=await import('../src/gameStore.js');
loadProgressSync({audio:{sound:false}});
const session={seed:173,rotations:Array.from({length:25},(_,i)=>i%4),delivered:1};
saveTrainSession(4,session);assert.equal(JSON.parse(stored).train.sessions[4].delivered,1);loadProgressSync({audio:{sound:false}});assert.deepEqual(getTrainProgress().sessions[4],session);assert.equal(getTrainProgress().lastMission,4);
flushTrainProgress();assert.ok(remote);recordTrainWin(4);assert.equal(getTrainProgress().clears[4],1);assert.equal(getTrainProgress().sessions[4],undefined);loadProgressSync({audio:{sound:false}});assert.equal(getTrainProgress().clears[4],1);assert.equal(getTrainProgress().lastMission,5);
console.log('Train progress: track edits and deliveries survive reload; wins clear sessions and persist completion.');
