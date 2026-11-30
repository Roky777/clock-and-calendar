import {getActivityBank} from './levelCatalog.js';
// Clock Tower: 6 mixed rounds (Set the Clock + Match 3) adapted to Grade 1, 2, or 3.
import { ClockComponent } from './ClockComponent.js';
import { handAngles, formatDigital } from './clockMath.js';
import { checkClockHands, getTowerQuestions, computeTowerStars } from './towerLogic.js';
import { getMyDayPlan } from './myDayLogic.js';
import { shouldRevealAnswer } from './adaptiveState.js';
import { resolveSnapMode, resolveQuestionsPerRound, fitQuestionCount } from './progressState.js';
import {
  getProgress, earnStars, makeMapButton, makeSoundToggleButton, getDifficultyOffset, recordRoundOutcome,
} from './gameStore.js';
import { sfx, unlockAudio } from './audio.js';
import {
  FONT, preloadUiAssets, addAtmosphere, makePaintedPlaque, makePaintedButton,
  makePaintedBoard, makeSpeechBubble, makeThemedTokenRow, makeDigitalPlaque, popSparkles,
  entrancePushAndPop, squashAndStretch, themedConfetti, flyStarsToCounter, transitionTo,
} from './uiArt.js';
import { makeCharacter } from './characterRig.js';

const W = 720;

function haptic(effect) { try { window.lib?.haptics?.play(effect); } catch (_) {} }

export class ClockTowerScene extends Phaser.Scene {
  constructor() { super('ClockTower'); }

  preload() {
    preloadUiAssets(this);
    for (const id of ['tower_bg', 'ticky', 'clock_case', 'tower_bird', 'point_hand']) {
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
    this.snapMode = resolveSnapMode(this.config?.clock?.snapMode, grade);
    this.myDayPlan = this.myDay ? getMyDayPlan(this.myDay.dayIndex, grade) : null;
    const qCount = resolveQuestionsPerRound(this.config);
    this.questions = this.myDayPlan
      ? [{ type: 'set', ...this.myDayPlan.step2Clock }]
      : fitQuestionCount(getTowerQuestions(grade), qCount);
    this.questionIndex = 0;
    this.mistakes = 0;
    this.busy = false;
    this.roundLayer = null;
    this.demoTween = null;

    if (this.textures.exists('tower_bg')) this.add.image(W / 2, 640, 'tower_bg').setDisplaySize(W, 1280);
    else this.add.rectangle(W / 2, 640, W, 1280, 0xf6dfba);

    addAtmosphere(this, { rays: true, motes: 10, leaves: true, critters: 'bird' });

    // Painted wooden header plaque
    const { container: hdr } = makePaintedPlaque(
      this, W / 2, 46, 440, 58,
      this.myDayPlan ? this.myDayPlan.day.title.toUpperCase() : 'CLOCK TOWER',
      this.myDayPlan ? '26px' : '32px', 12
    );

    this.tickyRig = makeCharacter(this, 'ticky', 96, 184, 118, 128, { depth: 10 });

    this.bubble = makeSpeechBubble(this, 418, 184, 430, 112, 10);
    this.promptText = this.add.text(-4, -5, '', {
      fontFamily: FONT, fontSize: '27px', fontStyle: 'bold', color: '#25233a', align: 'center',
      wordWrap: { width: 396 },
    }).setOrigin(0.5);
    this.bubble.add(this.promptText);

    const pipCount = this.myDayPlan ? 3 : this.questions.length;
    this.tokenRow = makeThemedTokenRow(this, pipCount, W / 2, 102, 'clock', 12);

    makeMapButton(this, this.config, this.mode, 70, 1195);
    makeSoundToggleButton(this, this.mode, 650, 1195);
    this.bindMatchDrag();
    this.loadQuestion();
    entrancePushAndPop(this, [hdr, this.tickyRig.container, this.bubble]);
    this.input.on('pointerdown', unlockAudio);
  }

  updatePips() {
    const activeIdx = this.myDayPlan ? 1 : this.questionIndex;
    this.tokenRow?.update(activeIdx);
  }

  clearRoundLayer() {
    this.stopDemo();
    if (this.clock) {
      this.clock.destroy();
      this.clock = null;
    }
    if (this.roundLayer) {
      this.roundLayer.destroy(true);
      this.roundLayer = null;
    }
    this.matchTargets = [];
    this.matchCards = [];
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
            fromStep: 1,
            toStep: 2,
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
    if (q.type === 'set') this.buildSetRound(q);
    else this.buildMatchRound(q);
  }

  buildSetRound(q) {
    this.bubble.setVisible(true);
    this.promptText.setText(this.myDayPlan ? q.prompt : `Set the tower clock to\n${q.label}!`);
    const showDigital = this.config?.clock?.showDigital !== false;
    const digital = makeDigitalPlaque(this, W / 2, 912, 185, 56, '12:00', '36px', 16);
    digital.setVisible(showDigital);
    this.roundLayer.add(digital.container);

    this.clock = new ClockComponent(this, W / 2, 610, 210, {
      snapMode: this.snapMode,
      time: 0,
      onChange: (t) => digital.setText(formatDigital(t)),
    });
    this.clock.setDepth(16);
    this.clock.on('tick', () => haptic('tick'));
    if (this.mode === 'edit') this.clock.enabled = false;

    const { container: checkBtn } = makePaintedButton(this, W / 2, 1195, 330, 108, 'CHECK', '44px', 20);
    if (this.mode !== 'edit') {
      checkBtn.setInteractive({ useHandCursor: true });
      checkBtn.on('pointerdown', () => this.onCheckSetRound(q));
      this.tweens.add({ targets: checkBtn, scale: 1.04, yoyo: true, repeat: -1, duration: 750, ease: 'Sine.inOut' });
    }
    this.roundLayer.add(checkBtn);
  }

  onCheckSetRound(q) {
    if (this.busy || this.clock?.dragHand) return;
    const res = checkClockHands(q.minutes, this.clock.time);
    const easyMatch = getDifficultyOffset() === -1 && Math.abs(q.minutes - this.clock.time) <= 10;
    if (res.correct || easyMatch) {
      this.busy = true;
      this.clock.enabled = false;
      this.tickyRig?.landReact(true);
      this.popBirdAndAdvance();
    } else {
      this.mistakes += 1;
      this.questionMistakes += 1;
      this.tickyRig?.landReact(false);
      sfx.boop(); haptic('tick');
      if (shouldRevealAnswer(this.questionMistakes)) {
        this.busy = true;
        this.clock.enabled = false;
        this.clock.snapTo(q.minutes);
        this.time.delayedCall(600, () => this.popBirdAndAdvance());
        return;
      }
      // Flash wrong hand(s) and glow correct position(s) — no text hints!
      this.clock.flashWrongHands({
        hourWrong: res.hourWrong,
        minuteWrong: res.minuteWrong,
        targetMinutes: q.minutes,
      });
    }
  }

  buildMatchRound(q) {
    this.bubble.setVisible(false);
    const xs = [135, 360, 585];
    const clockY = 470;
    const radius = 84;

    // 3 small analog clocks in original order
    const clockTimes = q.pairs.map((p) => p);
    this.matchTargets = clockTimes.map((item, idx) => {
      const cx = xs[idx];
      const box = this.add.container(cx, clockY);
      const glow = this.add.graphics();
      const setGlow = (state) => {
        glow.clear();
        if (state === 'matched') {
          glow.lineStyle(7, 0x39b56a).strokeCircle(0, 0, radius + 16);
        } else if (state === 'hover') {
          glow.lineStyle(6, 0xffbe3d).strokeCircle(0, 0, radius + 16);
        }
      };
      box.add(glow);
      box.add(this.makeSmallClock(radius, item.minutes));
      box.setGlow = setGlow;
      box.minutes = item.minutes;
      box.matched = false;
      this.roundLayer.add(box);
      return box;
    });

    // 3 draggable time cards in a rotated order so they don't all line up directly underneath
    const cardOrder = [q.pairs[1], q.pairs[2], q.pairs[0]];
    this.matchCards = cardOrder.map((item, idx) => {
      const x = xs[idx];
      const y = 890;
      const card = this.add.container(x, y);
      const shadow = this.add.graphics();
      shadow.fillStyle(0x422618, 0.2).fillRoundedRect(-94, -58, 188, 126, 26);
      card.add(shadow);
      if (this.textures.exists('ui_parchment_card')) {
        card.add(this.add.image(0, 0, 'ui_parchment_card').setDisplaySize(204, 138));
      }
      const bg = this.add.graphics();
      const drawBg = (state = 'normal') => {
        bg.clear();
        if (!this.textures.exists('ui_parchment_card')) {
          bg.fillStyle(0xfff8e7).fillRoundedRect(-98, -66, 196, 130, 26);
        }
        if (state === 'correct') {
          bg.fillStyle(0x8be8a8, 0.3).fillRoundedRect(-96, -62, 192, 126, 24);
          bg.lineStyle(6, 0x2fa35a).strokeRoundedRect(-96, -62, 192, 126, 24);
        } else if (state === 'wrong') {
          bg.fillStyle(0xff9aa4, 0.3).fillRoundedRect(-96, -62, 192, 126, 24);
          bg.lineStyle(6, 0xd94e34).strokeRoundedRect(-96, -62, 192, 126, 24);
        } else if (!this.textures.exists('ui_parchment_card')) {
          bg.lineStyle(4, 0x5cb3ff).strokeRoundedRect(-98, -66, 196, 130, 26);
        }
      };
      drawBg('normal');
      const txt = this.add.text(0, -1, item.label, {
        fontFamily: FONT, fontSize: item.label.length > 9 ? '25px' : '30px',
        fontStyle: 'bold', color: '#25233a', align: 'center', wordWrap: { width: 176 },
      }).setOrigin(0.5);
      card.add([bg, txt]);
      card.drawBg = drawBg;
      card.setLifted = (lifted) => {
        shadow.clear();
        if (lifted) shadow.fillStyle(0x3a2010, 0.3).fillRoundedRect(-88, -50, 188, 128, 26);
        else shadow.fillStyle(0x422618, 0.2).fillRoundedRect(-94, -58, 188, 126, 26);
        this.tweens.add({ targets: card, scale: lifted ? 1.1 : 1, angle: lifted ? -4 : 0, duration: 110, ease: 'Back.easeOut' });
      };
      card.minutes = item.minutes;
      card.homeX = x;
      card.homeY = y;
      card.locked = false;
      card.setSize(196, 130);
      if (this.mode !== 'edit') {
        card.setInteractive({ useHandCursor: true, draggable: true });
        this.input.setDraggable(card);
      }
      this.roundLayer.add(card);
      return card;
    });

    if (this.mode !== 'edit' && this.questionIndex === 1) {
      const firstCard = this.matchCards[0];
      const targetClock = this.matchTargets.find((t) => t.minutes === firstCard.minutes);
      this.playMatchDemo(firstCard, targetClock);
    }
  }

  makeSmallClock(r, minutes) {
    const c = this.add.container(0, 0);
    if (this.textures.exists('clock_case')) {
      c.add(this.add.image(0, 0, 'clock_case').setDisplaySize((r + 12) * 2, (r + 12) * 2));
    } else {
      const bg = this.add.graphics();
      bg.fillStyle(0xf2a03d).fillCircle(0, 0, r + 12).fillStyle(0xfff6e4).fillCircle(0, 0, r);
      c.add(bg);
    }
    const g = this.add.graphics();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.lineStyle(3, 0x8a7a6a, 0.85).lineBetween(Math.sin(a) * (r - 20), -Math.cos(a) * (r - 20), Math.sin(a) * (r - 11), -Math.cos(a) * (r - 11));
    }
    for (const n of [12, 3, 6, 9]) {
      const a = (n / 12) * Math.PI * 2;
      c.add(this.add.text(Math.sin(a) * (r - 32), -Math.cos(a) * (r - 32), String(n), {
        fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#4a3b52',
      }).setOrigin(0.5));
    }
    const ang = handAngles(minutes);
    g.lineStyle(9, 0xe0533d).lineBetween(0, 0, Math.sin(ang.hour) * (r * 0.45), -Math.cos(ang.hour) * (r * 0.45));
    g.lineStyle(6, 0x3a6fd8).lineBetween(0, 0, Math.sin(ang.minute) * (r * 0.72), -Math.cos(ang.minute) * (r * 0.72));
    g.fillStyle(0x4a3b52).fillCircle(0, 0, 7);
    c.add(g);
    return c;
  }

  playMatchDemo(card, target) {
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
          Phaser.Math.Linear(card.homeX + 36, target.x + 24, motion.p),
          Phaser.Math.Linear(card.homeY + 36, target.y + 40, motion.p)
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

  bindMatchDrag() {
    this.onDragStart = (_, obj) => {
      if (this.busy || obj.locked || !this.matchCards.includes(obj)) return;
      this.stopDemo();
      obj.setDepth(40);
      obj.setLifted?.(true);
      sfx.press();
    };
    this.onDrag = (_, obj, dragX, dragY) => {
      if (this.busy || obj.locked || !this.matchCards.includes(obj)) return;
      obj.setPosition(dragX, dragY);
      this.tickyRig?.lookAt(dragX, dragY);
      const near = this.findNearestClockTarget(obj.x, obj.y);
      this.matchTargets.forEach((t) => {
        if (!t.matched) t.setGlow(t === near ? 'hover' : 'none');
      });
    };
    this.onDragEnd = (_, obj) => {
      if (this.busy || obj.locked || !this.matchCards.includes(obj)) return;
      obj.setDepth(20);
      obj.setLifted?.(false);
      this.tickyRig?.resetPose();
      this.matchTargets.forEach((t) => {
        if (!t.matched) t.setGlow('none');
      });
      const near = this.findNearestClockTarget(obj.x, obj.y);
      if (!near) {
        this.tweens.add({ targets: obj, x: obj.homeX, y: obj.homeY, duration: 220, ease: 'Back.easeOut' });
        return;
      }
      if (near.minutes === obj.minutes) {
        near.matched = true;
        near.setGlow('matched');
        obj.locked = true;
        obj.drawBg('correct');
        this.tickyRig?.landReact(true);
        sfx.pop(); haptic('tap');
        popSparkles(this, near.x, near.y, 8);
        this.tweens.add({
          targets: obj, x: near.x, y: near.y + 150, scale: 0.9, duration: 180, ease: 'Back.easeOut',
          onComplete: () => {
            squashAndStretch(this, obj);
            if (this.matchTargets.every((t) => t.matched)) {
              this.busy = true;
              this.popBirdAndAdvance();
            }
          },
        });
      } else {
        this.mistakes += 1;
        this.questionMistakes += 1;
        obj.drawBg('wrong');
        this.tickyRig?.landReact(false);
        sfx.boop(); haptic('tick');
        if (shouldRevealAnswer(this.questionMistakes)) {
          this.busy = true;
          this.tweens.add({
            targets: obj, angle: { from: -9, to: 9 }, yoyo: true, repeat: 2, duration: 70,
            onComplete: () => {
              obj.setAngle(0);
              for (const card of this.matchCards) {
                if (card.locked) continue;
                const targetClock = this.matchTargets.find((t) => t.minutes === card.minutes && !t.matched);
                if (targetClock) {
                  targetClock.matched = true;
                  targetClock.setGlow('matched');
                  card.locked = true;
                  card.drawBg('correct');
                  this.tweens.add({ targets: card, x: targetClock.x, y: targetClock.y + 150, scale: 0.9, duration: 420, ease: 'Sine.easeInOut' });
                }
              }
              this.time.delayedCall(550, () => this.popBirdAndAdvance());
            },
          });
          return;
        }
        this.tweens.add({
          targets: obj, angle: { from: -9, to: 9 }, yoyo: true, repeat: 3, duration: 70,
          onComplete: () => {
            obj.setAngle(0);
            obj.drawBg('normal');
            this.tweens.add({ targets: obj, x: obj.homeX, y: obj.homeY, duration: 240, ease: 'Back.easeOut' });
          },
        });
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

  findNearestClockTarget(x, y) {
    let best = null, minDist = 155;
    for (const t of this.matchTargets) {
      if (t.matched) continue;
      const d = Math.hypot(x - t.x, y - t.y);
      if (d < minDist) { minDist = d; best = t; }
    }
    return best;
  }

  popBirdAndAdvance() {
    sfx.ding(); haptic('success');
    popSparkles(this, W / 2, 340, 12);
    this.confetti();
    if (this.textures.exists('tower_bird')) {
      const bird = this.add.image(W / 2, 340, 'tower_bird').setDisplaySize(160, 144).setScale(0).setDepth(35);
      this.roundLayer.add(bird);
      this.tweens.add({
        targets: bird, scaleX: bird.scaleX || 0.2, scaleY: bird.scaleY || 0.2, duration: 1,
      });
      bird.setDisplaySize(160, 144);
      const tx = bird.scaleX, ty = bird.scaleY;
      bird.setScale(0);
      this.tweens.add({
        targets: bird, scaleX: tx, scaleY: ty, y: 295, duration: 360, ease: 'Back.easeOut',
        onComplete: () => {
          this.tweens.add({ targets: bird, angle: { from: -8, to: 8 }, yoyo: true, repeat: 3, duration: 140 });
        },
      });
    }
    this.time.delayedCall(1250, () => {
      this.questionIndex += 1;
      this.loadQuestion();
    });
  }

  showCelebration() {
    this.roundLayer = this.add.container(0, 0).setDepth(20);
    const stars = computeTowerStars(this.mistakes);
    earnStars('tower', stars);
    recordRoundOutcome(this.mistakes);
    this.promptText.setText('Tower Clocks Restored!');
    this.tickyRig?.happy();
    sfx.ding(); haptic('success');
    themedConfetti(this, 'feathers');
    flyStarsToCounter(this, W / 2, 545, stars, W / 2, 102);

    this.roundLayer.add(makePaintedBoard(this, W / 2, 535, 550, 450, 20));

    if (this.textures.exists('tower_bird')) {
      const bird = this.add.image(W / 2, 325, 'tower_bird').setDisplaySize(130, 118).setDepth(22);
      this.roundLayer.add(bird);
      this.tweens.add({ targets: bird, y: 315, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.inOut' });
    }

    this.roundLayer.add(this.add.text(W / 2, 425, 'GREAT JOB!', {
      fontFamily: FONT, fontSize: '54px', fontStyle: 'bold', color: '#25233a',
      stroke: '#fff7e0', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(22));

    for (let s = 0; s < 3; s++) {
      const filled = s < stars;
      const star = this.add.text(W / 2 + (s - 1) * 110, 545, '★', {
        fontFamily: FONT, fontSize: '96px',
        color: filled ? '#ffb703' : '#d6cad6',
        stroke: filled ? '#9c6300' : '#b2a3b4', strokeThickness: 6,
      }).setOrigin(0.5).setDepth(22);
      this.roundLayer.add(star);
      if (filled) {
        this.tweens.add({ targets: star, scale: { from: 0.4, to: 1.1 }, duration: 350, delay: s * 140, ease: 'Back.easeOut' });
      }
    }

    const { container: btn } = makePaintedButton(this, W / 2, 680, 360, 94, 'BACK TO MAP', '32px', 25);
    btn.setInteractive({ useHandCursor: true });
    btn.on('pointerdown', () => {
      sfx.press();
      transitionTo(this, 'TownMap', { config: this.cfg || this.config, mode: this.mode, myDay: false }, 'clouds');
    });
    this.roundLayer.add(btn);
  }

  confetti() {
    themedConfetti(this, 'feathers');
  }
}
