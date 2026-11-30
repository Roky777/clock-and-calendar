import {getActivityBank} from './levelCatalog.js';
// Chef Coco's Bakery: 5 grade-adapted baking & duration questions.
// Keeps the wall clock, desk oven, masked cupcake inside the oven, and DECORATE! reward.
import { ClockComponent } from './ClockComponent.js';
import { formatDigital, bakeOutcome, parseTime, retryTolerance } from './clockMath.js';
import { getBakeryQuestions, computeBakeryStars } from './bakeryLogic.js';
import { shouldRevealAnswer, adaptChoices } from './adaptiveState.js';
import { resolveSnapMode, resolveQuestionsPerRound, fitQuestionCount } from './progressState.js';
import {
  getProgress, earnStars, makeMapButton, makeSoundToggleButton, getDifficultyOffset, recordRoundOutcome,
} from './gameStore.js';
import { sfx, unlockAudio } from './audio.js';
import {
  FONT, preloadUiAssets, addAtmosphere, makePaintedButton, makePaintedBoard,
  makeSpeechBubble, makeThemedTokenRow, makeDigitalPlaque, popSparkles,
  entrancePushAndPop, squashAndStretch, themedConfetti, flyStarsToCounter, transitionTo,
} from './uiArt.js';
import { makeCharacter } from './characterRig.js';

const W = 720;

function haptic(effect) { try { window.lib?.haptics?.play(effect); } catch (_) {} }

export class BakeryScene extends Phaser.Scene {
  constructor() { super('Bakery'); }

  preload() {
    preloadUiAssets(this);
    const ids = [
      'bakery_bg', 'chef_coco', 'pink_oven', 'cupcake', 'clock_case',
      'candy_flower', 'sugar_stars', 'blueberries',
    ];
    for (const id of ids) {
      let asset;
      try { asset = window.lib?.getAsset?.(({ticky:'ticky_pop',chef_coco:'coco_pop',tiko:'tiko_pop',tower_bird:'tiko_pop'}[id]||id)); } catch (_) { asset = null; }
      if (asset?.url && !this.textures.exists(id)) this.load.image(id, asset.url);
    }
  }

  init(data) {
    this.cfg = data.config || {};
    this.mode = data.mode || 'play';
    this.myDay = Boolean(data.myDay);
  }

  create() {
    const clockCfg = this.cfg.clock || {};
    const grade = getActivityBank(this.cfg);
    this.grade = grade;
    this.questions = fitQuestionCount(getBakeryQuestions(grade), resolveQuestionsPerRound(this.cfg));
    this.questionIndex = 0;
    this.mistakes = 0;
    this.roundAttempt = 0;
    this.phase = 'clock'; // clock | choice | result | decorate | finished
    this.busy = false;
    this.result = null;
    this.decorItems = [];
    this.choiceGroup = null;

    const snapMode = resolveSnapMode(clockCfg.snapMode, grade);

    this.drawBackground();
    addAtmosphere(this, { rays: true, motes: 8, leaves: true });
    this.drawOven();
    this.drawCoco();

    // Themed star progress tokens below Coco's bubble
    this.tokenRow = makeThemedTokenRow(this, this.questions.length, W / 2, 240, 'star', 12);

    this.digital = makeDigitalPlaque(this, W / 2, 656, 240, 52, 'TIME  12:00', '32px', 14);
    this.digital.setVisible(clockCfg.showDigital !== false);

    this.clock = new ClockComponent(this, W / 2, 425, 148, {
      snapMode,
      time: parseTime('12:00'),
      onChange: (t) => {
        this.digital.setText(`TIME  ${formatDigital(t)}`);
        this.cocoRig?.lookAt(this.clock.x, this.clock.y);
      },
    });
    this.digital.setText(`TIME  ${formatDigital(this.clock.time)}`);
    this.clock.on('tick', () => haptic('tick'));

    this.makeHandLegend();
    this.makeHelpButton();
    this.makeBakeButton();
    this.mapBtn = makeMapButton(this, this.cfg, this.mode, 70, 1195);
    makeSoundToggleButton(this, this.mode, 650, 1195);
    this.loadQuestion();
    entrancePushAndPop(this, [this.coco, this.bubble, this.clock, this.bakeBtn]);

    if (this.mode === 'edit') {
      this.clock.enabled = false;
      this.bakeBtn.disableInteractive();
      this.helpBtn.disableInteractive();
    }
    this.input.on('pointerdown', unlockAudio);
  }

  drawBackground() {
    if (this.textures.exists('bakery_bg')) {
      this.add.image(W / 2, 640, 'bakery_bg').setDisplaySize(W, 1280);
      return;
    }
    this.add.rectangle(W / 2, 640, W, 1280, 0xffe3c7);
  }

  drawOven() {
    // Ground the oven on the wooden desk with a warm contact shadow.
    this.ovenShadow = this.add.graphics();
    this.ovenShadow.fillStyle(0x522a10, 0.28).fillEllipse(W / 2, 1122, 390, 42);

    if (this.textures.exists('pink_oven')) {
      this.ovenSprite = this.add.image(W / 2, 915, 'pink_oven').setDisplaySize(440, 446);
    } else {
      const g = this.add.graphics();
      g.fillStyle(0xf06c8b).fillRoundedRect(140, 720, 440, 390, 36);
      g.fillStyle(0x3b2633).fillRoundedRect(230, 860, 260, 150, 22);
      this.ovenSprite = g;
    }

    const winX = W / 2;
    const winY = 935;
    const winW = 252;
    const winH = 140;

    this.glow = this.add.graphics();
    this.glow.fillStyle(0xffa640, 1).fillRoundedRect(winX - winW / 2 + 6, winY - winH / 2 + 6, winW - 12, winH - 12, 16).setAlpha(0.16);

    const maskShape = this.make.graphics({ add: false });
    maskShape.fillStyle(0xffffff).fillRoundedRect(winX - winW / 2, winY - winH / 2, winW, winH, 16);
    this.ovenMask = maskShape.createGeometryMask();

    this.cupcakeHomeY = 945;
    this.cupcake = this.add.container(W / 2, this.cupcakeHomeY).setScale(0);
    this.cupcake.setMask(this.ovenMask);
    if (this.textures.exists('cupcake')) {
      this.cupcake.add(this.add.image(0, 0, 'cupcake').setDisplaySize(128, 144));
    } else {
      const c = this.add.graphics();
      c.fillStyle(0xffc6e0).fillCircle(-28, -48, 26).fillCircle(28, -48, 26).fillCircle(0, -72, 30);
      c.fillStyle(0x6ec6ff).fillPoints([{ x: -46, y: -30 }, { x: 46, y: -30 }, { x: 34, y: 0 }, { x: -34, y: 0 }], true);
      this.cupcake.add(c);
    }

    this.ovenGlass = this.add.graphics();
    this.ovenGlass.fillStyle(0xffe9d6, 0.1).fillRoundedRect(winX - winW / 2, winY - winH / 2, winW, winH, 16);
    this.ovenGlass.fillStyle(0xffffff, 0.14).fillTriangle(
      winX - winW / 2 + 12, winY - winH / 2 + 10,
      winX - winW / 2 + 92, winY - winH / 2 + 10,
      winX - winW / 2 + 12, winY - winH / 2 + 86
    );
  }

  drawCoco() {
    this.cocoRig = makeCharacter(this, 'chef_coco', 104, 138, 152, 219, { depth: 12 });
    this.coco = this.cocoRig.container;

    this.bubble = makeSpeechBubble(this, 430, 138, 450, 140, 12);
    this.bubbleText = this.add.text(0, -8, '', {
      fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#25233a', align: 'center',
      wordWrap: { width: 410 },
    }).setOrigin(0.5);
    this.actionCue = this.add.text(0, 44, '', {
      fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#3572bf',
    }).setOrigin(0.5).setVisible(false);
    this.bubble.add([this.bubbleText, this.actionCue]);
  }

  makeHandLegend() {
    this.handLegend = this.add.container(360, 610).setDepth(14);
    const g = this.add.graphics();
    g.fillStyle(0x422618, 0.2).fillRoundedRect(-168, -16, 336, 38, 19);
    g.fillStyle(0x233448).fillRoundedRect(-170, -20, 340, 38, 19);
    g.fillStyle(0xfff6e4).fillRoundedRect(-167, -17, 334, 32, 16);
    g.lineStyle(6, 0xe0533d).lineBetween(-133, -1, -119, -1);
    const hour = this.add.text(-83, -1, 'HOUR', {
      fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#803b3b',
    }).setOrigin(0.5);
    g.lineStyle(6, 0x3a6fd8).lineBetween(28, -1, 51, -1);
    const minute = this.add.text(104, -1, 'MINUTES', {
      fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#24579f',
    }).setOrigin(0.5);
    this.handLegend.add([g, hour, minute]);
  }

  makeHelpButton() {
    this.helpBtn = this.add.container(666, 650);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.15).fillCircle(2, 5, 40);
    g.fillStyle(0xffd65c).fillCircle(0, 0, 40);
    g.fillStyle(0xfff7db).fillCircle(0, -3, 32);
    const q = this.add.text(0, -3, '?', { fontFamily: FONT, fontSize: '44px', fontStyle: 'bold', color: '#664963' }).setOrigin(0.5);
    this.helpBtn.add([g, q]);
    this.helpBtn.setSize(90, 90).setInteractive({ useHandCursor: true });
    this.helpBtn.on('pointerdown', () => {
      if (this.phase !== 'clock' || !this.target) return;
      this.clock.showGuide(this.target);
      sfx.press();
    });
  }

  makeBakeButton() {
    const { container, label } = makePaintedButton(this, W / 2, 1195, 300, 108, 'BAKE!', '48px', 25);
    this.bakeBtn = container;
    this.bakeLabel = label;
    this.bakeBtn.setInteractive({ useHandCursor: true });
    this.bakeBtn.on('pointerdown', () => this.onMainButton());
    this.tweens.add({ targets: this.bakeBtn, scale: 1.05, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.inOut' });
  }

  updatePips() {
    this.tokenRow?.update(this.questionIndex);
  }

  clearChoices() {
    if (this.choiceGroup) {
      this.choiceGroup.destroy(true);
      this.choiceGroup = null;
    }
  }

  loadQuestion() {
    this.clearChoices();
    if (this.toppingTray) { this.toppingTray.destroy(true); this.toppingTray = null; }
    for (const item of this.decorItems) {
      this.tweens.killTweensOf(item);
      item.destroy();
    }
    this.decorItems = [];
    this.result = null;
    this.busy = false;
    this.roundAttempt = 0;
    this.updatePips();

    if (this.questionIndex >= this.questions.length) {
      this.showCelebration();
      return;
    }

    // Reset oven & cupcake inside the oven
    this.ovenShadow.setVisible(true);
    this.ovenSprite.setVisible(true);
    this.glow.setVisible(true);
    this.ovenGlass.setVisible(true);
    this.cupcake.setMask(this.ovenMask);
    this.cupcake.setPosition(W / 2, this.cupcakeHomeY).setScale(0).setAngle(0);
    this.actionCue.setVisible(false);

    const q = this.questions[this.questionIndex];
    this.currentQuestion = q;
    this.bubbleText.setFontSize(q.prompt.length > 40 ? '25px' : '30px').setText(q.prompt);
    this.tweens.add({ targets: this.bubble, scale: { from: 0.85, to: 1 }, duration: 280, ease: 'Back.easeOut' });

    if (q.type === 'bake') {
      this.phase = 'clock';
      this.target = q.minutes;
      this.clock.enabled = this.mode !== 'edit';
      this.clock.setVisible(true);
      this.digital.setVisible(this.cfg.clock?.showDigital !== false);
      this.handLegend.setVisible(true);
      this.helpBtn.setVisible(true);
      this.bakeBtn.setVisible(true).setAlpha(1);
      this.bakeLabel.setFontSize('50px').setText('BAKE!');
      if (this.mode !== 'edit') this.clock.showGuide(this.target);
    } else {
      // Grade 3 reverse duration question (3 answer choices)
      this.phase = 'choice';
      this.target = null;
      this.clock.enabled = false;
      this.clock.hideGuide();
      this.clock.setVisible(false);
      this.digital.setVisible(false);
      this.handLegend.setVisible(false);
      this.helpBtn.setVisible(false);
      this.bakeBtn.setVisible(false);
      this.buildDurationChoices(q);
    }
  }

  buildDurationChoices(q) {
    this.choiceGroup = this.add.container(0, 0);
    const diff = getDifficultyOffset();
    const choices = adaptChoices(q.choices, q.answer, diff);
    const xs = choices.length === 2 ? [235, 485] : [150, 360, 570];
    const btns = [];
    choices.forEach((choice, idx) => {
      const btn = this.add.container(xs[idx], 485);
      const g = this.add.graphics();
      const draw = (state = 'normal') => {
        g.clear();
        g.fillStyle(0x4d3454, 0.16).fillRoundedRect(-88, -56, 176, 120, 30);
        const fill = state === 'correct' ? 0xd8f8e1 : state === 'wrong' ? 0xffd7db : 0xfff8e7;
        const rim = state === 'correct' ? 0x39b56a : state === 'wrong' ? 0xe0533d : 0x5cb3ff;
        g.fillStyle(fill).fillRoundedRect(-90, -62, 180, 120, 30);
        g.lineStyle(diff === -1 ? 7 : 5, rim).strokeRoundedRect(-90, -62, 180, 120, 30);
      };
      draw('normal');
      btn.add([g, this.add.text(0, -2, choice, {
        fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#25233a',
      }).setOrigin(0.5)]);
      btn.choiceVal = choice;
      btn.draw = draw;
      btn.setSize(180, 120);
      if (diff === -1) btn.setScale(1.07);
      btns.push(btn);
      if (this.mode !== 'edit') {
        btn.setInteractive({ useHandCursor: true });
        btn.on('pointerdown', () => {
          if (this.phase !== 'choice' || this.busy) return;
          if (choice === q.answer) {
            this.busy = true;
            draw('correct');
            this.clearChoices();
            this.bakeBtn.setVisible(true);
            this.runBakeAnimation({ kind: 'perfect', scale: 1 });
          } else {
            this.mistakes += 1;
            this.roundAttempt += 1;
            draw('wrong');
            sfx.boop(); haptic('tick');
            if (shouldRevealAnswer(this.roundAttempt)) {
              this.busy = true;
              const rightBtn = btns.find((b) => b.choiceVal === q.answer);
              this.time.delayedCall(350, () => {
                if (rightBtn) {
                  rightBtn.draw('correct');
                  this.tweens.add({ targets: rightBtn, scale: 1.12, yoyo: true, duration: 200 });
                }
                this.time.delayedCall(500, () => {
                  this.clearChoices();
                  this.bakeBtn.setVisible(true);
                  this.runBakeAnimation({ kind: 'perfect', scale: 1 });
                });
              });
              return;
            }
            this.tweens.add({
              targets: btn, angle: { from: -6, to: 6 }, yoyo: true, repeat: 3, duration: 65,
              onComplete: () => { btn.setAngle(0); draw('normal'); },
            });
          }
        });
      }
      this.choiceGroup.add(btn);
    });
  }

  onMainButton() {
    if (this.phase === 'decorate') {
      this.questionIndex += 1;
      this.loadQuestion();
      return;
    }
    if (this.phase === 'result') {
      if (this.result?.kind !== 'perfect') {
        // Retry the same bake question
        this.phase = 'clock';
        this.result = null;
        this.bakeLabel.setFontSize('50px').setText('BAKE!');
        this.clock.enabled = true;
        this.actionCue.setVisible(false);
        this.tweens.add({ targets: this.cupcake, x: W / 2, y: this.cupcakeHomeY, scale: 0, angle: 0, duration: 240 });
        this.clock.showGuide(this.target);
        return;
      }
      this.openDecoration();
      return;
    }
    if (this.phase !== 'clock' || this.clock.dragHand || this.busy) return;
    this.clock.hideGuide();
    this.clock.enabled = false;
    const outcome = bakeOutcome(this.target, this.clock.time, retryTolerance(this.roundAttempt));
    this.runBakeAnimation(outcome);
  }

  runBakeAnimation(outcome) {
    this.busy = true;
    sfx.press(); sfx.oven();
    haptic('tap');
    this.bakeBtn.setAlpha(0.62);
    this.cupcake.setPosition(W / 2, this.cupcakeHomeY).setScale(0.15).setAngle(0);
    this.tweens.add({ targets: this.glow, alpha: 0.9, duration: 400, yoyo: true, hold: 600 });
    this.tweens.add({
      targets: this.cupcake, scale: outcome.scale, duration: 1200, delay: 250,
      ease: outcome.kind === 'giant' ? 'Back.easeOut' : 'Cubic.easeOut',
      onComplete: () => this.showOutcome(outcome),
    });
  }

  showOutcome(outcome) {
    this.phase = 'result';
    this.result = outcome;
    if (outcome.kind !== 'perfect') {
      this.roundAttempt += 1;
      this.mistakes += 1;
    }
    this.busy = false;
    this.actionCue.setVisible(true);
    this.bakeBtn.setAlpha(1);
    this.bakeLabel.setFontSize(outcome.kind === 'perfect' ? '40px' : '36px')
      .setText(outcome.kind === 'perfect' ? 'DECORATE!' : 'TRY AGAIN!');
    if (outcome.kind === 'perfect') {
      sfx.ding(); haptic('success');
      this.actionCue.setText('PERFECT TIMING!');
      popSparkles(this, W / 2, this.cupcakeHomeY - 40, 12);
      this.cocoRig?.landReact(true);
      this.confetti();
    } else if (shouldRevealAnswer(this.roundAttempt)) {
      // After 2 wrong tries on the same question, gently show the answer and move on!
      sfx.boop(); haptic('tick');
      this.cocoRig?.landReact(false);
      this.clock.snapTo(this.target);
      this.result = { kind: 'perfect', scale: 1 };
      this.actionCue.setText('LET US TRY THIS TIME!');
      this.bakeLabel.setFontSize('40px').setText('DECORATE!');
    } else if (outcome.kind === 'tiny') {
      sfx.boop(); haptic('tick');
      this.cocoRig?.landReact(false);
      this.actionCue.setText('A LITTLE EARLY!');
      this.tweens.add({ targets: this.cupcake, x: { from: 350, to: 370 }, yoyo: true, repeat: 5, duration: 70 });
    } else {
      sfx.boop(); haptic('thud');
      this.cocoRig?.landReact(false);
      this.actionCue.setText('A LITTLE LATE!');
      this.cameras.main.shake(250, 0.008);
      this.tweens.add({ targets: this.cupcake, y: this.cupcakeHomeY + 12, yoyo: true, repeat: 3, duration: 220, ease: 'Quad.out' });
    }
  }

  openDecoration() {
    this.phase = 'decorate';
    this.clock.enabled = false;
    this.clock.hideGuide();
    this.clock.setVisible(false);
    this.digital.setVisible(false);
    this.handLegend.setVisible(false);
    this.helpBtn.setVisible(false);
    this.ovenShadow.setVisible(false);
    this.ovenSprite.setVisible(false);
    this.glow.setVisible(false);
    this.ovenGlass.setVisible(false);
    this.cupcake.clearMask();

    this.bubbleText.setFontSize('44px').setText('YUM!');
    this.actionCue.setVisible(false);
    this.bakeLabel.setFontSize('48px').setText('NEXT!');

    this.tweens.add({
      targets: this.cupcake, x: 360, y: 785, scale: 1.25, angle: 0,
      duration: 450, ease: 'Back.easeOut',
    });
    this.makeToppingTray();
  }

  makeToppingTray() {
    if (this.toppingTray) this.toppingTray.destroy(true);
    this.decorItems = [];
    this.decorCount = 0;
    this.toppingTray = this.add.container(0, 0);
    const choices = [
      { id: 'candy_flower', label: 'FLOWER', width: 56, height: 56 },
      { id: 'sugar_stars', label: 'STARS', width: 64, height: 58 },
      { id: 'blueberries', label: 'BERRIES', width: 58, height: 58 },
    ];
    const positions = [170, 360, 550];
    choices.forEach((choice, i) => {
      const card = this.add.container(positions[i], 1038);
      const shadow = this.add.graphics();
      shadow.fillStyle(0x422618, 0.2).fillRoundedRect(-66, -54, 132, 116, 24);
      card.add(shadow);
      if (this.textures.exists('ui_parchment_card')) {
        card.add(this.add.image(0, -4, 'ui_parchment_card').setDisplaySize(144, 124));
      } else {
        const bg = this.add.graphics();
        bg.fillStyle(0xfff7e7).fillRoundedRect(-68, -62, 136, 116, 24);
        bg.lineStyle(3, [0xf08eab, 0xf2c24c, 0x6eb5d9][i]).strokeRoundedRect(-68, -62, 136, 116, 24);
        card.add(bg);
      }
      const art = this.add.image(0, -12, choice.id).setDisplaySize(choice.width, choice.height);
      const label = this.add.text(0, 37, choice.label, {
        fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#25233a',
      }).setOrigin(0.5);
      card.add([art, label]);
      card.setSize(136, 120).setInteractive({ useHandCursor: true });
      card.on('pointerdown', () => this.addTopping(choice));
      this.toppingTray.add(card);
    });
  }

  addTopping(choice) {
    if (this.phase !== 'decorate' || this.decorCount >= 6) return;
    const spots = [[-52, -58], [52, -58], [-28, -80], [28, -80], [-54, -30], [52, -32]];
    const [x, y] = spots[this.decorCount];
    const sprite = this.add.image(x, y, choice.id).setDisplaySize(choice.width * 0.68, choice.height * 0.68).setAlpha(0);
    const fullX = sprite.scaleX, fullY = sprite.scaleY;
    sprite.setScale(fullX * 0.2, fullY * 0.2);
    this.cupcake.add(sprite);
    this.decorItems.push(sprite);
    this.decorCount += 1;
    this.tweens.add({ targets: sprite, alpha: 1, scaleX: fullX, scaleY: fullY, angle: Phaser.Math.Between(-12, 12), duration: 250, ease: 'Back.easeOut' });
    squashAndStretch(this, this.cupcake);
    sfx.pop(); haptic('tap');
  }

  showCelebration() {
    this.phase = 'finished';
    this.clock.setVisible(false);
    this.digital.setVisible(false);
    this.handLegend.setVisible(false);
    this.helpBtn.setVisible(false);
    this.bakeBtn.setVisible(false);
    this.ovenShadow.setVisible(false);
    this.ovenSprite.setVisible(false);
    this.glow.setVisible(false);
    this.ovenGlass.setVisible(false);
    this.cupcake.setVisible(false);

    const stars = computeBakeryStars(this.mistakes);
    earnStars('bakery', stars);
    recordRoundOutcome(this.mistakes);
    this.bubbleText.setFontSize('34px').setText('All cupcakes baked!');
    this.actionCue.setVisible(false);
    this.cocoRig?.happy();
    sfx.ding(); haptic('success');
    themedConfetti(this, 'stars');
    flyStarsToCounter(this, W / 2, 520, stars, W / 2, 240);

    makePaintedBoard(this, W / 2, 530, 550, 440, 20);

    this.add.text(W / 2, 395, 'MASTER BAKER!', {
      fontFamily: FONT, fontSize: '48px', fontStyle: 'bold', color: '#25233a',
      stroke: '#fff7e0', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(22);

    for (let s = 0; s < 3; s++) {
      const filled = s < stars;
      const star = this.add.text(W / 2 + (s - 1) * 110, 520, '★', {
        fontFamily: FONT, fontSize: '96px',
        color: filled ? '#ffb703' : '#d6cad6',
        stroke: filled ? '#9c6300' : '#b2a3b4', strokeThickness: 6,
      }).setOrigin(0.5).setDepth(22);
      if (filled) {
        this.tweens.add({ targets: star, scale: { from: 0.4, to: 1.1 }, duration: 350, delay: s * 140, ease: 'Back.easeOut' });
      }
    }

    const { container: btn } = makePaintedButton(this, W / 2, 665, 360, 94, 'BACK TO MAP', '32px', 25);
    btn.setInteractive({ useHandCursor: true });
    btn.on('pointerdown', () => {
      sfx.press();
      transitionTo(this, 'TownMap', { config: this.cfg, mode: this.mode, myDay: false }, 'curtain');
    });
  }

  confetti() {
    themedConfetti(this, 'stars');
  }
}
