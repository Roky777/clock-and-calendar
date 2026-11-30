import{iconButton,text}from './pictureArt.js';
import{makeSoundToggleButton}from './gameStore.js';
import{stopNarration}from './narration.js';
export class PauseScene extends Phaser.Scene{
 constructor(){super('PauseOverlay');}
 init(data={}){this.resumeKey=data.resumeKey;}
 create(){stopNarration();this.add.rectangle(360,640,720,1280,0x173c48,.78).setInteractive();text(this,'Paused',360,430,40,'#fff8e5');iconButton(this,360,680,null,()=>{this.scene.resume(this.resumeKey);this.scene.stop();},{size:200,kind:'play'});makeSoundToggleButton(this,'play');}
}
