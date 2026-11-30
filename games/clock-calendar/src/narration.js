import {applyChildVoice} from '../../../shared/childVoice.js';
import {isAudioMuted} from './audio.js';
export function stopNarration(){try{window.speechSynthesis?.cancel();}catch{}}
export function say(text){if(isAudioMuted()||!text||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;try{stopNarration();const speech=new SpeechSynthesisUtterance(text);applyChildVoice(speech,window.speechSynthesis);window.speechSynthesis.speak(speech);}catch{}}

if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.hidden)stopNarration();});
