import {LEVEL_PLACES,getOpenLevels,levelRoute} from './levelCatalog.js';
import {FONT,preloadUiAssets,transitionTo,attachPressEffect} from './uiArt.js';
import {fitIllustration,illustratedPanel} from './illustratedArt.js';
import {makeMapButton,makeSoundToggleButton} from './gameStore.js';
import {preview,text} from './pictureArt.js';
import {say,stopNarration} from './narration.js';
import {sfx,unlockAudio} from './audio.js';
export class LevelSelectScene extends Phaser.Scene{
 constructor(){super('LevelSelect');}
 init(data={}){this.place=data.place||'home';this.config=data.config||{};this.mode=data.mode||'play';}
 preload(){preloadUiAssets(this);}
 create(){
  this.add.image(360,640,'town_map').setDisplaySize(720,1280);
  const info=LEVEL_PLACES[this.place]||LEVEL_PLACES.home;
  this.add.text(360,128,info.title,{fontFamily:FONT,fontSize:'44px',fontStyle:'bold',color:'#174b72',stroke:'#fff',strokeThickness:6}).setOrigin(.5);
  this.add.text(360,205,'Choose an adventure',{fontFamily:FONT,fontSize:'27px',color:'#29485e'}).setOrigin(.5);
  this.levelCards=getOpenLevels(this.place).map((level,i)=>{
   const c=this.add.container(360,390+i*290).setDepth(10),art=illustratedPanel(this,'ui_clean_card',0,0,564,238);if(art)c.add(art);
   preview(this,this.place,i+1,0,-22,.88,c);text(this,i+1,-231,-74,27,'#6d9299',c);text(this,level.title,0,84,23,'#244454',c);
   const g=this.add.graphics();g.fillStyle(0x1598a9).fillCircle(233,0,25);g.fillStyle(0xffffff).fillTriangle(227,-12,227,12,246,0);c.add(g);
   c.setSize(564,238);if(this.mode!=='edit'){c.setInteractive({useHandCursor:true});attachPressEffect(this,c);c.on('pointerdown',()=>{unlockAudio();sfx.press();const route=levelRoute(this.place,i,this.config,this.mode);transitionTo(this,route.scene,route.data);});}
   return c;
  });
  say('Choose a picture to play.');this.events.once('shutdown',stopNarration);
  makeMapButton(this,this.config,this.mode);makeSoundToggleButton(this,this.mode);
 }
}
