import assert from 'node:assert/strict';
let saved=JSON.stringify({muted:true});const spoken=[];let cancelled=0;
class Utterance{constructor(text){this.text=text;}}
globalThis.SpeechSynthesisUtterance=Utterance;globalThis.window={gameConfig:{audio:{sound:true}},localStorage:{getItem:()=>saved,setItem:(_,v)=>{saved=v}},SpeechSynthesisUtterance:Utterance,speechSynthesis:{cancel:()=>cancelled++,getVoices:()=>[],speak:u=>spoken.push(u.text)}};
const {loadProgressSync,toggleSound}=await import('../src/gameStore.js');const {isAudioMuted,setAudioMuted}=await import('../src/audio.js');const {say}=await import('../src/narration.js');
loadProgressSync({audio:{sound:true}});assert.equal(isAudioMuted(),true,'saved mute must survive a new visit');say('Muted help');assert.equal(spoken.length,0);
saved=null;loadProgressSync({audio:{sound:true}});assert.equal(isAudioMuted(),false);say('Move the hands.');assert.deepEqual(spoken,['Move the hands.']);
toggleSound();assert.equal(isAudioMuted(),true);assert.equal(JSON.parse(saved).muted,true);loadProgressSync({audio:{sound:true}});assert.equal(isAudioMuted(),true);
setAudioMuted(false);loadProgressSync({audio:{sound:false}});assert.equal(isAudioMuted(),true);assert.ok(cancelled>0);
console.log('Saved mute, explicit sound-off and optional narration gating passed without producing audio.');
