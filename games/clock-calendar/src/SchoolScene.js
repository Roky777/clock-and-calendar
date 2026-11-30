import {getActivityBank} from './levelCatalog.js';
// School: classroom with Week Train (Grade 1), Month Wheel & Calendar (Grade 2), and Class Timetable (Grade 3).
import {
  WEEKDAYS, MON_TO_SUN, DAY_COLORS, MONTHS, buildMonthGrid,
  GRADE3_TIMETABLE, getSchoolQuestions, computeSchoolStars, shuffleList,
} from './calendarLogic.js';
import { getMyDayPlan, computeMyDayStars } from './myDayLogic.js';
import { shouldRevealAnswer, adaptChoices } from './adaptiveState.js';
import { resolveQuestionsPerRound, fitQuestionCount } from './progressState.js';
import {
  getProgress, earnStars, earnSticker, makeMapButton, makeSoundToggleButton, getDifficultyOffset, recordRoundOutcome,
} from './gameStore.js';
import { sfx, unlockAudio } from './audio.js';
import {
  FONT, preloadUiAssets, addAtmosphere, makePaintedPlaque, makePaintedButton,
  makePaintedBoard, makeSpeechBubble, makeThemedTokenRow, popSparkles,
  entrancePushAndPop, squashAndStretch, themedConfetti, flyStarsToCounter, transitionTo,
} from './uiArt.js';
import { makeCharacter } from './characterRig.js';

import {illustratedPanel,fitIllustration} from './illustratedArt.js';
const W = 720;

function haptic(effect) { try { window.lib?.haptics?.play(effect); } catch (_) {} }

export class SchoolScene extends Phaser.Scene {
  constructor() { super('School'); }

  preload() {
    preloadUiAssets(this);
    for (const id of ['school_bg', 'ticky', 'point_hand']) {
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
      ? [{ type: 'myDaySchedule', ...this.myDayPlan.step3Schedule }]
      : fitQuestionCount(getSchoolQuestions(grade), qCount);
    this.questionIndex = 0;
    this.mistakes = 0;
    this.busy = false;
    this.roundLayer = null;
    this.demoTween = null;

    if (this.textures.exists('school_bg')) this.add.image(W / 2, 640, 'school_bg').setDisplaySize(W, 1280);
    else this.add.rectangle(W / 2, 640, W, 1280, 0xf7f1dc);

    addAtmosphere(this, { rays: true, motes: 8, leaves: true });

    // Painted chalkboard header plaque
    const { container: hdr } = makePaintedPlaque(
      this, W / 2, 45, 440, 56,
      this.myDayPlan ? this.myDayPlan.day.title.toUpperCase() : 'SCHOOL',
      this.myDayPlan ? '26px' : '32px', 12, 'chalkboard'
    );

    this.tickyRig = makeCharacter(this, 'ticky', 92, 180, 114, 124, { depth: 10 });

    this.bubble = makeSpeechBubble(this, 418, 178, 430, 108, 10);
    this.promptText = this.add.text(-4, -5, '', {
      fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#25233a', align: 'center',
      wordWrap: { width: 396 },
    }).setOrigin(0.5);
    this.bubble.add(this.promptText);

    const pipCount = this.myDayPlan ? 3 : this.questions.length;
    this.tokenRow = makeThemedTokenRow(this, pipCount, W / 2, 98, 'seed', 12);

    makeMapButton(this, this.config, this.mode, 70, 1195);
    makeSoundToggleButton(this, this.mode, 650, 1195);
    this.bindDrag();
    this.loadQuestion();
    entrancePushAndPop(this, [hdr, this.tickyRig.container, this.bubble]);
    this.input.on('pointerdown', unlockAudio);
  }

  updatePips() {
    const activeIdx = this.myDayPlan ? (this.questionIndex >= 1 ? 3 : 2) : this.questionIndex;
    this.tokenRow?.update(activeIdx);
  }

  clearRoundLayer() {
    this.stopDemo();
    if (this.roundLayer) {
      this.roundLayer.destroy(true);
      this.roundLayer = null;
    }
    this.dragSlots = [];
    this.dragCards = [];
  }

  loadQuestion() {
    this.clearRoundLayer();
    this.busy = false;
    this.questionMistakes = 0;
    this.updatePips();

    if (this.questionIndex >= this.questions.length) {
      this.showCelebration();
      return;
    }

    this.roundLayer = this.add.container(0, 0).setDepth(15);
    const q = this.questions[this.questionIndex];
    const hideBubbleTypes = new Set(['weekTrain', 'monthWheel', 'timetableMissing', 'timetableOrder', 'myDaySchedule']);
    this.bubble.setVisible(!hideBubbleTypes.has(q.type));
    this.promptText.setText(q.prompt || '');

    if (q.type === 'weekTrain') this.buildWeekTrain(q);
    else if (q.type === 'choice') this.buildChoiceQuestion(q);
    else if (q.type === 'monthWheel') this.buildMonthWheel(q);
    else if (q.type === 'calendarPick') this.buildCalendarPick(q);
    else if (q.type === 'timetableMissing') this.buildTimetableMissing(q);
    else if (q.type === 'timetableChoice') this.buildTimetableChoice(q);
    else if (q.type === 'timetableOrder') this.buildTimetableOrder(q);
    else if (q.type === 'myDaySchedule') this.buildMyDaySchedule(q);
  }

  buildMyDaySchedule(q) {
    const colXs = [130, 360, 590];
    const colors = [0xffb36b, 0x6ec6ff, 0xa799ff];
    this.dragSlots = q.columns.map((colName, idx) => {
      const cx = colXs[idx];
      const slot = this.add.container(cx, 515);
      const g = this.add.graphics();
      const draw = (filled) => {
        slot.visualHint?.setVisible(!filled);
        g.clear();
        g.fillStyle(filled ? 0xd8f8e1 : 0xfff8e7, 0.96).fillRoundedRect(-100, -145, 200, 290, 26);
        g.lineStyle(5, filled ? 0x39b56a : colors[idx]).strokeRoundedRect(-100, -145, 200, 290, 26);
        g.fillStyle(colors[idx], 0.9).fillRoundedRect(-100, -145, 200, 58, { tl: 26, tr: 26, bl: 0, br: 0 });
      };
      draw(false);
      slot.add([g, this.add.text(0, -116, colName, {
        fontFamily: FONT, fontSize: colName.length > 10 ? '21px' : '24px', fontStyle: 'bold', color: '#ffffff',
      }).setOrigin(0.5)]);
      slot.draw = draw;
      slot.expectedKey = colName;
      if(['Morning','Afternoon','Night'].includes(colName)){slot.visualHint=this.add.image(0,-25,colName==='Night'?'night_moon':'day_sun').setDisplaySize(84,84).setAlpha(.55);slot.add(slot.visualHint);}
      slot.filled = false;
      this.roundLayer.add(slot);
      return slot;
    });

    const shuffled = shuffleList(q.items);
    this.dragCards = shuffled.map((item, idx) => {
      const picture={wake:'routine_wake',school:'routine_school',sleep:'routine_sleep',breakfast:'routine_breakfast',bath:'routine_bath',dinner:'routine_dinner'}[item.id];
      const card = this.makePillCard(item.target, item.label, colors[idx % 3], colXs[idx], 870, 204, picture?176:108);
      if(picture){const label=card.list.find(o=>o.type==='Text');label?.setY(54);card.add(this.add.image(0,-25,picture).setDisplaySize(108,108));}
      this.roundLayer.add(card);
      return card;
    });

    if (this.mode !== 'edit') {
      const firstCard = this.dragCards[0];
      const targetSlot = this.dragSlots.find((s) => s.expectedKey === firstCard.key);
      this.playDemo(firstCard, targetSlot);
    }
  }

  // ---------- GRADE 1: WEEK TRAIN ----------
  buildWeekTrain(q) {
    const DAY_ICONS = {
      Monday: '🎒', Tuesday: '📖', Wednesday: '🎨', Thursday: '🎵',
      Friday: '⭐', Saturday: '⚽', Sunday: '☀️',
    };

    const desk=illustratedPanel(this,'ui_clean_card',360,878,680,324);if(desk)this.roundLayer.add(desk);
    this.roundLayer.add(this.add.text(360,238,'Put the days on the Week Train!',{fontFamily:FONT,fontSize:'27px',fontStyle:'bold',color:'#173f72',stroke:'#fff',strokeThickness:4}).setOrigin(.5));

    // Train container so engine + 7 coupled carriages + placed blocks chug together!
    this.trainContainer = this.add.container(0, 0);
    this.roundLayer.add(this.trainContainer);

    // Wooden railway sleepers & rails
    const rails = this.add.graphics();
    for (const ry of [404, 584]) {
      rails.fillStyle(0x7c5334).fillRect(30, ry + 4, 660, 8);
      for (let sx = 46; sx < 680; sx += 34) {
        rails.fillStyle(0x9a6b46).fillRect(sx, ry - 2, 14, 16);
      }
      rails.lineStyle(4, 0x9aa6b2).lineBetween(30, ry, 690, ry);
    }
    this.roundLayer.add(rails);

    // Smiling painted wooden steam engine leading on the left!
    const enginePos = { x: 105, y: 342 };
    if (this.textures.exists('ui_train_engine')) {
      this.trainEngine = this.add.image(enginePos.x, enginePos.y, 'ui_train_engine').setDisplaySize(166, 138);
      this.trainContainer.add(this.trainEngine);
    }

    // 7 open coupled carriages (3 behind engine on row 1, 4 coupled on row 2)
    const carPos = [
      { x: 268, y: 350 }, { x: 422, y: 350 }, { x: 576, y: 350 },
      { x: 120, y: 530 }, { x: 280, y: 530 }, { x: 440, y: 530 }, { x: 600, y: 530 },
    ];

    // Brass coupling links between engine and carriages
    const links = this.add.graphics();
    links.lineStyle(5, 0xc89232);
    links.lineBetween(176, 368, 204, 368);
    links.lineBetween(332, 368, 358, 368);
    links.lineBetween(486, 368, 512, 368);
    links.lineBetween(184, 548, 216, 548);
    links.lineBetween(344, 548, 376, 548);
    links.lineBetween(504, 548, 536, 548);
    this.trainContainer.add(links);

    this.dragSlots = q.items.map((day, idx) => {
      const pos = carPos[idx];
      const slot = this.add.container(pos.x, pos.y);
      const dayColor = DAY_COLORS[day];
      const glow = this.add.graphics();
      const draw = (filled) => {
        slot.number?.setVisible(!filled);
        glow.clear();
        if (filled) {
          glow.lineStyle(6, 0x2fa35a, 0.95).strokeRoundedRect(-68, -48, 136, 94, 20);
        } else {
          glow.fillStyle(dayColor, 0.24).fillRoundedRect(-68, -48, 136, 94, 20);
          glow.lineStyle(5, dayColor, 0.92).strokeRoundedRect(-68, -48, 136, 94, 20);
        }
      };
      draw(false);
      glow.setVisible(false);
      slot.add(glow);

      if (this.textures.exists('ui_train_car')) {
        const carImg=fitIllustration(this.add.image(0,6,'ui_train_car'),150,108);
        // Preserve the illustrated wagon's turquoise, cream and red palette.
        slot.add(carImg);slot.number=this.add.text(0,-10,String(idx+1),{fontFamily:FONT,fontSize:'24px',fontStyle:'bold',color:'#b8cfd4'}).setOrigin(.5);slot.add(slot.number);
      } else {
        const g = this.add.graphics();
        g.fillStyle(dayColor, 0.92).fillRoundedRect(-64, -44, 128, 86, 18);
        g.fillStyle(0x4a3b52).fillCircle(-38, 48, 12).fillCircle(38, 48, 12);
        slot.add(g);
      }
      this.tweens.add({ targets: glow, alpha: 0.35, yoyo: true, repeat: -1, duration: 820, delay: idx * 95 });
      slot.draw = draw;
      slot.expectedKey = day;
      slot.filled = false;
      this.trainContainer.add(slot);
      return slot;
    });

    // 7 chunky painted wooden day blocks stacked on the teacher's desk
    const trayPos = [
      { x: 120, y: 805 }, { x: 280, y: 805 }, { x: 440, y: 805 }, { x: 600, y: 805 },
      { x: 185, y: 945 }, { x: 360, y: 945 }, { x: 535, y: 945 },
    ];
    this.dragCards = q.shuffled.map((day, idx) => {
      const pos = trayPos[idx];
      const card = this.makeWoodenBlock(day, day.slice(0, 3).toUpperCase(), DAY_ICONS[day], DAY_COLORS[day], pos.x, pos.y, 136, 96);
      this.roundLayer.add(card);
      return card;
    });

    if (this.mode !== 'edit') {
      const monCard = this.dragCards.find((c) => c.key === 'Monday');
      this.playDemo(monCard, this.dragSlots[0]);
    }
  }

  makeWoodenBlock(key, shortLabel, icon, color, x, y, w, h) {
    const card = this.add.container(x, y);
    const shadow = this.add.graphics();
    const drawShadow = (lifted) => {
      shadow.clear();
      if (lifted) shadow.fillStyle(0x3a2010, 0.32).fillRoundedRect(-w / 2 + 8, -h / 2 + 16, w - 4, h, 20);
      else shadow.fillStyle(0x422618, 0.24).fillRoundedRect(-w / 2 + 3, -h / 2 + 8, w - 6, h, 20);
    };
    drawShadow(false);
    const g = this.add.graphics();
    const drawBg = (state = 'normal') => {
      g.clear();
      // Chunky 2.5D wooden block bevel
      g.fillStyle(0x25233a).fillRoundedRect(-w / 2, -h / 2 + 6, w, h, 20);
      const faceColor = state === 'correct' ? 0xd8f8e1 : state === 'wrong' ? 0xffe0b2 : 0xfff3d8;
      const rimColor = state === 'correct' ? 0x2fa35a : state === 'wrong' ? 0xf2a63d : color;
      g.fillStyle(faceColor).fillRoundedRect(-w / 2, -h / 2, w, h - 4, 20);
      g.fillStyle(0xffffff, 0.55).fillRoundedRect(-w / 2 + 8, -h / 2 + 4, w - 16, 14, 7);
      g.lineStyle(5, rimColor).strokeRoundedRect(-w / 2, -h / 2, w, h - 4, 20);
    };
    drawBg('normal');
    const iconTxt = this.add.text(-32, -3, icon, { fontFamily: FONT, fontSize: '30px' }).setOrigin(0.5);
    const lbl = this.add.text(18, -2, shortLabel, {
      fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#25233a',
    }).setOrigin(0.5);
    if(['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].includes(key)){iconTxt.setVisible(false);lbl.setText(key).setFontSize('21px').setX(0);}
    card.add([shadow, g, iconTxt, lbl]);
    card.drawBg = drawBg;
    card.setLifted = (lifted) => {
      drawShadow(lifted);
      this.tweens.add({ targets: card, scale: lifted ? 1.1 : 1, angle: lifted ? -4 : 0, duration: 110, ease: 'Back.easeOut' });
    };
    card.key = key;
    card.homeX = x;
    card.homeY = y;
    card.locked = false;
    card.setSize(w, h);
    if (this.mode !== 'edit') {
      card.setInteractive({ useHandCursor: true, draggable: true });
      this.input.setDraggable(card);
    }
    return card;
  }

  // ---------- GRADE 2: MONTH WHEEL ----------
  buildMonthWheel(q) {
    const cx = W / 2, cy = 505, r = 165;
    const ring = this.add.graphics();
    ring.lineStyle(18, 0xffe4a3).strokeCircle(cx, cy, r);
    ring.lineStyle(4, 0xe2a84b).strokeCircle(cx, cy, r);
    this.roundLayer.add(ring);

    const slotPos = [
      { x: cx, y: cy - r },
      { x: cx + r, y: cy },
      { x: cx, y: cy + r },
      { x: cx - r, y: cy },
    ];
    this.dragSlots = q.items.map((month, idx) => {
      const pos = slotPos[idx];
      const slot = this.add.container(pos.x, pos.y);
      const g = this.add.graphics();
      const glow = this.add.graphics();
      const draw = (filled) => {
        glow.clear();
        g.clear();
        g.fillStyle(filled ? 0xd8f8e1 : 0xfff8e7).fillRoundedRect(-86, -42, 172, 84, 24);
        g.lineStyle(5, filled ? 0x2fa35a : 0x5cb3ff).strokeRoundedRect(-86, -42, 172, 84, 24);
        if (!filled) glow.lineStyle(6, 0xffbe3d, 0.55).strokeRoundedRect(-90, -46, 180, 92, 26);
      };
      draw(false);
      slot.add([glow, g]);
      this.tweens.add({ targets: glow, alpha: 0.35, yoyo: true, repeat: -1, duration: 800, delay: idx * 100 });
      slot.draw = draw;
      slot.expectedKey = month;
      slot.filled = false;
      this.roundLayer.add(slot);
      return slot;
    });

    const trayPos = [
      { x: 185, y: 840 }, { x: 535, y: 840 },
      { x: 185, y: 970 }, { x: 535, y: 970 },
    ];
    this.dragCards = q.shuffled.map((month, idx) => {
      const pos = trayPos[idx];
      const card = this.makePillCard(month, month, 0x5cb3ff, pos.x, pos.y, 200, 88);
      this.roundLayer.add(card);
      return card;
    });

    if (this.mode !== 'edit') {
      const janCard = this.dragCards.find((c) => c.key === 'January');
      this.playDemo(janCard, this.dragSlots[0]);
    }
  }

  // ---------- GRADE 2: CALENDAR PICK ----------
  buildCalendarPick(q) {
    const board = this.add.container(W / 2, 695);
    const g = this.add.graphics();
    g.fillStyle(0x4a3652, 0.18).fillRoundedRect(-318, -322, 636, 660, 34);
    g.fillStyle(0xfff9ea).fillRoundedRect(-322, -330, 644, 660, 34);
    g.fillStyle(0xe86464).fillRoundedRect(-322, -330, 644, 86, { tl: 34, tr: 34, bl: 0, br: 0 });
    g.lineStyle(5, 0xd8a85e).strokeRoundedRect(-322, -330, 644, 660, 34);
    board.add(g);

    board.add(this.add.text(0, -287, `${MONTHS[q.month].name.toUpperCase()} ${q.year}`, {
      fontFamily: FONT, fontSize: '36px', fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5));

    const startX = -258, stepX = 86;
    WEEKDAYS.forEach((day, idx) => {
      board.add(this.add.text(startX + idx * stepX, -214, day, {
        fontFamily: FONT, fontSize: '23px', fontStyle: 'bold',
        color: idx === 0 || idx === 6 ? '#c95b5b' : '#5b4861',
      }).setOrigin(0.5));
    });

    const cells = buildMonthGrid(q.year, q.month);
    const startY = -144, stepY = 86;
    cells.forEach((dayNum, cellIdx) => {
      if (!dayNum) return;
      const col = cellIdx % 7;
      const row = Math.floor(cellIdx / 7);
      const tile = this.add.container(startX + col * stepX, startY + row * stepY);
      const tg = this.add.graphics();
      const isWeekend = col === 0 || col === 6;
      const drawTile = (fill, rim) => {
        tg.clear();
        tg.fillStyle(fill).fillRoundedRect(-36, -36, 72, 72, 16);
        tg.lineStyle(3, rim).strokeRoundedRect(-36, -36, 72, 72, 16);
      };
      drawTile(isWeekend ? 0xffe8e4 : 0xfff3d6, isWeekend ? 0xeaa29a : 0xe4b973);
      const txt = this.add.text(0, 0, String(dayNum), {
        fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#534157',
      }).setOrigin(0.5);
      tile.add([tg, txt]);
      tile.setSize(86, 86);
      if (this.mode !== 'edit') {
        tile.setInteractive({ useHandCursor: true });
        tile.on('pointerdown', () => {
          if (this.busy) return;
          if (dayNum === q.answerDay) {
            this.busy = true;
            drawTile(0x83df9e, 0x2f9e5b);
            this.popSticker(board.x + tile.x, board.y + tile.y);
            this.succeedQuestion();
          } else {
            this.mistakes += 1;
            this.questionMistakes += 1;
            drawTile(0xffcfd2, 0xe0533d);
            sfx.boop(); haptic('tick');
            if (shouldRevealAnswer(this.questionMistakes)) {
              this.busy = true;
              const rightTile = board.list.find((t) => t.dayNum === q.answerDay);
              this.time.delayedCall(350, () => {
                if (rightTile?.drawTile) {
                  rightTile.drawTile(0x83df9e, 0x2f9e5b);
                  this.tweens.add({ targets: rightTile, scale: 1.15, yoyo: true, duration: 220 });
                  this.popSticker(board.x + rightTile.x, board.y + rightTile.y);
                }
                this.succeedQuestion();
              });
              return;
            }
            this.tweens.add({
              targets: tile, angle: { from: -8, to: 8 }, yoyo: true, repeat: 2, duration: 70,
              onComplete: () => { tile.setAngle(0); drawTile(isWeekend ? 0xffe8e4 : 0xfff3d6, isWeekend ? 0xeaa29a : 0xe4b973); },
            });
          }
        });
      }
      tile.dayNum = dayNum;
      tile.drawTile = drawTile;
      board.add(tile);
    });
    this.roundLayer.add(board);
  }

  // ---------- GRADE 1 & 2: 3-CHOICE QUESTION ----------
  buildChoiceQuestion(q) {
    if (q.showCalendarPreview) {
      const strip = this.add.container(W / 2, 340);
      const sg = this.add.graphics();
      sg.fillStyle(0xfff8e7).fillRoundedRect(-240, -52, 480, 104, 24);
      sg.lineStyle(4, 0xd8a85e).strokeRoundedRect(-240, -52, 480, 104, 24);
      strip.add(sg);
      ['Fri 1', 'Sat 2', 'Sun 3', 'Mon 4'].forEach((lbl, i) => {
        strip.add(this.add.text(-165 + i * 110, 0, lbl, {
          fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#534157',
        }).setOrigin(0.5));
      });
      this.roundLayer.add(strip);
    }

    const diff = getDifficultyOffset();
    const choices = adaptChoices(q.choices, q.answer, diff);
    const startY = q.showCalendarPreview ? 520 : 440;
    const choiceBtns = [];
    choices.forEach((choice, idx) => {
      const color = DAY_COLORS[choice] || [0xffb36b, 0x6ec6ff, 0x7be09b][idx % 3];
      const y = startY + idx * (choices.length === 2 ? 210 : 175);
      const btn = this.add.container(W / 2, y);
      const g = this.add.graphics();
      const draw = (state = 'normal') => {
        g.clear();
        g.fillStyle(0x4d3454, 0.16).fillRoundedRect(-218, -56, 436, 120, 34);
        const fill = state === 'correct' ? 0xd8f8e1 : state === 'wrong' ? 0xffd7db : 0xfff8e7;
        const rim = state === 'correct' ? 0x39b56a : state === 'wrong' ? 0xe0533d : color;
        g.fillStyle(fill).fillRoundedRect(-220, -62, 440, 120, 34);
        g.lineStyle(diff === -1 ? 8 : 6, rim).strokeRoundedRect(-220, -62, 440, 120, 34);
      };
      draw('normal');
      const txt = this.add.text(0, -2, choice, {
        fontFamily: FONT, fontSize: '40px', fontStyle: 'bold', color: '#25233a',
      }).setOrigin(0.5);
      btn.add([g, txt]);
      btn.choiceVal = choice;
      btn.draw = draw;
      btn.setSize(440, 120);
      if (diff === -1) btn.setScale(1.06);
      choiceBtns.push(btn);
      if (this.mode !== 'edit') {
        btn.setInteractive({ useHandCursor: true });
        btn.on('pointerdown', () => {
          if (this.busy) return;
          if (choice === q.answer) {
            this.busy = true;
            draw('correct');
            this.popSticker(btn.x + 170, btn.y);
            this.succeedQuestion();
          } else {
            this.mistakes += 1;
            this.questionMistakes += 1;
            draw('wrong');
            sfx.boop(); haptic('tick');
            if (shouldRevealAnswer(this.questionMistakes)) {
              this.busy = true;
              const rightBtn = choiceBtns.find((b) => b.choiceVal === q.answer);
              this.time.delayedCall(350, () => {
                if (rightBtn) {
                  rightBtn.draw('correct');
                  this.tweens.add({ targets: rightBtn, scale: 1.12, yoyo: true, duration: 220 });
                  this.popSticker(rightBtn.x + 170, rightBtn.y);
                }
                this.succeedQuestion();
              });
              return;
            }
            this.tweens.add({
              targets: btn, angle: { from: -4, to: 4 }, yoyo: true, repeat: 3, duration: 65,
              onComplete: () => { btn.setAngle(0); draw('normal'); },
            });
          }
        });
      }
      this.roundLayer.add(btn);
    });
  }

  // ---------- GRADE 3: TIMETABLE ----------
  drawTimetableBoard(missingId = null, highlightId = null) {
    const board = this.add.container(W / 2, 540);
    const bg = this.add.graphics();
    bg.fillStyle(0x4a3652, 0.18).fillRoundedRect(-318, -252, 636, 514, 34);
    bg.fillStyle(0xfff9ea).fillRoundedRect(-322, -260, 644, 514, 34);
    bg.lineStyle(5, 0x56a77b).strokeRoundedRect(-322, -260, 644, 514, 34);
    board.add(bg);
    board.add(this.add.text(0, -220, 'CLASS TIMETABLE', {
      fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#4f5d56',
    }).setOrigin(0.5));

    let missingSlot = null;
    GRADE3_TIMETABLE.forEach((row, idx) => {
      const ry = -142 + idx * 88;
      const rg = this.add.graphics();
      const isMissing = row.id === missingId;
      const isHighlight = row.id === highlightId;
      const drawRow = (filled = false) => {
        rg.clear();
        const fill = isMissing && !filled ? 0xfff0c2 : isHighlight ? 0xd8f8e1 : 0xfff4dd;
        const rim = isMissing && !filled ? 0xffbe3d : isHighlight ? 0x39b56a : row.color;
        rg.fillStyle(fill).fillRoundedRect(-288, ry - 36, 576, 72, 20);
        rg.lineStyle(isHighlight || isMissing ? 5 : 3, rim).strokeRoundedRect(-288, ry - 36, 576, 72, 20);
      };
      drawRow(false);
      board.add(rg);
      board.add(this.add.text(-165, ry, row.time, {
        fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#5b4861',
      }).setOrigin(0.5));
      board.add(this.add.text(120, ry, isMissing ? '???' : row.name, {
        fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: isMissing ? '#d98a1c' : '#43344a',
      }).setOrigin(0.5));

      if (isMissing) {
        missingSlot = this.add.container(W / 2 + 120, board.y + ry);
        missingSlot.expectedKey = row.id;
        missingSlot.filled = false;
        missingSlot.draw = () => drawRow(true);
        this.roundLayer.add(missingSlot);
      }
    });
    this.roundLayer.add(board);
    return missingSlot;
  }

  buildTimetableMissing(q) {
    const slot = this.drawTimetableBoard(q.missingId, null);
    this.dragSlots = [slot];
    const xs = [135, 360, 585];
    this.dragCards = q.choices.map((id, idx) => {
      const def = GRADE3_TIMETABLE.find((r) => r.id === id);
      const card = this.makePillCard(id, def.name, def.color, xs[idx], 935, 194, 100);
      this.roundLayer.add(card);
      return card;
    });
    if (this.mode !== 'edit') {
      const rightCard = this.dragCards.find((c) => c.key === q.missingId);
      this.playDemo(rightCard, slot);
    }
  }

  buildTimetableChoice(q) {
    this.drawTimetableBoard(null, q.highlightId);
    const diff = getDifficultyOffset();
    const choices = adaptChoices(q.choices, q.answer, diff);
    const xs = choices.length === 2 ? [230, 490] : [145, 360, 575];
    const btns = [];
    choices.forEach((choice, idx) => {
      const btn = this.add.container(xs[idx], 935);
      const g = this.add.graphics();
      const draw = (state = 'normal') => {
        g.clear();
        g.fillStyle(0x4d3454, 0.16).fillRoundedRect(-94, -50, 188, 108, 28);
        const fill = state === 'correct' ? 0xd8f8e1 : state === 'wrong' ? 0xffd7db : 0xfff8e7;
        const rim = state === 'correct' ? 0x39b56a : state === 'wrong' ? 0xe0533d : 0x5cb3ff;
        g.fillStyle(fill).fillRoundedRect(-96, -56, 192, 108, 28);
        g.lineStyle(diff === -1 ? 7 : 5, rim).strokeRoundedRect(-96, -56, 192, 108, 28);
      };
      draw('normal');
      btn.add([g, this.add.text(0, -2, choice, {
        fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#25233a',
      }).setOrigin(0.5)]);
      btn.choiceVal = choice;
      btn.draw = draw;
      btn.setSize(192, 108);
      if (diff === -1) btn.setScale(1.07);
      btns.push(btn);
      if (this.mode !== 'edit') {
        btn.setInteractive({ useHandCursor: true });
        btn.on('pointerdown', () => {
          if (this.busy) return;
          if (choice === q.answer) {
            this.busy = true;
            draw('correct');
            this.popSticker(btn.x, btn.y - 60);
            this.succeedQuestion();
          } else {
            this.mistakes += 1;
            this.questionMistakes += 1;
            draw('wrong');
            sfx.boop(); haptic('tick');
            if (shouldRevealAnswer(this.questionMistakes)) {
              this.busy = true;
              const rightBtn = btns.find((b) => b.choiceVal === q.answer);
              this.time.delayedCall(350, () => {
                if (rightBtn) {
                  rightBtn.draw('correct');
                  this.tweens.add({ targets: rightBtn, scale: 1.12, yoyo: true, duration: 220 });
                  this.popSticker(rightBtn.x, rightBtn.y - 60);
                }
                this.succeedQuestion();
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
      this.roundLayer.add(btn);
    });
  }

  buildTimetableOrder(q) {
    const slotYs = [335, 445, 555, 665];
    this.dragSlots = q.items.map((id, idx) => {
      const def = GRADE3_TIMETABLE.find((r) => r.id === id);
      const slot = this.add.container(W / 2, slotYs[idx]);
      const g = this.add.graphics();
      const draw = (filled) => {
        g.clear();
        g.fillStyle(filled ? 0xd8f8e1 : 0xfff8e7).fillRoundedRect(-250, -44, 500, 88, 24);
        g.lineStyle(5, filled ? 0x2fa35a : def.color).strokeRoundedRect(-250, -44, 500, 88, 24);
      };
      draw(false);
      slot.add(g);
      slot.draw = draw;
      slot.expectedKey = id;
      slot.filled = false;
      this.roundLayer.add(slot);
      return slot;
    });

    const trayPos = [
      { x: 185, y: 830 }, { x: 535, y: 830 },
      { x: 185, y: 955 }, { x: 535, y: 955 },
    ];
    this.dragCards = q.shuffled.map((id, idx) => {
      const def = GRADE3_TIMETABLE.find((r) => r.id === id);
      const pos = trayPos[idx];
      const card = this.makePillCard(id, `${def.name}  ${def.start}`, def.color, pos.x, pos.y, 265, 88);
      this.roundLayer.add(card);
      return card;
    });
  }

  // ---------- SHARED DRAG & FEEDBACK ----------
  makePillCard(key, text, color, x, y, w, h) {
    const card = this.add.container(x, y);
    const shadow = this.add.graphics();
    shadow.fillStyle(0x422618, 0.2).fillRoundedRect(-w / 2 + 3, -h / 2 + 7, w - 6, h - 4, 22);
    card.add(shadow);
    if (this.textures.exists('ui_parchment_card')) {
      card.add(this.add.image(0, 0, 'ui_parchment_card').setDisplaySize(w + 10, h + 10));
    }
    const g = this.add.graphics();
    const drawBg = (state = 'normal') => {
      g.clear();
      if (!this.textures.exists('ui_parchment_card')) {
        g.fillStyle(0xfff8e7).fillRoundedRect(-w / 2, -h / 2, w, h, 22);
      }
      if (state === 'correct') {
        g.fillStyle(0x8be8a8, 0.3).fillRoundedRect(-w / 2, -h / 2, w, h, 20);
        g.lineStyle(6, 0x2fa35a).strokeRoundedRect(-w / 2, -h / 2, w, h, 20);
      } else if (state === 'wrong') {
        g.fillStyle(0xff9aa4, 0.3).fillRoundedRect(-w / 2, -h / 2, w, h, 20);
        g.lineStyle(6, 0xd94e34).strokeRoundedRect(-w / 2, -h / 2, w, h, 20);
      } else {
        g.lineStyle(4, color, 0.85).strokeRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 20);
      }
    };
    drawBg('normal');
    card.add([g, this.add.text(0, 0, text, {
      fontFamily: FONT, fontSize: text.length > 10 ? '24px' : '28px', fontStyle: 'bold', color: '#25233a',
    }).setOrigin(0.5)]);
    card.drawBg = drawBg;
    card.setLifted = (lifted) => {
      shadow.clear();
      if (lifted) shadow.fillStyle(0x3a2010, 0.3).fillRoundedRect(-w / 2 + 8, -h / 2 + 16, w - 4, h - 2, 22);
      else shadow.fillStyle(0x422618, 0.2).fillRoundedRect(-w / 2 + 3, -h / 2 + 7, w - 6, h - 4, 22);
      this.tweens.add({ targets: card, scale: lifted ? 1.1 : 1, angle: lifted ? -4 : 0, duration: 110, ease: 'Back.easeOut' });
    };
    card.key = key;
    card.homeX = x;
    card.homeY = y;
    card.locked = false;
    card.setSize(w, h);
    if (this.mode !== 'edit') {
      card.setInteractive({ useHandCursor: true, draggable: true });
      this.input.setDraggable(card);
    }
    return card;
  }

  playDemo(card, target) {
    if (!card || !target || !this.textures.exists('point_hand')) return;
    this.stopDemo();
    this.ghostHand = this.add.image(card.homeX + 30, card.homeY + 30, 'point_hand')
      .setDisplaySize(60, 56).setDepth(50).setAlpha(0);
    this.roundLayer.add(this.ghostHand);
    const motion = { p: 0 };
    this.demoTween = this.tweens.add({
      targets: motion, p: 1, delay: 450, duration: 900, yoyo: true, repeat: 1, ease: 'Sine.easeInOut',
      onStart: () => { if (this.ghostHand) this.ghostHand.setAlpha(0.92); },
      onUpdate: () => {
        if (!this.ghostHand) return;
        this.ghostHand.setPosition(
          Phaser.Math.Linear(card.homeX + 30, target.x + 24, motion.p),
          Phaser.Math.Linear(card.homeY + 30, target.y + 24, motion.p)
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

  bindDrag() {
    this.onDragStart = (_, obj) => {
      if (this.busy || obj.locked || !this.dragCards.includes(obj)) return;
      this.stopDemo();
      obj.setDepth(40);
      obj.setLifted?.(true);
      sfx.press();
    };
    this.onDrag = (_, obj, dragX, dragY) => {
      if (this.busy || obj.locked || !this.dragCards.includes(obj)) return;
      obj.setPosition(dragX, dragY);
      this.tickyRig?.lookAt(dragX, dragY);
    };
    this.onDragEnd = (_, obj) => {
      if (this.busy || obj.locked || !this.dragCards.includes(obj)) return;
      obj.setDepth(20);
      obj.setLifted?.(false);
      this.tickyRig?.resetPose();
      let near = null, best = 135;
      for (const s of this.dragSlots) {
        if (s.filled) continue;
        const d = Math.hypot(obj.x - s.x, obj.y - s.y);
        if (d < best) { best = d; near = s; }
      }
      if (!near) {
        this.tweens.add({ targets: obj, x: obj.homeX, y: obj.homeY, duration: 220, ease: 'Back.easeOut' });
        return;
      }
      if (near.expectedKey === obj.key) {
        near.filled = true;
        near.draw(true);
        obj.locked = true;
        obj.drawBg('correct');
        if (this.trainContainer && this.dragSlots[0]?.parentContainer === this.trainContainer) {
          this.trainContainer.add(obj);obj.list[0]?.setVisible(false);obj.list[1]?.setVisible(false);
        }
        this.tickyRig?.landReact(true);
        sfx.pop(); haptic('tap');
        this.popSticker(near.x, near.y - 36);
        this.tweens.add({
          targets: obj, x: near.x, y: near.y - (this.questions[this.questionIndex]?.type==='weekTrain'?14:6), scale: 0.88, duration: 170, ease: 'Back.easeOut',
          onComplete: () => {
            squashAndStretch(this, obj);
            if (this.dragSlots.every((s) => s.filled)) {
              this.busy = true;
              if (this.trainContainer && this.questions[this.questionIndex]?.type === 'weekTrain') {
                this.chugTrainAndAdvance();
              } else {
                this.succeedQuestion();
              }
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
              for (const slot of this.dragSlots) {
                if (slot.filled) continue;
                const matchCard = this.dragCards.find((c) => !c.locked && c.key === slot.expectedKey);
                if (matchCard) {
                  slot.filled = true;
                  slot.draw(true);
                  matchCard.locked = true;
                  matchCard.drawBg('correct');
                  this.popSticker(slot.x, slot.y - 36);
                  this.tweens.add({ targets: matchCard, x: slot.x, y: slot.y, duration: 420, ease: 'Sine.easeInOut' });
                }
              }
              this.time.delayedCall(600, () => this.succeedQuestion());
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

  popSticker(x, y) {
    popSparkles(this, x, y, 8);
    const sticker = this.add.text(x, y, '★', {
      fontFamily: FONT, fontSize: '46px', color: '#ffb703', stroke: '#9c6300', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(45).setScale(0.2);
    this.tweens.add({
      targets: sticker, scale: 1.25, y: y - 24, alpha: 0, duration: 700, ease: 'Back.easeOut',
      onComplete: () => sticker.destroy(),
    });
  }

  chugTrainAndAdvance() {
    sfx.whistle(); haptic('success');
    this.tickyRig?.landReact(true);
    this.confetti();
    // Puff white steam clouds from the engine chimney
    for (let i = 0; i < 6; i++) {
      const puff = this.add.circle(68 - i * 24, 278, 16 + i * 3, 0xffffff, 0.85).setDepth(35);
      this.tweens.add({
        targets: puff, y: 170 - i * 18, x: puff.x + 60, scale: 1.8, alpha: 0,
        delay: i * 140, duration: 700, ease: 'Sine.easeOut',
        onComplete: () => puff.destroy(),
      });
    }
    this.tweens.add({
      targets: this.trainContainer, x: -760, duration: 1250, delay: 220, ease: 'Sine.easeIn',
      onComplete: () => {
        this.questionIndex += 1;
        this.loadQuestion();
      },
    });
  }

  succeedQuestion() {
    sfx.ding(); haptic('success');
    this.tickyRig?.landReact(true);
    this.confetti();
    this.time.delayedCall(900, () => {
      this.questionIndex += 1;
      this.loadQuestion();
    });
  }

  showCelebration() {
    this.roundLayer = this.add.container(0, 0).setDepth(20);
    if (this.myDayPlan) {
      const totalMistakes = (this.myDay.mistakes || 0) + this.mistakes;
      const stars = computeMyDayStars(totalMistakes);
      earnStars('home', stars);
      earnStars('tower', stars);
      earnStars('school', stars);
      earnSticker(this.myDayPlan.day.id);
      recordRoundOutcome(totalMistakes);
      this.promptText.setText('Day complete!');
      this.tickyRig?.happy();
      sfx.ding(); haptic('success');
      themedConfetti(this, 'petals');
      flyStarsToCounter(this, W / 2, 445, stars, W / 2, 98);

      this.roundLayer.add(makePaintedBoard(this, W / 2, 560, 570, 560, 20));

      this.roundLayer.add(this.add.text(W / 2, 345, 'DAY COMPLETE!', {
        fontFamily: FONT, fontSize: '46px', fontStyle: 'bold', color: '#25233a',
        stroke: '#fff7e0', strokeThickness: 5,
      }).setOrigin(0.5).setDepth(22));

      this.roundLayer.add(this.add.image(W / 2, 445, 'ticky').setDisplaySize(122,132).setDepth(22));

      // New town sticker reward!
      this.roundLayer.add(this.add.text(W / 2, 555, this.myDayPlan.day.sticker, {
        fontFamily: FONT, fontSize: '86px',
      }).setOrigin(0.5).setDepth(22));
      this.roundLayer.add(this.add.text(W / 2, 628, `New Town Sticker: ${this.myDayPlan.day.stickerLabel}!`, {
        fontFamily: FONT, fontSize: '23px', fontStyle: 'bold', color: '#25233a',
      }).setOrigin(0.5).setDepth(22));

      const nextDayIndex = this.myDay.dayIndex + 1;
      const hasNextDay = nextDayIndex < 3;
      const { container: btn } = makePaintedButton(
        this, W / 2, 745, 370, 94,
        hasNextDay ? `NEXT: DAY ${nextDayIndex + 1} ▶` : 'BACK TO MAP', '32px', 25
      );
      btn.setInteractive({ useHandCursor: true });
      btn.on('pointerdown', () => {
        sfx.press();
        if (hasNextDay) {
          transitionTo(this, 'MorningMayhem', {
            config: this.config,
            mode: this.mode,
            myDay: { dayIndex: nextDayIndex, stepIndex: 0, mistakes: 0 },
          }, 'leaves');
        } else {
          transitionTo(this, 'TownMap', { config: this.config, mode: this.mode, myDay: false }, 'page');
        }
      });
      this.roundLayer.add(btn);
      return;
    }

    const stars = computeSchoolStars(this.mistakes);
    earnStars('school', stars);
    recordRoundOutcome(this.mistakes);
    this.promptText.setText('School Complete!');
    this.tickyRig?.happy();
    sfx.ding(); haptic('success');
    themedConfetti(this, 'petals');
    flyStarsToCounter(this, W / 2, 520, stars, W / 2, 98);

    this.roundLayer.add(makePaintedBoard(this, W / 2, 530, 550, 440, 20));

    this.roundLayer.add(this.add.text(W / 2, 395, 'GREAT JOB!', {
      fontFamily: FONT, fontSize: '56px', fontStyle: 'bold', color: '#25233a',
      stroke: '#fff7e0', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(22));

    for (let s = 0; s < 3; s++) {
      const filled = s < stars;
      const star = this.add.text(W / 2 + (s - 1) * 110, 520, '★', {
        fontFamily: FONT, fontSize: '96px',
        color: filled ? '#ffb703' : '#d6cad6',
        stroke: filled ? '#9c6300' : '#b2a3b4', strokeThickness: 6,
      }).setOrigin(0.5).setDepth(22);
      this.roundLayer.add(star);
      if (filled) {
        this.tweens.add({ targets: star, scale: { from: 0.4, to: 1.1 }, duration: 350, delay: s * 140, ease: 'Back.easeOut' });
      }
    }

    const { container: btn } = makePaintedButton(this, W / 2, 665, 360, 94, 'BACK TO MAP', '32px', 25);
    btn.setInteractive({ useHandCursor: true });
    btn.on('pointerdown', () => {
      sfx.press();
      transitionTo(this, 'TownMap', { config: this.config, mode: this.mode, myDay: false }, 'page');
    });
    this.roundLayer.add(btn);
  }

  confetti() {
    themedConfetti(this, 'petals');
  }
}
