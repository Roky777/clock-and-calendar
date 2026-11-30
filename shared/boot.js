import {mergeGameSave} from './saveState.js';
import {finishLaunch, loadLaunchScene, setLaunchProgress, showLaunchError} from './launch.js';
// Browser-hosted replacement for the small platform services these games use.
// Every asset resolves within this repository. No account or remote API is needed.
const gameURL = new URL('./', location.href);
const slug = gameURL.pathname.split('/').filter(Boolean).at(-1);
const key = 'little-world:' + slug + ':save:v1';
let memoryState = null;
let muted = false;
let engine = null;
const status = document.createElement('div');
const illustratedLaunch = Boolean(document.querySelector('.game-launch'));
status.className = 'boot-status';
status.setAttribute('role', 'status');
status.innerHTML = '<span class="boot-sprout" aria-hidden="true">✦</span><p>Getting your adventure ready…</p>';
if (!illustratedLaunch) document.body.append(status);

function notify(type, detail = {}) {
  if (parent !== window) parent.postMessage({ source: 'little-world-game', type, ...detail }, location.origin);
}
function readState() {
  try { memoryState = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
  return memoryState;
}
function setMuted(value) {
  muted = Boolean(value);
  window.__GAME_MUTED = muted;
  window.setGameMuted?.(muted);
  document.querySelectorAll('audio,video').forEach(media => { media.muted = muted; });
  if (muted) window.speechSynthesis?.cancel();
}
function fail(error) {
  console.error('Game could not start:', error);
  if (showLaunchError()) {
    notify('error');
    return;
  }
  status.replaceChildren();
  const title = document.createElement('p'); title.textContent = 'Let’s try that again.';
  const button = document.createElement('button'); button.textContent = 'Try again'; button.onclick = () => location.reload();
  status.append(title, button); status.hidden = false;
  notify('error');
}

window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== parent || event.data?.source !== 'little-world-hub') return;
  if (event.data.type === 'mute') setMuted(event.data.muted);
  if (event.data.type === 'menu') { if(window.showGameMenu)window.showGameMenu();else location.reload(); }
});

try {
  setLaunchProgress(10);
  const responses = await Promise.all(['asset_map.json', 'game_config.json'].map(path => fetch(new URL(path, gameURL))));
  if (responses.some(response => !response.ok)) throw Error('Missing game files');
  const [assets, config] = await Promise.all(responses.map(response => response.json()));
  setLaunchProgress(23);
  for (const asset of Object.values(assets)) {
    for (const field of ['url', 'opus_url']) if (asset[field]) asset[field] = new URL(asset[field], gameURL).href;
  }
  window.__STANDALONE = true;
  window.mode = 'play';
  window.gameConfig = config;
  window.lib = {
    getAsset: id => assets[id],
    showGameParameters: () => {},
    log: message => console.debug(message),
    shouldUseTouchControls: () => matchMedia('(pointer: coarse)').matches,
    getUserGameState: async () => ({ state: readState(), success: true }),
    saveUserGameState: async state => {
      memoryState = mergeGameSave(readState(),state);
      try { localStorage.setItem(key, JSON.stringify(memoryState)); } catch {}
      return { state: memoryState, success: true };
    },
    deleteUserGameState: async () => {
      memoryState = null; try { localStorage.removeItem(key); } catch {}
      return { success: true };
    },
    haptics: { play: () => {}, start: () => {}, stop: () => {} },
  };
  await document.fonts.ready;
  const query=new URLSearchParams(location.search);
  const fieldGuide=slug==='animal-mayhem'&&!['arcade','rescue'].some(key=>query.has(key));
  if(!fieldGuide)await import(new URL(slug === 'animal-mayhem' ? 'park.js' : 'game.js', gameURL));
  if(slug==='clock-calendar'&&window.__CLOCK_TRACKS)window.__ENTRY_PLACE='train';
  else if(slug!=='animal-mayhem'){notify('layout',{wide:slug!=='clock-calendar'});status.hidden=true;const {chooseActivity}=await import('./activityMenu.js');await chooseActivity(slug,assets);}
  const arcade=query.get('arcade')||window.__ENTRY_ARCADE;
  if(fieldGuide){
    const {startCamouflage}=await import('../games/animal-mayhem/src/camouflage.js');
    try{muted=localStorage.getItem('little-world:muted')==='true';}catch{}
    await startCamouflage((loaded, total) => setLaunchProgress(28 + 36 * loaded / total));
    await loadLaunchScene(document.querySelector('.camouflage'));
    notify('layout',{wide:true});
  }
  else if(slug==='animal-mayhem'&&query.has('rescue')){const {startSafari}=await import('../games/animal-mayhem/safari.js');await startSafari(window.lib);notify('layout',{wide:true});}
  else if(['pop','sort','route','cook'].includes(arcade)){const {startMiniGame}=await import('./miniGame.js');await startMiniGame(arcade,window.lib);notify('layout',{wide:true});}
  else{await window.run('play');notify('layout',{wide:slug==='animal-mayhem'||Boolean(window.__WIDE_GAME)});}
  engine = window.__ANIMAL_GAME || window.__CLOCK_GAME || window.__SPROUT_GAME;
  setMuted(muted);
  status.hidden = true;
  finishLaunch();
  notify('ready');
  // Pause animal sound when the browser is hidden; resume only sounds that were playing.
  let pausedSounds = [];
  document.addEventListener('visibilitychange', () => {
    if (!window.__ANIMAL_GAME) return;
    if (document.hidden) {
      pausedSounds = engine.sound.sounds.filter(sound => sound.isPlaying);
      engine.sound.pauseAll(); window.speechSynthesis?.cancel();
    } else {
      pausedSounds.forEach(sound => { if (sound.isPaused) sound.resume(); }); pausedSounds = [];
    }
  });
} catch (error) { fail(error); }
