import {installFlatArt} from './flatArt.js';
import {preloadIllustratedArt,illustratedPanel,fitIllustration} from './illustratedArt.js';
// Shared illustrated cartoon controls, typography and game feedback.
import { sfx } from './audio.js';

export const FONT = 'Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';

export const UI_ASSET_IDS = [
  'ui_wood_plaque',
  'ui_parchment_card',
  'ui_green_button',
  'ui_wicker_basket',
  'ui_wood_board',
  'ui_fg_leaves',
  'ui_picture_frame',
  'ui_train_car',
  'ui_chalkboard',
  'ui_speech_bubble',
  'ui_train_engine',
];

export function preloadUiAssets(scene) {
  installFlatArt(scene);
  preloadIllustratedArt(scene);

}

export function addAtmosphere(scene, options = {}) { /* Clear backgrounds keep the touch targets readable. */ }

export function entrancePushAndPop(scene, targets = []) {
  const cam = scene.cameras?.main;
  if (cam) {
    cam.setZoom(0.965);
    scene.tweens.add({ targets: cam, zoom: 1, duration: 480, ease: 'Sine.easeOut' });
  }
  targets.filter(Boolean).forEach((obj, idx) => {
    const tx = obj.scaleX || 1;
    const ty = obj.scaleY || 1;
    obj.setScale(tx * 0.78, ty * 0.78).setAlpha(0);
    scene.tweens.add({
      targets: obj, scaleX: tx, scaleY: ty, alpha: 1,
      duration: 320, delay: idx * 55, ease: 'Back.easeOut',
    });
  });
}

/** Soft squash-and-stretch on snap/drop. */
export function squashAndStretch(scene, target) {
  if (!target) return;
  const sx = target.scaleX || 1;
  const sy = target.scaleY || 1;
  scene.tweens.add({
    targets: target,
    scaleX: sx * 1.13,
    scaleY: sy * 0.88,
    duration: 85,
    yoyo: true,
    ease: 'Sine.easeOut',
    onComplete: () => { if (target.active) target.setScale(sx, sy); },
  });
}

/** Themed celebration confetti: 'leaves' | 'feathers' | 'petals' | 'stars'. */
export function themedConfetti(scene, theme = 'stars') {
  const palettes = {
    leaves: [0x7be09b, 0xffd65c, 0xf3b74f, 0x9bd982],
    feathers: [0x6ec6ff, 0xffd65c, 0xfff4d9, 0x9ec5ff],
    petals: [0xff9eb5, 0xffd65c, 0x7be09b, 0xa799ff],
    stars: [0xff6b8b, 0xffd65c, 0x6ec6ff, 0x7be0a0, 0xc49bff],
  };
  const glyphs = { leaves: '🍃', feathers: '🪶', petals: '🌸', stars: '★' };
  const colors = palettes[theme] || palettes.stars;
  const glyph = glyphs[theme] || glyphs.stars;
  for (let i = 0; i < 28; i++) {
    const isGlyph = i % 2 === 0;
    const p = isGlyph
      ? scene.add.text(360, 520, glyph, { fontFamily: FONT, fontSize: '28px', color: `#${colors[i % colors.length].toString(16).padStart(6, '0')}` }).setOrigin(0.5).setDepth(45)
      : scene.add.rectangle(360, 520, 12, 18, colors[i % colors.length]).setDepth(45);
    scene.tweens.add({
      targets: p,
      x: 360 + Phaser.Math.Between(-320, 320),
      y: Phaser.Math.Between(160, 1020),
      angle: Phaser.Math.Between(-360, 360),
      alpha: 0,
      duration: Phaser.Math.Between(900, 1500),
      ease: 'Cubic.out',
      onComplete: () => p.destroy(),
    });
  }
}

/** Fly earned stars one by one into the top counter with rising chimes. */
export function flyStarsToCounter() { /* Progress is shown through completed adventures, not flying score icons. */ }

export function transitionTo(scene, targetKey, data = {}, theme = 'clouds') {
  if (scene._transitioning) return;
  scene._transitioning = true;
  const W = 720, H = 1280;
  const colors = { curtain: 0xf7b28b, clouds: 0xfff6e0, leaves: 0x9cd9a5, page: 0xfff3d8 };
  const color = colors[theme] || colors.clouds;
  const wipe = scene.add.rectangle(-W / 2, H / 2, W + 80, H, color).setDepth(100);
  scene.tweens.add({
    targets: wipe,
    x: W / 2,
    duration: 240,
    ease: 'Sine.easeInOut',
    onComplete: () => { scene._transitioning = false; scene.scene.start(targetKey, data); },
  });
}

export function attachPressEffect(scene, container) {
  const baseY = container.y;
  container.on('pointerdown', () => {
    scene.tweens.add({ targets: container, scale: 0.93, y: baseY + 4, duration: 75, ease: 'Quad.out' });
  });
  container.on('pointerup', () => {
    scene.tweens.add({ targets: container, scale: 1, y: baseY, duration: 120, ease: 'Back.easeOut' });
  });
  container.on('pointerout', () => {
    scene.tweens.add({ targets: container, scale: 1, y: baseY, duration: 120, ease: 'Quad.out' });
  });
}

/** Painted 2.5D wooden or chalkboard header plaque. */
export function makePaintedPlaque(scene,x,y,w,h,text,fontSize='32px',depth=10,style='wood') {
 const c=scene.add.container(x,y).setDepth(depth),g=scene.add.graphics();
 g.fillStyle(style==='chalkboard'?0x318d70:0xffffff).fillRoundedRect(-w/2,-h/2,w,h,18);g.lineStyle(4,0x25233a).strokeRoundedRect(-w/2,-h/2,w,h,18);c.add(g);
 const label=scene.add.text(0,0,text,{fontFamily:FONT,fontSize,fontStyle:'bold',color:h<80?'#164da7':style==='chalkboard'?'#fff':'#164da7',stroke:'#fff',strokeThickness:h<80?6:0,align:'center'}).setOrigin(.5);if(h<80)g.setVisible(false);c.add(label);return{container:c,label};
}

export function makePaintedButton(scene,x,y,w,h,text,fontSize='40px',depth=25) {
 const c=scene.add.container(x,y).setDepth(depth),g=scene.add.graphics();g.fillStyle(0x39a900).fillRoundedRect(-w/2,-h/2+6,w,h,24);g.fillStyle(0x5bdc18).fillRoundedRect(-w/2,-h/2,w,h,24);g.lineStyle(4,0x25233a).strokeRoundedRect(-w/2,-h/2,w,h,24);c.add(g);const illustrated=illustratedPanel(scene,'ui_action_green',0,0,w,h);if(illustrated){g.setVisible(false);c.add(illustrated);}
 const label=scene.add.text(0,0,text,{fontFamily:FONT,fontSize,fontStyle:'bold',color:'#fff',stroke:'#25233a',strokeThickness:3}).setOrigin(.5);c.add(label);c.setSize(w,h);attachPressEffect(scene,c);return{container:c,label};
}

export function makePaintedBoard(scene,x,y,w,h,depth=14){const c=scene.add.container(x,y).setDepth(depth),art=illustratedPanel(scene,scene.textures.exists('ui_clean_card')?'ui_clean_card':'ui_activity_card',0,0,w,h);if(art)c.add(art);else{const g=scene.add.graphics();g.fillStyle(0xffffff).fillRoundedRect(-w/2,-h/2,w,h,24);g.lineStyle(4,0x25233a).strokeRoundedRect(-w/2,-h/2,w,h,24);c.add(g);}return c;}


export function makeSpeechBubble(scene, x, y, w, h, depth = 10) {
  const c = scene.add.container(x, y).setDepth(depth);
  const shadow = scene.add.graphics();
  shadow.fillStyle(0x24233a, 0.06).fillRoundedRect(-w / 2 + 4, -h / 2 + 8, w - 8, h - 6, 32);
  c.add(shadow);
  if (scene.textures.exists('ui_speech_bubble')) {
    c.add(illustratedPanel(scene,'ui_speech_bubble',0,4,w+28,h+30));
  } else {
    const g = scene.add.graphics();
    g.fillStyle(0xe2a856).fillRoundedRect(-w / 2, -h / 2, w, h, 32);
    g.fillStyle(0xfff9ea).fillRoundedRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 28);
    g.fillTriangle(-w / 2 + 4, 10, -w / 2 - 26, 28, -w / 2 + 8, 34);
    c.add(g);
  }
  return c;
}

/**
 * Thick illustrated board-game tile with lift/scale/tilt/shadow pickup physics.
 * Large illustration fills ~75-80% of the tile + short label in Fredoka.
 */
export function makeBoardGameTile(scene, def, x, y, w, h, borderColor = 0xe5aa52) {
  const card = scene.add.container(x, y);
  const shadow = scene.add.graphics();
  const drawShadow = (lifted) => {
    shadow.clear();
    if (lifted) {
      shadow.fillStyle(0x3a2010, 0.3).fillRoundedRect(-w / 2 + 10, -h / 2 + 18, w - 4, h - 4, 24);
    } else {
      shadow.fillStyle(0x422618, 0.22).fillRoundedRect(-w / 2 + 4, -h / 2 + 8, w - 8, h - 6, 24);
    }
  };
  drawShadow(false);
  card.add(shadow);

  if (scene.textures.exists('ui_parchment_card')) {
    card.add(illustratedPanel(scene,scene.textures.exists('ui_clean_card')?'ui_clean_card':'ui_activity_card',0,0,w+10,h+10)||scene.add.image(0,0,'ui_parchment_card').setDisplaySize(w+10,h+10));
  }
  const g = scene.add.graphics();
  const drawBg = (state = 'normal') => {
    g.clear();
    if (!scene.textures.exists('ui_parchment_card')) {
      g.fillStyle(0xfff8e7).fillRoundedRect(-w / 2, -h / 2, w, h, 24);
    }
    if (state === 'correct') {
      g.fillStyle(0x8be8a8, 0.28).fillRoundedRect(-w / 2, -h / 2, w, h, 22);
      g.lineStyle(6, 0x2fa35a).strokeRoundedRect(-w / 2, -h / 2, w, h, 22);
    } else if (state === 'wrong') {
      // Soft warm amber/peach highlight instead of harsh red
      g.fillStyle(0xffe0b2, 0.32).fillRoundedRect(-w / 2, -h / 2, w, h, 22);
      g.lineStyle(5, 0xf2a63d).strokeRoundedRect(-w / 2, -h / 2, w, h, 22);
    } else if(!scene.textures.exists('ui_activity_card')) {
      g.lineStyle(4, borderColor, 0.78).strokeRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 22);
    }
  };
  drawBg('normal');
  card.add(g);

  if (def.image) {
    const imgSize = Math.min(w, h) * 0.73;
    const img = scene.textures.exists(def.image)
      ? fitIllustration(scene.add.image(0,-14,def.image),imgSize,imgSize)
      : scene.add.circle(0, -14, imgSize * 0.36, borderColor);
    card.add(img);
  }

  const lbl = scene.add.text(0, h / 2 - 22, def.label, {
    fontFamily: FONT, fontSize: def.label.includes(':') ? '24px' : '21px',
    fontStyle: 'bold', color: '#4f3524',
  }).setOrigin(0.5);
  card.add(lbl);

  card.drawBg = drawBg;
  card.setLifted = (lifted) => {
    drawShadow(lifted);
    scene.tweens.add({
      targets: card,
      scale: lifted ? 1.1 : 1,
      angle: lifted ? -4 : 0,
      duration: 110,
      ease: 'Back.easeOut',
    });
  };
  card.def = def;
  card.w = w;
  card.h = h;
  card.setSize(w, h);
  return card;
}

/** Progress dots as small themed tokens (stars / clocks / seeds) that fill in with a sparkle. */
export function makeThemedTokenRow(scene,count,centerX,y,theme='clock',depth=12){
 const step=count>6?36:46,start=centerX-(count-1)*step/2;
 const tokens=Array.from({length:count},(_,i)=>{const c=scene.add.container(start+i*step,y).setDepth(depth);const g=scene.add.graphics();c.add(g);c.ink=g;return c;});
 let previous=-1;
 return{tokens,update(activeIdx){tokens.forEach((c,i)=>{const g=c.ink,done=i<activeIdx,active=i===activeIdx;g.clear();g.fillStyle(done?0xffd92e:active?0x16c9ec:0xffffff).fillCircle(0,0,13);g.lineStyle(2,0x233448).strokeCircle(0,0,13);g.lineStyle(2.5,0x233448);if(done){g.lineBetween(-6,0,-1,5);g.lineBetween(-1,5,7,-5);}else{g.lineBetween(0,0,0,-7);g.lineBetween(0,0,5,3);}c.setScale(active?1.15:1);if(done&&i===activeIdx-1&&previous!==activeIdx)popSparkles(scene,c.x,c.y,4);});previous=activeIdx;}};
}

/** Painted wooden & espresso-slate digital clock plaque (no flat web boxes). */
export function makeDigitalPlaque(scene, x, y, w = 220, h = 56, initialText = '12:00', fontSize = '36px', depth = 16) {
  const c = scene.add.container(x, y).setDepth(depth);
  const g = scene.add.graphics();
  g.fillStyle(0x183a61).fillRoundedRect(-w/2,-h/2,w,h,18);
  g.lineStyle(3,0x25233a).strokeRoundedRect(-w/2,-h/2,w,h,18);
  g.fillStyle(0xd8faff).fillRoundedRect(-w/2+6,-h/2+6,w-12,h-12,13);
  const label = scene.add.text(0, -1, initialText, {
    fontFamily: FONT, fontSize, fontStyle: 'bold', color: '#163a64',
    stroke: '#ffffff', strokeThickness: 1,
  }).setOrigin(0.5);
  c.add([g, label]);
  return {
    container: c,
    label,
    setText: (t) => label.setText(t),
    setVisible: (v) => c.setVisible(v),
  };
}

/** Pop warm golden star sparkles at (x, y). */
export function popSparkles(scene, x, y, count = 8) {
  const colors = [0xffe066, 0xff9eb5, 0x80d4ff, 0x8be8a8];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const dist = Phaser.Math.Between(36, 82);
    const sp = scene.add.text(x, y, '✦', {
      fontFamily: FONT, fontSize: `${Phaser.Math.Between(22, 34)}px`,
      color: `#${colors[i % colors.length].toString(16).padStart(6, '0')}`,
      stroke: '#ffffff', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(48);
    scene.tweens.add({
      targets: sp,
      x: x + Math.cos(a) * dist,
      y: y + Math.sin(a) * dist,
      alpha: 0,
      scale: 0.4,
      duration: 520,
      ease: 'Cubic.out',
      onComplete: () => sp.destroy(),
    });
  }
}
