import{normalizeNavigation,mergeNavigation,nextNavigation}from './navigationLogic.js';
import {normalizeTrainProgress,mergeTrainProgress} from './trainLogic.js';
// Runtime store, adaptive state, sound toggle, & persistence bridge (localStorage + lib.saveUserGameState).
import {
  createInitialProgress, normalizeProgress, setGrade, awardStars, nextMyDayStep, getGradePreset,
} from './progressState.js';
import {
  createAdaptiveState, normalizeAdaptive, recordRoundMistakes,
} from './adaptiveState.js';
import { setAudioMuted, isAudioMuted, unlockAudio, sfx } from './audio.js';
import { FONT, attachPressEffect, transitionTo } from './uiArt.js';

const STORAGE_KEY = 'clock_town_progress_v1';
let hasLocalSave=false,forcedMute=false;
let state = {
  ...createInitialProgress(),
  adaptive: createAdaptiveState(),
  muted: false,
};

function syncConfigFromState() {
  if (window.gameConfig && typeof window.gameConfig === 'object') {

    window.gameConfig.audio = window.gameConfig.audio || {};
    window.gameConfig.audio.sound = !state.muted;
  }
}

function normalizeFull(raw) {
  const base = normalizeProgress(raw);
  return {
    ...base,
    adaptive: normalizeAdaptive(raw?.adaptive),
    muted: Boolean(raw?.muted),
    train: normalizeTrainProgress(raw?.train),
    navigation:normalizeNavigation(raw?.navigation),
    storyVisits:Object.fromEntries([0,1,2].map(day=>[day,Math.max(0,Math.trunc(Number(raw?.storyVisits?.[day])||0))])),
  };
}

export function loadProgressSync(config) {
  let saved=false;
  try {
    const raw = window.localStorage?.getItem(STORAGE_KEY);
    if (raw) {state = normalizeFull(JSON.parse(raw));saved=true;}
  } catch (_) {}
  hasLocalSave=saved;forcedMute=config?.audio?.sound===false;
  if(config?.audio?.sound===false)state={...state,muted:true};
  else if(!saved&&config?.audio?.sound===true)state={...state,muted:false};
  setAudioMuted(state.muted);
  return state;
}

export async function syncRemoteProgress() {
  try {
    const response = await window.lib?.getUserGameState?.();const remote=response?.state??response;
    if (remote && typeof remote === 'object') {
      const merged = normalizeFull({
        grade: state.grade || remote.grade,
        stars: {
          home: Math.max(state.stars.home, Number(remote.stars?.home) || 0),
          tower: Math.max(state.stars.tower, Number(remote.stars?.tower) || 0),
          school: Math.max(state.stars.school, Number(remote.stars?.school) || 0),
          bakery: Math.max(state.stars.bakery, Number(remote.stars?.bakery) || 0),
        },
        stickers: [...(state.stickers || []), ...(Array.isArray(remote.stickers) ? remote.stickers : [])],
        adaptive: state.adaptive,
        muted: forcedMute?true:hasLocalSave?state.muted:typeof remote.muted==='boolean'?remote.muted:state.muted,
        train: mergeTrainProgress(state.train,remote.train),
        navigation:mergeNavigation(state.navigation,remote.navigation),
        storyVisits:Object.fromEntries([0,1,2].map(day=>[day,Math.max(state.storyVisits?.[day]||0,Number(remote.storyVisits?.[day])||0)])),
      });
      state = merged;setAudioMuted(state.muted);
    }
  } catch (_) {}
  return state;
}

let pendingRemote=null,remoteSave=null;
function persist(){try{window.localStorage?.setItem(STORAGE_KEY,JSON.stringify(state));}catch{}pendingRemote=JSON.parse(JSON.stringify(state));if(remoteSave)return;remoteSave=(async()=>{while(pendingRemote){const snapshot=pendingRemote;pendingRemote=null;try{await window.lib?.saveUserGameState?.(snapshot);}catch{}}})().finally(()=>{remoteSave=null;});}
export async function flushProgress(){await remoteSave;}

export function getProgress() {
  return state;
}

export function getDifficultyOffset() {
  return state.adaptive?.difficultyOffset || 0;
}

export function recordRoundOutcome(mistakes) {
  state = { ...state, adaptive: recordRoundMistakes(state.adaptive, mistakes) };
  persist();
  return state.adaptive.difficultyOffset;
}

export function toggleSound() {
  const next = !isAudioMuted();
  setAudioMuted(next);
  state = { ...state, muted: next };
  syncConfigFromState();
  persist();
  return next;
}

export function chooseGrade(grade) {
  state = { ...state, ...setGrade(state, grade) };
  syncConfigFromState();
  persist();
  return state;
}

export function earnStars(placeId, count) {
  state = { ...state, ...awardStars(state, placeId, count) };
  persist();
  return state;
}

export function earnSticker(dayId) {
  if (dayId && !state.stickers.includes(dayId)) {
    state = { ...state, stickers: [...state.stickers, dayId] };
    persist();
  }
  return state;
}

export function getNextAdventureScene(currentPlaceId) {
  return nextMyDayStep(currentPlaceId);
}

/** Shared bottom-left chunky glossy MAP button (>=96x96 touch target). */
export function makeMapButton(scene,config,mode){const btn=scene.add.container(62,58).setDepth(90),g=scene.add.graphics();g.fillStyle(0xfffcf0).fillCircle(0,0,45);g.lineStyle(3,0x355262).strokeCircle(0,0,45);g.fillStyle(0x349ba7).fillRoundedRect(-18,-23,12,46,3).fillRoundedRect(6,-23,12,46,3);btn.add(g);btn.setName('pause-game').setSize(104,104);if(mode!=='edit')btn.setInteractive({useHandCursor:true}).on('pointerdown',()=>{scene.scene.launch('PauseOverlay',{resumeKey:scene.scene.key});scene.scene.pause();});return btn;}

export function makeSoundToggleButton(scene,mode,x=658,y=58){if(window.__STANDALONE)return null;
 x=658;y=58;
 const btn=scene.add.container(x,y).setDepth(30),g=scene.add.graphics();const render=()=>{const muted=isAudioMuted();g.clear();g.fillStyle(0xfffcf0).fillCircle(0,0,45);g.lineStyle(4,0x25233a).strokeCircle(0,0,45);g.fillStyle(muted?0xb7b7c7:0x00bde9).fillPoints([{x:-26,y:-11},{x:-13,y:-11},{x:5,y:-27},{x:5,y:27},{x:-13,y:11},{x:-26,y:11}],true);g.lineStyle(4,0x25233a).strokePoints([{x:-26,y:-11},{x:-13,y:-11},{x:5,y:-27},{x:5,y:27},{x:-13,y:11},{x:-26,y:11}],true);if(muted){g.lineStyle(5,0xff664d);g.lineBetween(16,-13,34,13);g.lineBetween(34,-13,16,13);}else{g.lineStyle(4,0x25233a);g.beginPath();g.arc(8,0,18,-.8,.8);g.strokePath();g.beginPath();g.arc(8,0,30,-.8,.8);g.strokePath();}};render();btn.add(g);btn.setName('nav-sound');btn.setSize(104,104);if(mode!=='edit'){btn.setInteractive({useHandCursor:true});attachPressEffect(scene,btn);btn.on('pointerdown',()=>{unlockAudio();const muted=toggleSound();render();if(!muted)sfx.press();});}return btn;
}

let trainSaveTimer=null;
export function getTrainProgress(){return normalizeTrainProgress(state.train);}
export function saveTrainSession(mission,session){const train=getTrainProgress();train.lastMission=mission;train.sessions[mission]=session;state={...state,train:normalizeTrainProgress(train)};try{window.localStorage?.setItem(STORAGE_KEY,JSON.stringify(state));}catch{}clearTimeout(trainSaveTimer);trainSaveTimer=setTimeout(()=>{trainSaveTimer=null;persist();},800);}
export function flushTrainProgress(){if(trainSaveTimer){clearTimeout(trainSaveTimer);trainSaveTimer=null;persist();}}
export function recordTrainWin(mission){clearTimeout(trainSaveTimer);trainSaveTimer=null;const train=getTrainProgress();train.clears[mission]++;delete train.sessions[mission];train.lastMission=Math.min(5,mission+1);state={...state,train};persist();return train;}

export function getNavigation(){return normalizeNavigation(state.navigation);}
export function getStoryVisits(){return state.storyVisits||{};}
export function recordStoryVisit(day){state={...state,storyVisits:{...state.storyVisits,[day]:(state.storyVisits?.[day]||0)+1}};persist();}
export function rememberNavigation(key,round=0){const navigation=normalizeNavigation({...getNavigation(),resume:{key,round},updatedAt:Date.now()});state={...state,navigation};persist();}
export function completeNavigation(key){state={...state,navigation:nextNavigation(state.navigation,key)};persist();return state.navigation;}
