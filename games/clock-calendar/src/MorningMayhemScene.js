import {getActivityBank} from './levelCatalog.js';
// Home ("My Routine"): 5-question routine-ordering, Morning/Night, and Before/After game inside a cozy house.
import {
  shuffleCards, evaluateRoutineSlots, computeHomeStars, getHomeQuestions,
} from './homeLogic.js';
import { getMyDayPlan } from './myDayLogic.js';
import { shouldRevealAnswer } from './adaptiveState.js';
import { resolveQuestionsPerRound, fitQuestionCount } from './progressState.js';
import {
  getProgress, earnStars, makeMapButton, makeSoundToggleButton, getDifficultyOffset, recordRoundOutcome,
} from './gameStore.js';
import { sfx, unlockAudio } from './audio.js';
import {
  FONT, preloadUiAssets, addAtmosphere, makePaintedPlaque, makePaintedButton,
  makePaintedBoard, makeBoardGameTile, makeThemedTokenRow, popSparkles,
  entrancePushAndPop, squashAndStretch, themedConfetti, flyStarsToCounter, transitionTo,
} from './uiArt.js';
import { makeCharacter } from './characterRig.js';

import {illustratedPanel} from './illustratedArt.js';
const W = 720;

function haptic(effect) { try { window.lib?.haptics?.play(effect); } catch (_) {} }

export class MorningMayhemScene extends Phaser.Scene {
  constructor() { super('MorningMayhem'); }

  preload() {
    preloadUiAssets(this);
    const ids = [
      'home_bg', 'ticky', 'point_hand', 'day_sun', 'night_moon', 'ui_woven_tray',
      'routine_wake', 'routine_dress', 'routine_breakfast', 'routine_brush',
      'routine_bath', 'routine_sleep', 'routine_dinner', 'routine_school',
      'routine_socks', 'routine_shoes',
    ];
    for (const id of ids) {
      let asset;
      try { asset = window.lib?.getAsset?.(({ticky:'ticky_pop',chef_coco:'coco_pop',tiko:'tiko_pop',tower_bird:'tiko_pop'}[id]||id)); } catch (_) { asset = null; }
      if (asset?.url && !this.textures.exists(id)) this.load.image(id, asset.url);
    }
  }

  init(data) {
    this.config = data.config || {};
    this.mode = data.mode || 'play';
    this.myDay = data.myDay && typeof data.myDay === 'object' ? data.myDay : null;
  }

  create() {
    const grade = getActivityBank(this.config);
    this.myDayPlan = this.myDay ? getMyDayPlan(this.myDay.dayIndex, grade) : null;
    const qCount = resolveQuestionsPerRound(this.config);
    this.questions = this.myDayPlan
      ? [this.myDayPlan.step1Routine]
      : fitQuestionCount(getHomeQuestions(grade), qCount);
    this.questionIndex = 0;
    this.mistakes = 0;
    this.busy = false;
    this.roundLayer = null;
    this.demoTween = null;

    if (this.textures.exists('home_bg')) this.add.image(W / 2, 640, 'home_bg').setDisplaySize(W, 1280);
    else this.add.rectangle(W / 2, 640, W, 1280, 0xffe6cc);

    // Warm window glow & rising sun overlay (brightens when the full routine is solved!)
    this.windowSun = this.textures.exists('day_sun')
      ? this.add.image(76, 415, 'day_sun').setDisplaySize(86, 86).setDepth(1).setAlpha(0.45)
      : null;
    this.roomBrightGlow = this.add.rectangle(W / 2, 640, W, 1280, 0xfff5c0).setDepth(3).setAlpha(0);

    addAtmosphere(this, { rays: true, motes: 8, leaves: true });

    // Small painted wooden sign hanging on the wall
    const { container: hdr } = makePaintedPlaque(
      this, W / 2, 46, 300, 48,
      this.myDayPlan ? this.myDayPlan.day.title.toUpperCase() : 'MY ROUTINE',
      this.myDayPlan ? '22px' : '26px', 12
    );

    this.tickyRig = makeCharacter(this, 'ticky', 88, 132, 102, 110, { depth: 10 });
    // Gentle pendulum idle swing on the clock mascot
    this.tweens.add({
      targets: this.tickyRig.container, angle: { from: -3, to: 3 },
      yoyo: true, repeat: -1, duration: 1500, ease: 'Sine.inOut',
    });

    // Themed star tokens for progress
    this.tokenRow = makeThemedTokenRow(this, this.questions.length, W / 2, 114, 'star', 12);

    this.mapButton = makeMapButton(this, this.config, this.mode, 70, 1195);
    makeSoundToggleButton(this, this.mode, 650, 1195);
    this.bindInput();
    this.loadQuestion();
    entrancePushAndPop(this, [hdr, this.tickyRig.container]);
    this.input.on('pointerdown', unlockAudio);
  }

  updatePips() {
    this.tokenRow?.update(this.questionIndex);
  }

  clearRoundLayer() {
    this.stopDemo();
    if (this.roundLayer) {
      this.roundLayer.destroy(true);
      this.roundLayer = null;
    }
    this.slots = [];
    this.cards = [];
    this.baskets = [];
    this.activeBasketCard = null;
  }

  loadQuestion() {
    this.clearRoundLayer();
    this.busy = false;
    this.questionMistakes = 0;
    this.updatePips();

    if (this.questionIndex >= this.questions.length) {
      if (this.myDayPlan) {
        this.scene.start('TownMap', {
          config: this.config,
          mode: this.mode,
          myDayWalk: {
            dayIndex: this.myDay.dayIndex,
            fromStep: 0,
            toStep: 1,
            mistakes: (this.myDay.mistakes || 0) + this.mistakes,
          },
        });
        return;
      }
      this.showCelebration();
      return;
    }

    this.roundLayer = this.add.container(0, 0).setDepth(15);
    const q = this.questions[this.questionIndex];
    if (q.type === 'order') this.buildOrderQuestion(q);
    else if (q.type === 'basket') this.buildBasketQuestion(q);
    else if (q.type === 'beforeAfter') this.buildBeforeAfterQuestion(q);
  }

  slotPositions(count) {
    if (count === 4) {
      // Gently rising arc along the painted "day path" on the bedroom wall
      return [
        { x: 105, y: 505, w: 148, h: 158 },
        { x: 275, y: 472, w: 148, h: 158 },
        { x: 445, y: 446, w: 148, h: 158 },
        { x: 615, y: 425, w: 148, h: 158 },
      ];
    }
    if (count === 5) {
      return [
        { x: 170, y: 375, w: 164, h: 156 },
        { x: 360, y: 375, w: 164, h: 156 },
        { x: 550, y: 375, w: 164, h: 156 },
        { x: 265, y: 550, w: 164, h: 156 },
        { x: 455, y: 550, w: 164, h: 156 },
      ];
    }
    return [
      { x: 170, y: 375, w: 164, h: 156 },
      { x: 360, y: 375, w: 164, h: 156 },
      { x: 550, y: 375, w: 164, h: 156 },
      { x: 170, y: 550, w: 164, h: 156 },
      { x: 360, y: 550, w: 164, h: 156 },
      { x: 550, y: 550, w: 164, h: 156 },
    ];
  }

  trayPositions(count) {
    if (count === 4) {
      return [
        { x: 105, y: 920, w: 152, h: 162 },
        { x: 275, y: 920, w: 152, h: 162 },
        { x: 445, y: 920, w: 152, h: 162 },
        { x: 615, y: 920, w: 152, h: 162 },
      ];
    }
    if (count === 5) {
      return [
        { x: 170, y: 825, w: 164, h: 156 },
        { x: 360, y: 825, w: 164, h: 156 },
        { x: 550, y: 825, w: 164, h: 156 },
        { x: 265, y: 1000, w: 164, h: 156 },
        { x: 455, y: 1000, w: 164, h: 156 },
      ];
    }
    return [
      { x: 170, y: 825, w: 164, h: 156 },
      { x: 360, y: 825, w: 164, h: 156 },
      { x: 550, y: 825, w: 164, h: 156 },
      { x: 170, y: 1000, w: 164, h: 156 },
      { x: 360, y: 1000, w: 164, h: 156 },
      { x: 550, y: 1000, w: 164, h: 156 },
    ];
  }

  buildOrderQuestion(q) {
    this.roundLayer.add(this.add.text(360,225,'Put the routine in order',{fontFamily:FONT,fontSize:'31px',fontStyle:'bold',color:'#173f72',stroke:'#fff',strokeThickness:4}).setOrigin(.5));
    this.roundLayer.add(this.add.text(360,267,'Drag the pictures into the frames',{fontFamily:FONT,fontSize:'22px',fontStyle:'bold',color:'#24344f'}).setOrigin(.5));
    const count = q.cards.length;
    const sPos = this.slotPositions(count);
    const tPos = this.trayPositions(count);

    // Painted "day path" arc on the bedroom wall (sunrise at Frame 1 -> full sun at Frame 4)
    const pathG = this.add.graphics();
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const px = Phaser.Math.Linear(sPos[0].x, sPos[sPos.length - 1].x, t);
      const py = Phaser.Math.Linear(sPos[0].y, sPos[sPos.length - 1].y, t) - Math.sin(t * Math.PI) * 14;
      pathG.fillStyle(0xffd275, 0.55).fillCircle(px, py, 6);
    }
    this.roundLayer.add(pathG);

    if (this.textures.exists('day_sun')) {
      // Small sunrise peeking above frame 1, and full sun glowing above frame 4
      const sunrise = this.add.image(sPos[0].x, sPos[0].y - 104, 'day_sun').setDisplaySize(48, 48).setAlpha(0.75);
      const fullSun = this.add.image(sPos[sPos.length - 1].x, sPos[sPos.length - 1].y - 110, 'day_sun').setDisplaySize(78, 78);
      this.roundLayer.add([sunrise, fullSun]);
    }

    // Woven wicker tray sitting on the wooden floor (for 4-card routines)
    if (count === 4) {
      const trayShadow = this.add.graphics();
      trayShadow.fillStyle(0x422618, 0.24).fillEllipse(W / 2, 990, 650, 72);
      this.roundLayer.add(trayShadow);
      if (this.textures.exists('ui_woven_tray')) {
        // The illustrated routine cards sit directly in the room; no placeholder tray.
      }
    }

    this.expectedIds = q.cards.map((c) => c.id);
    this.slots = sPos.map((pos, idx) => {
      const slot = this.add.container(pos.x, pos.y);
      // Hanging nail & ribbon on the bedroom wall
      const hanger = this.add.graphics();
      hanger.lineStyle(3, 0xb88642).lineBetween(-22, -pos.h / 2 + 4, 0, -pos.h / 2 - 18);
      hanger.lineBetween(22, -pos.h / 2 + 4, 0, -pos.h / 2 - 18);
      hanger.fillStyle(0xd9a13b).fillCircle(0, -pos.h / 2 - 18, 6);
      slot.add(hanger);

      const glow = this.add.graphics();
      const drawSlot = (state) => {
        glow.clear();
        if (state === 'correct') {
          glow.fillStyle(0xfff5c0, 0.35).fillRoundedRect(-pos.w / 2 - 8, -pos.h / 2 - 8, pos.w + 16, pos.h + 16, 24);
          glow.lineStyle(7, 0x2fa35a, 0.95).strokeRoundedRect(-pos.w / 2 - 4, -pos.h / 2 - 4, pos.w + 8, pos.h + 8, 22);
        } else if (state === 'settled') {
          glow.fillStyle(0xfff0a8, 0.35).fillRoundedRect(-pos.w / 2 - 6, -pos.h / 2 - 6, pos.w + 12, pos.h + 12, 22);
        } else if (state === 'glow') {
          glow.lineStyle(5, 0xffbe3d, 0.75).strokeRoundedRect(-pos.w / 2 - 3, -pos.h / 2 - 3, pos.w + 6, pos.h + 6, 22);
        }
      };
      drawSlot('idle');
      slot.add(glow);
      if (this.textures.exists('ui_picture_frame')) {
        slot.add(illustratedPanel(this,'ui_clean_card',0,0,pos.w+14,pos.h+14)||this.add.image(0,0,'ui_picture_frame').setDisplaySize(pos.w+14,pos.h+14));
        slot.add(this.add.text(0,0,String(idx+1),{fontFamily:FONT,fontSize:'48px',fontStyle:'bold',color:'#c1b775'}).setOrigin(.5));
      } else {
        const fg = this.add.graphics();
        fg.fillStyle(0xfff3d8, 0.96).fillRoundedRect(-pos.w / 2, -pos.h / 2, pos.w, pos.h, 24);
        fg.lineStyle(4, 0xd99b52).strokeRoundedRect(-pos.w / 2, -pos.h / 2, pos.w, pos.h, 24);
        slot.add(fg);
      }
      this.tweens.add({ targets: glow, alpha: 0.38, yoyo: true, repeat: -1, duration: 850, delay: idx * 120 });
      slot.drawSlot = drawSlot;
      slot.w = pos.w;
      slot.h = pos.h;
      slot.card = null;
      slot.locked = false;
      this.roundLayer.add(slot);
      return slot;
    });

    const shuffled = shuffleCards(q.cards);
    this.cards = shuffled.map((def, idx) => {
      const pos = tPos[idx];
      const card = this.createCard(def, pos.x, pos.y, pos.w, pos.h);
      card.homeX = pos.x;
      card.homeY = pos.y;
      card.slotIndex = null;
      card.locked = false;
      this.roundLayer.add(card);
      return card;
    });

    if (this.mode !== 'edit') this.playGhostHandDemo(this.cards[0], this.slots[0]);
  }

  createCard(def, x, y, w, h) {
    const card = makeBoardGameTile(this, def, x, y, w, h, 0xe5aa52);
    if (this.mode !== 'edit') {
      card.setInteractive({ useHandCursor: true, draggable: true });
      this.input.setDraggable(card);
    }
    return card;
  }

  buildBasketQuestion(q) {
    // Cozy woven wicker SUN basket & MOON basket
    const defs = [
      { id: 'sun', x: 205, y: 450, img: 'day_sun', label: 'MORNING', rim: 0xf2a63d },
      { id: 'moon', x: 515, y: 450, img: 'night_moon', label: 'NIGHT', rim: 0x5c7cfa },
    ];
    this.baskets = defs.map((b) => {
      const box = this.add.container(b.x, b.y);
      const g = this.add.graphics();
      const draw = (glow) => {
        g.clear();
        g.fillStyle(0x422618, 0.2).fillEllipse(0, 96, 200, 36);
        if (glow) g.lineStyle(7, b.rim).strokeCircle(0, 0, 128);
      };
      draw(false);
      box.add(g);
      if (this.textures.exists('ui_wicker_basket')) {
        box.add(this.add.image(0, 10, 'ui_wicker_basket').setDisplaySize(236, 214));
      }
      const icon = this.add.image(0, -45, b.img).setDisplaySize(108, 108);
      const txt = this.add.text(0, 74, b.label, {
        fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#fff8e6',
        stroke: '#25233a', strokeThickness: 6,
      }).setOrigin(0.5);
      box.add([icon, txt]);
      box.basketId = b.id;
      box.draw = draw;
      this.roundLayer.add(box);
      return box;
    });

    const card = this.createCard(q.card, W / 2, 850, 210, 210);
    card.homeX = W / 2;
    card.homeY = 850;
    card.isBasketCard = true;
    card.expectedBasket = q.answer;
    this.roundLayer.add(card);
    this.activeBasketCard = card;

    const targetBasket = this.baskets.find((b) => b.basketId === q.answer) || this.baskets[0];
    if (this.mode !== 'edit') this.playGhostHandDemo(card, targetBasket);
  }

  buildBeforeAfterQuestion(q) {
    const badge = this.add.container(W / 2, 300);
    const bg = this.add.graphics();
    bg.fillStyle(0x523959, 0.16).fillRoundedRect(-162, -40, 324, 82, 30);
    bg.fillStyle(0xfff6e0).fillRoundedRect(-165, -45, 330, 82, 30);
    bg.lineStyle(5, 0x5cb3ff).strokeRoundedRect(-165, -45, 330, 82, 30);
    badge.add([bg, this.add.text(0, -4, q.question, {
      fontFamily: FONT, fontSize: '40px', fontStyle: 'bold', color: '#3b6fd8',
    }).setOrigin(0.5)]);
    this.roundLayer.add(badge);

    const choices = [
      { def: q.left, x: 200 },
      { def: q.right, x: 520 },
    ];
    choices.forEach((ch) => {
      const card = this.createCard(ch.def, ch.x, 630, 240, 260);
      if (this.mode !== 'edit') {
        this.input.setDraggable(card, false);
        card.on('pointerdown', () => {
          if (this.busy) return;
          this.stopDemo();
          if (ch.def.id === q.answer) {
            this.busy = true;
            card.drawBg('correct');
            this.tickyRig?.landReact(true);
            this.tweens.add({ targets: card, scale: 1.1, yoyo: true, duration: 180 });
            sfx.ding(); haptic('success');
            this.confetti();
            this.time.delayedCall(900, () => {
              this.questionIndex += 1;
              this.loadQuestion();
            });
          } else {
            this.mistakes += 1;
            this.questionMistakes += 1;
            card.drawBg('wrong');
            this.tickyRig?.landReact(false);
            sfx.boop(); haptic('tick');
            if (shouldRevealAnswer(this.questionMistakes)) {
              this.busy = true;
              const rightCard = this.roundLayer.list.find((c) => c.def?.id === q.answer);
              this.tweens.add({
                targets: card, angle: { from: -8, to: 8 }, yoyo: true, repeat: 2, duration: 70,
                onComplete: () => {
                  card.setAngle(0); card.drawBg('normal');
                  if (rightCard) {
                    rightCard.drawBg('correct');
                    this.tweens.add({ targets: rightCard, scale: 1.12, yoyo: true, repeat: 1, duration: 220 });
                  }
                  sfx.ding();
                  this.time.delayedCall(950, () => { this.questionIndex += 1; this.loadQuestion(); });
                },
              });
              return;
            }
            this.tweens.add({
              targets: card, angle: { from: -8, to: 8 }, yoyo: true, repeat: 3, duration: 70,
              onComplete: () => { card.setAngle(0); card.drawBg('normal'); },
            });
          }
        });
      }
      this.roundLayer.add(card);
    });
  }

  playGhostHandDemo(card, target) {
    if (!card || !target || !this.textures.exists('point_hand')) return;
    this.stopDemo();
    this.ghostHand = this.add.image(card.homeX + 36, card.homeY + 36, 'point_hand')
      .setDisplaySize(64, 60).setDepth(50).setAlpha(0);
    this.roundLayer.add(this.ghostHand);
    const motion = { p: 0 };
    this.demoTween = this.tweens.add({
      targets: motion, p: 1, delay: 450, duration: 900, yoyo: true, repeat: 1, ease: 'Sine.easeInOut',
      onStart: () => { if (this.ghostHand) this.ghostHand.setAlpha(0.92); },
      onUpdate: () => {
        if (!this.ghostHand) return;
        this.ghostHand.setPosition(
          Phaser.Math.Linear(card.homeX + 36, target.x + 28, motion.p),
          Phaser.Math.Linear(card.homeY + 36, target.y + 28, motion.p)
        );
      },
      onComplete: () => this.stopDemo(),
    });
  }

  stopDemo() {
    this.demoTween?.stop();
    this.demoTween = null;
    if (this.ghostHand) {
      this.ghostHand.destroy();
      this.ghostHand = null;
    }
  }

  bindInput() {
    this.onDragStart = (_, obj) => {
      if (this.busy || obj.locked) return;
      this.stopDemo();
      obj.setDepth(40);
      this.tweens.killTweensOf(obj);
      obj.setLifted?.(true);
      sfx.press();
    };
    this.onDrag = (_, obj, dragX, dragY) => {
      if (this.busy || obj.locked) return;
      obj.setPosition(dragX, dragY);
      this.tickyRig?.lookAt(dragX, dragY);
    };
    this.onDragEnd = (_, obj) => {
      if (this.busy || obj.locked) return;
      obj.setDepth(20);
      obj.setLifted?.(false);
      this.tickyRig?.resetPose();
      if (obj.isBasketCard) {
        this.handleBasketDrop(obj);
        return;
      }
      const slotIdx = this.findNearestSlot(obj.x, obj.y);
      if (slotIdx >= 0 && !this.slots[slotIdx].locked) {
        this.placeCardInSlot(obj, slotIdx);
      } else {
        this.returnCardToTray(obj);
      }
    };
    this.input.on('dragstart', this.onDragStart);
    this.input.on('drag', this.onDrag);
    this.input.on('dragend', this.onDragEnd);
    this.events.once('shutdown', () => {
      this.input.off('dragstart', this.onDragStart);
      this.input.off('drag', this.onDrag);
      this.input.off('dragend', this.onDragEnd);
    });
  }

  findNearestSlot(x, y) {
    let best = -1, minDist = 115;
    this.slots.forEach((slot, idx) => {
      if (slot.locked) return;
      const d = Math.hypot(x - slot.x, y - slot.y);
      if (d < minDist) { minDist = d; best = idx; }
    });
    return best;
  }

  placeCardInSlot(card, slotIdx) {
    if (card.slotIndex !== null && this.slots[card.slotIndex]) {
      this.slots[card.slotIndex].card = null;
    }
    const existing = this.slots[slotIdx].card;
    if (existing && existing !== card) {
      this.returnCardToTray(existing);
    }
    this.slots[slotIdx].card = card;
    this.slots[slotIdx].drawSlot('settled');
    card.slotIndex = slotIdx;
    sfx.pop(); haptic('tap');
    this.tweens.add({
      targets: card, x: this.slots[slotIdx].x, y: this.slots[slotIdx].y,
      duration: 160, ease: 'Back.easeOut',
      onComplete: () => {
        squashAndStretch(this, card);
        this.checkIfAllSlotsFilled();
      },
    });
  }

  returnCardToTray(card) {
    if (card.slotIndex !== null && this.slots[card.slotIndex]) {
      this.slots[card.slotIndex].card = null;
    }
    card.slotIndex = null;
    card.drawBg('normal');
    this.tweens.add({
      targets: card, x: card.homeX, y: card.homeY, angle: 0,
      duration: 220, ease: 'Back.easeOut',
    });
  }

  checkIfAllSlotsFilled() {
    if (this.busy || !this.slots.length) return;
    if (this.slots.some((s) => !s.card)) return;

    this.busy = true;
    const placedIds = this.slots.map((s) => s.card?.def.id);
    const evalRes = evaluateRoutineSlots(placedIds, this.expectedIds);

    evalRes.results.forEach((ok, idx) => {
      const slot = this.slots[idx];
      const card = slot.card;
      if (ok) {
        slot.locked = true;
        card.locked = true;
        slot.drawSlot('correct');
        card.drawBg('correct');
      } else {
        card.drawBg('wrong');
      }
    });

    if (evalRes.allCorrect) {
      sfx.ding(); haptic('success');
      this.tickyRig?.landReact(true);
      popSparkles(this, W / 2, 475, 12);
      // The sun in the window rises and the bedroom brightens!
      if (this.windowSun) {
        this.tweens.add({ targets: this.windowSun, y: 315, alpha: 1, scale: this.windowSun.scaleX * 1.15, duration: 750, ease: 'Sine.easeOut' });
      }
      if (this.roomBrightGlow) {
        this.tweens.add({ targets: this.roomBrightGlow, alpha: 0.24, yoyo: true, duration: 600, ease: 'Sine.inOut' });
      }
      this.confetti();
      this.time.delayedCall(950, () => {
        this.questionIndex += 1;
        this.loadQuestion();
      });
      return;
    }

    this.mistakes += 1;
    this.questionMistakes += 1;
    this.tickyRig?.landReact(false);
    sfx.boop(); haptic('tick');

    if (shouldRevealAnswer(this.questionMistakes)) {
      // Gently glide the remaining cards into their right slots and move on.
      evalRes.wrongIndices.forEach((idx) => {
        const slot = this.slots[idx];
        if (slot.card) slot.card.slotIndex = null;
        slot.card = null;
      });
      evalRes.wrongIndices.forEach((idx) => {
        const expectedId = this.expectedIds[idx];
        const rightCard = this.cards.find((c) => c.def.id === expectedId && !c.locked);
        const slot = this.slots[idx];
        if (rightCard) {
          rightCard.locked = true;
          slot.locked = true;
          slot.drawSlot('correct');
          rightCard.drawBg('correct');
          this.tweens.add({ targets: rightCard, x: slot.x, y: slot.y, angle: 0, duration: 420, ease: 'Sine.easeInOut' });
        }
      });
      sfx.ding();
      this.time.delayedCall(1100, () => {
        this.questionIndex += 1;
        this.loadQuestion();
      });
      return;
    }

    // Wrong cards wiggle, then bounce back to the tray!
    evalRes.wrongIndices.forEach((idx) => {
      const slot = this.slots[idx];
      const card = slot.card;
      slot.card = null;
      card.slotIndex = null;
      this.tweens.add({
        targets: card, angle: { from: -10, to: 10 }, yoyo: true, repeat: 3, duration: 75,
        onComplete: () => {
          card.setAngle(0);
          card.drawBg('normal');
          this.tweens.add({
            targets: card, x: card.homeX, y: card.homeY, duration: 280, ease: 'Back.easeOut',
          });
        },
      });
    });
    this.time.delayedCall(620, () => { this.busy = false; });
  }

  handleBasketDrop(card) {
    let picked = null, best = 180;
    for (const b of this.baskets) {
      const d = Math.hypot(card.x - b.x, card.y - b.y);
      if (d < best) { best = d; picked = b; }
    }
    if (!picked) {
      this.returnCardToTray(card);
      return;
    }
    if (picked.basketId === card.expectedBasket) {
      this.busy = true;
      picked.draw(true);
      card.drawBg('correct');
      this.tickyRig?.landReact(true);
      sfx.ding(); haptic('success');
      this.tweens.add({
        targets: card, x: picked.x, y: picked.y - 4, scale: 0.62, duration: 220, ease: 'Back.easeOut',
      });
      popSparkles(this, picked.x, picked.y - 10, 10);
      this.confetti();
      this.time.delayedCall(950, () => {
        this.questionIndex += 1;
        this.loadQuestion();
      });
    } else {
      this.mistakes += 1;
      this.questionMistakes += 1;
      card.drawBg('wrong');
      this.tickyRig?.landReact(false);
      sfx.boop(); haptic('tick');
      if (shouldRevealAnswer(this.questionMistakes)) {
        this.busy = true;
        const rightBasket = this.baskets.find((b) => b.basketId === card.expectedBasket);
        this.tweens.add({
          targets: card, angle: { from: -8, to: 8 }, yoyo: true, repeat: 2, duration: 70,
          onComplete: () => {
            card.setAngle(0);
            if (rightBasket) {
              rightBasket.draw(true);
              card.drawBg('correct');
              this.tweens.add({ targets: card, x: rightBasket.x, y: rightBasket.y + 10, scale: 0.72, duration: 420, ease: 'Sine.easeInOut' });
            }
            sfx.ding();
            this.time.delayedCall(1000, () => { this.questionIndex += 1; this.loadQuestion(); });
          },
        });
        return;
      }
      this.tweens.add({
        targets: card, angle: { from: -10, to: 10 }, yoyo: true, repeat: 3, duration: 75,
        onComplete: () => this.returnCardToTray(card),
      });
    }
  }

  showCelebration() {
    this.roundLayer = this.add.container(0, 0).setDepth(20);
    const stars = computeHomeStars(this.mistakes);
    earnStars('home', stars);
    recordRoundOutcome(this.mistakes);
    this.tickyRig?.happy();
    sfx.ding(); haptic('success');
    themedConfetti(this, 'leaves');
    flyStarsToCounter(this, W / 2, 520, stars, W / 2, 114);

    this.roundLayer.add(makePaintedBoard(this, W / 2, 530, 550, 440, 20));

    this.roundLayer.add(this.add.text(W / 2, 395, 'GREAT JOB!', {
      fontFamily: FONT, fontSize: '56px', fontStyle: 'bold', color: '#25233a',
      stroke: '#fff7e0', strokeThickness: 5,
    }).setOrigin(0.5));

    for (let s = 0; s < 3; s++) {
      const filled = s < stars;
      const star = this.add.text(W / 2 + (s - 1) * 110, 520, '★', {
        fontFamily: FONT, fontSize: '96px',
        color: filled ? '#ffb703' : '#d6cad6',
        stroke: filled ? '#9c6300' : '#b2a3b4', strokeThickness: 6,
      }).setOrigin(0.5);
      this.roundLayer.add(star);
      if (filled) {
        this.tweens.add({ targets: star, scale: { from: 0.4, to: 1.1 }, duration: 350, delay: s * 140, ease: 'Back.easeOut' });
      }
    }

    const { container: btn } = makePaintedButton(this, W / 2, 665, 360, 94, 'BACK TO MAP', '32px', 25);
    btn.setInteractive({ useHandCursor: true });
    btn.on('pointerdown', () => {
      sfx.press();
      transitionTo(this, 'TownMap', { config: this.config, mode: this.mode, myDay: false }, 'leaves');
    });
    this.roundLayer.add(btn);
  }

  confetti() {
    themedConfetti(this, 'leaves');
  }
}
