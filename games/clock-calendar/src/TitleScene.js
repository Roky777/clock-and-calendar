import{navigationRoute}from './navigationLogic.js';
import{getNavigation}from './gameStore.js';
import {makeSoundToggleButton} from './gameStore.js';
// Title screen: "Clock & Calendar Town" logo over a friendly town + clock tower, and a big PLAY button.
import { unlockAudio, sfx } from './audio.js';
import { FONT, preloadUiAssets, addAtmosphere, makePaintedBoard, makePaintedButton, entrancePushAndPop, transitionTo } from './uiArt.js';
import { makeCharacter } from './characterRig.js';

const W = 720;

export class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }

  preload() {
    preloadUiAssets(this);
    for (const id of ['ticky']) {
      let asset;
      try { asset = window.lib?.getAsset?.(({ticky:'ticky_pop',chef_coco:'coco_pop',tiko:'tiko_pop',tower_bird:'tiko_pop'}[id]||id)); } catch (_) { asset = null; }
      if (asset?.url && !this.textures.exists(id)) this.load.image(id, asset.url);
    }
  }

  init(data) {
    this.config = data.config || {};
    this.mode = data.mode || 'play';
  }

  create() {
    if (this.textures.exists('town_map')) this.add.image(W / 2, 640, 'town_map').setDisplaySize(W, 1280);
    else this.add.rectangle(W / 2, 640, W, 1280, 0x9bd9d2);

    makeSoundToggleButton(this,this.mode);
    addAtmosphere(this, { rays: true, motes: 12, leaves: true });

    // Warm painted wooden & parchment title plaque in the sky area.
    const logo = this.add.container(W / 2, 185).setDepth(12);
    const line1 = this.add.text(0, -38, 'CLOCK & CALENDAR', {
      fontFamily: FONT, fontSize: '42px', fontStyle: 'bold', color: '#d94e34',
      stroke: '#fff7e0', strokeThickness: 6,
      shadow: { color: '#7a3524', blur: 3, offsetY: 2, fill: true },
    }).setOrigin(0.5);
    const line2 = this.add.text(0, 32, 'TOWN', {
      fontFamily: FONT, fontSize: '68px', fontStyle: 'bold', color: '#2c64c7',
      stroke: '#fff7e0', strokeThickness: 8,
      shadow: { color: '#1b3d7a', blur: 4, offsetY: 3, fill: true },
    }).setOrigin(0.5);
    logo.add([line1, line2]);


    makeCharacter(this, 'ticky', 360, 680, 335, 370, { depth: 15 });


    const { container: playBtn } = makePaintedButton(this, W / 2, 1110, 360, 118, '', '58px', 25);
    const playIcon=this.add.graphics();playIcon.fillStyle(0xffffff).fillTriangle(-21,-30,-21,30,35,0);playBtn.add(playIcon);
    entrancePushAndPop(this,[logo,playBtn]);
    if (this.mode !== 'edit') {
      playBtn.setInteractive({ useHandCursor: true });
      playBtn.on('pointerdown', () => {
        unlockAudio();
        sfx.press();
        try { window.lib?.haptics?.play('tap'); } catch (_) {}
        const route=navigationRoute(getNavigation(),this.config,this.mode);transitionTo(this,route.scene,route.data,'clouds');
      });

    }
  }
}
