import {TownMissionScene} from './src/TownMissionScene.js';
import{PauseScene}from './src/PauseScene.js';
import {TrainRouteScene} from './src/TrainRouteScene.js';
import {PicturePlayScene} from './src/PicturePlayScene.js';
/** Clock & Calendar Town: Title -> Town -> open activity library.
 * Every activity and story day is available to every player.
 */
import { TitleScene } from './src/TitleScene.js';
import {LevelSelectScene} from './src/LevelSelectScene.js';
import { TownMapScene } from './src/TownMapScene.js';
import { loadProgressSync, syncRemoteProgress } from './src/gameStore.js';
import { initBgMusic, stopBgMusic, setAudioMuted } from './src/audio.js';

let game = null;

function registerSettings() {
  try {
    window.lib?.showGameParameters?.({
      name: 'Game Settings',
      params: {
        'Sound & spoken help': { key: 'audio.sound', type: 'checkbox' },
      },
    });
  } catch (e) { /* settings panel optional */ }
}

async function run(mode) {
  const config = JSON.parse(JSON.stringify(window.gameConfig || {}));
  if (game) { game.destroy(true); game = null; }
  loadProgressSync(config);
  await Promise.race([syncRemoteProgress(),new Promise(resolve=>setTimeout(resolve,2000))]);
  registerSettings();
  game = new Phaser.Game({
    type: Phaser.AUTO,
    width: 720,
    height: 1280,
    backgroundColor: '#66e5fa',
    parent: 'game-root',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    input: { activePointers: 2 },
    scene: [],
  });
  window.__CLOCK_GAME = game;
  const runMode = mode || window.mode || 'play';
  if (runMode === 'edit') {
    stopBgMusic();
  } else {
    try {
      const music = window.lib?.getAsset?.('bg_music');
      if (music?.url) initBgMusic(music.opus_url || music.url);
    } catch (_) {}
  }
  game.scene.add('Title', TitleScene, !window.__STANDALONE, { config, mode: runMode });
  game.scene.add('LevelSelect',LevelSelectScene);
  game.scene.add('PicturePlay',PicturePlayScene);game.scene.add('TownMission',TownMissionScene);
  game.scene.add('TrainRoute',TrainRouteScene);
  game.scene.add('TownMap', TownMapScene);game.scene.add('PauseOverlay',PauseScene);
  window.setGameMuted = (muted) => { setAudioMuted(muted); if (muted) window.speechSynthesis?.cancel(); };
  if (window.__STANDALONE) { const {navigationRoute} = await import('./src/navigationLogic.js'); const {getNavigation,getTrainProgress,getStoryVisits} = await import('./src/gameStore.js'); const {entryForPlace,nextStoryDay}=await import('./src/navigationLogic.js'); const entry=window.__ENTRY_PLACE==='story'?{key:'day:'+nextStoryDay(getStoryVisits())}:window.__ENTRY_PLACE==='train'?{key:'train:'+getTrainProgress().lastMission}:window.__ENTRY_PLACE?entryForPlace(getNavigation(),window.__ENTRY_PLACE):null; const route = navigationRoute(getNavigation(), config, runMode,entry?.key); const mission=route.scene==='PicturePlay'&&!route.data.story&&['bakery','tower'].includes(route.data.place);game.scene.start(mission?'TownMission':route.scene, route.data); }
}

let fontReady;
window.run = (mode) => {
 fontReady ||= (document.fonts?.load('700 30px Fredoka') || Promise.resolve()).catch(()=>{});
 return fontReady.then(()=>run(mode));
};
