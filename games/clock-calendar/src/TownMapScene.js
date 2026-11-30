import{navigationRoute,entryForPlace}from './navigationLogic.js';
import{getNavigation}from './gameStore.js';
// Spacious town map with four places and an unrestricted adventure library.
import { getProgress, makeSoundToggleButton } from './gameStore.js';

import { MY_DAYS, MY_DAY_STEPS } from './myDayLogic.js';
import { sfx, unlockAudio } from './audio.js';
import {
  FONT, preloadUiAssets, addAtmosphere, makePaintedPlaque, makePaintedButton, makeSpeechBubble,
  attachPressEffect, entrancePushAndPop, transitionTo,
} from './uiArt.js';
import { makeCharacter } from './characterRig.js';

import {fitIllustration,illustratedPanel} from './illustratedArt.js';
const W = 720;

export class TownMapScene extends Phaser.Scene {
  constructor() { super('TownMap'); }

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
    this.myDayWalk = data.myDayWalk || null;
  }

  create() {
    if (this.textures.exists('town_map')) this.add.image(W / 2, 640, 'town_map').setDisplaySize(W, 1280);
    else this.add.rectangle(W / 2, 640, W, 1280, 0x9bd9d2);

    const progress = getProgress();


    addAtmosphere(this, { rays: true, motes: 10, leaves: true });

    const titlePlaque=this.add.container(360,60).setDepth(12);
    titlePlaque.add(this.add.text(0,0,'OUR TOWN',{fontFamily:FONT,fontSize:'42px',fontStyle:'bold',color:'#164da7',stroke:'#fff',strokeThickness:7}).setOrigin(.5));
    this.tickyRig=makeCharacter(this,'ticky',110,215,92,100,{depth:14});
    const bubble=this.add.text(385,210,'Where shall we play?',{fontFamily:FONT,fontSize:'29px',fontStyle:'bold',color:'#21495f'}).setOrigin(.5).setDepth(14);

    // 4 tappable places in a spacious 2x2 grid
    const places = [
      { id: 'home', x: 185, y: 505, icon: 'place_home', label: 'Home', sub: 'Daily Routines', color: 0xf3b74f, scene: 'MorningMayhem', w: 150, h: 144 },
      { id: 'tower', x: 535, y: 505, icon: 'place_tower', label: 'Clock Tower', sub: 'Telling Time', color: 0x5cb3ff, scene: 'ClockTower', w: 66, h: 164 },
      { id: 'school', x: 185, y: 845, icon: 'place_school', label: 'School', sub: 'Calendar', color: 0x56c288, scene: 'School', w: 148, h: 150 },
      { id: 'bakery', x: 535, y: 845, icon: 'place_bakery', label: "Coco's Bakery", sub: 'Baking Time', color: 0xef7e9f, scene: 'Bakery', w: 138, h: 152 },
    ];

    const placeCards = places.map((p, idx) => this.makePlaceCard(p, progress.stars[p.id] || 0, idx));

    // Big "My Day" button + sound toggle at the bottom
    const myDayBtn = this.makeMyDayButton();
    makeSoundToggleButton(this, this.mode, 650, 1165);

    entrancePushAndPop(this, [titlePlaque, bubble, ...placeCards, myDayBtn]);

    this.input.on('pointerdown', unlockAudio);

    if (this.myDayWalk && this.mode !== 'edit') {
      this.playMyDayWalk(this.myDayWalk);
    }
  }

  makeStickerBar(earnedIds) {
    const row = this.add.container(375, 294);
    const earned = MY_DAYS.filter((d) => earnedIds.includes(d.id));
    if (!earned.length) return;
    const g = this.add.graphics();
    g.fillStyle(0xfff7e4, 0.92).fillRoundedRect(-115, -22, 230, 44, 22);
    g.lineStyle(3, 0xffd65c).strokeRoundedRect(-115, -22, 230, 44, 22);
    row.add(g);
    row.add(this.add.text(0, 0, earned.map((d) => d.sticker).join('  '), {
      fontFamily: FONT, fontSize: '26px',
    }).setOrigin(0.5));
  }

  playMyDayWalk(walk) {
    const fromPos = MY_DAY_STEPS[walk.fromStep].mapPos;
    const toStep = MY_DAY_STEPS[walk.toStep];
    const toPos = toStep.mapPos;
    const dayInfo = MY_DAYS[walk.dayIndex] || MY_DAYS[0];

    // Draw dashed golden path between the two places
    const pathG = this.add.graphics().setDepth(28);
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const px = Phaser.Math.Linear(fromPos.x, toPos.x, t);
      const py = Phaser.Math.Linear(fromPos.y, toPos.y, t);
      pathG.fillStyle(0xffd65c, 0.95).fillCircle(px, py, 9);
      pathG.lineStyle(3, 0x9c6300).strokeCircle(px, py, 9);
    }

    const banner=this.add.container(360,300).setDepth(35);banner.add(fitIllustration(this.add.image(0,0,['place_home','place_tower','place_school'][walk.toStep]),80,80));

    const walker = this.textures.exists('ticky')
      ? this.add.image(fromPos.x, fromPos.y, 'ticky').setDisplaySize(108, 108).setDepth(40)
      : this.add.circle(fromPos.x, fromPos.y, 40, 0xffd65c).setDepth(40);

    this.tweens.add({
      targets: walker, y: fromPos.y - 18, yoyo: true, repeat: 4, duration: 130,
    });
    this.tweens.add({
      targets: walker, x: toPos.x, y: toPos.y, duration: 1150, ease: 'Sine.easeInOut',
      onComplete: () => {
        this.time.delayedCall(250, () => {
          this.scene.start('PicturePlay',{place:['home','tower','school'][walk.toStep],level:1,config:this.config,mode:this.mode,story:{day:walk.dayIndex,step:walk.toStep}});
        });
      },
    });
  }

  makeTopPill(x, y, text, fill, textColor, onTap, width = 208) {
    const pill = this.add.container(x, y).setDepth(14);
    const g = this.add.graphics();
    g.fillStyle(0x4a3452, 0.22).fillRoundedRect(-width / 2 + 2, -26, width - 4, 58, 29);
    g.fillStyle(fill).fillRoundedRect(-width / 2, -30, width, 56, 28);
    g.fillStyle(0xffffff, 0.42).fillRoundedRect(-width / 2 + 12, -26, width - 24, 14, 7);
    g.lineStyle(3, 0xffffff, 0.9).strokeRoundedRect(-width / 2, -30, width, 56, 28);
    const label = this.add.text(0, -2, text, {
      fontFamily: FONT, fontSize: text.length > 14 ? '21px' : '25px', fontStyle: 'bold', color: `#${textColor.toString(16).padStart(6, '0')}`,
    }).setOrigin(0.5);
    pill.add([g, label]);
    if (onTap && this.mode !== 'edit') {
      pill.setSize(width, 96).setInteractive({ useHandCursor: true });
      pill.on('pointerdown', onTap);
    }
  }

  makePlaceCard(p, starsEarned, idx) {
    const card = this.add.container(p.x, p.y).setDepth(15);
    const ground=this.add.ellipse(0,85,195,18,0x265544,.12);card.add(ground);
    const icon=fitIllustration(this.add.image(0,-38,p.icon),240,240);
    const title=this.add.text(0,114,p.label,{fontFamily:FONT,fontSize:'28px',fontStyle:'bold',color:'#21495f',stroke:'#efffe4',strokeThickness:5}).setOrigin(.5);
    const sub=this.add.text(0,175,p.sub,{fontFamily:FONT,fontSize:'17px',color:'#27364a'}).setOrigin(.5);
    sub.setVisible(false);card.add([icon,title]);

    if(starsEarned>0)card.add(this.add.text(title.displayWidth/2+22,114,'\u2713',{fontFamily:FONT,fontSize:'26px',fontStyle:'bold',color:'#27876d',stroke:'#efffe4',strokeThickness:4}).setOrigin(.5));

    card.setSize(300, 320);
    if (this.mode !== 'edit') {
      card.setInteractive({ useHandCursor: true });
      attachPressEffect(this, card);
      card.on('pointerdown', () => {
        sfx.press();
        try { window.lib?.haptics?.play('tap'); } catch (_) {}
        const themeMap = { MorningMayhem: 'leaves', ClockTower: 'clouds', School: 'page', Bakery: 'curtain' };
        const route=navigationRoute(getNavigation(),this.config,this.mode,entryForPlace(getNavigation(),p.id).key);transitionTo(this,route.scene,route.data);
      });
      card.on('pointerover', () => this.tweens.add({ targets: card, scale: 1.04, duration: 110 }));
      card.on('pointerout', () => this.tweens.add({ targets: card, scale: 1, duration: 110 }));

    }
    return card;
  }

  makeMyDayButton(){
    const {container:play}=makePaintedButton(this,360,1150,340,108,'','31px',25);const a=this.add.graphics();a.fillStyle(0xffffff).fillTriangle(-19,-27,-19,27,31,0);play.add(a);play.setName('continue-play');if(this.mode!=='edit')play.setInteractive({useHandCursor:true}).on('pointerdown',()=>{sfx.press();const route=navigationRoute(getNavigation(),this.config,this.mode);transitionTo(this,route.scene,route.data);});
    const book=this.add.container(62,58).setDepth(30);const ink=this.add.graphics();ink.fillStyle(0xfffcf0).fillCircle(0,0,45);ink.lineStyle(3,0x355262).strokeCircle(0,0,45);book.add(ink);book.add(fitIllustration(this.add.image(0,0,'symbol_book'),60,60));book.setSize(104,104).setName('story-library');if(this.mode!=='edit')book.setInteractive({useHandCursor:true}).on('pointerdown',()=>transitionTo(this,'LevelSelect',{place:'day',config:this.config,mode:this.mode}));return play;
  }
}
