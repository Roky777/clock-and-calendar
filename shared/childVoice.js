// Keep Sproutville's established voice selection and delivery across the games.
// The actual voice is supplied by the browser/device; no remote voice service.
export const CHILD_VOICE = Object.freeze({rate:0.88,pitch:1.25,volume:1});
export function chooseChildVoice(voices=[]){
 return voices.find(voice=>/en[-_](US|GB|IN)/i.test(voice.lang)&&/female|samantha|zira|google/i.test(voice.name))
  ||voices.find(voice=>/^en/i.test(voice.lang))||null;
}
export function applyChildVoice(utterance,synth){
 Object.assign(utterance,CHILD_VOICE);
 const voice=chooseChildVoice(synth?.getVoices?.()||[]);
 if(voice)utterance.voice=voice;
 utterance.lang=voice?.lang||'en-US';
 return utterance;
}
export function speakChild(text){
 if(typeof window==='undefined'||!text||!window.speechSynthesis||typeof window.SpeechSynthesisUtterance!=='function')return null;
 try{const synth=window.speechSynthesis;synth.cancel();const utterance=applyChildVoice(new window.SpeechSynthesisUtterance(String(text)),synth);synth.speak(utterance);return utterance;}catch{return null;}
}
