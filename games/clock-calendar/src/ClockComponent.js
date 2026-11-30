// Reusable interactive analog clock (Phaser container). Hands are driven by one
// time value in dial minutes (0..719); all math lives in clockMath.js.
import { handAngles, pointerAngle, dragTime, snapTime, angleDelta } from './clockMath.js';
import { sfx } from './audio.js';
import { FONT } from './uiArt.js';

export class ClockComponent extends Phaser.GameObjects.Container {
  constructor(scene, x, y, radius, opts = {}) {
    super(scene, x, y);
    scene.add.existing(this);
    this.radius = radius;
    this.snapMode = opts.snapMode || 'five';
    this.onChange = opts.onChange || (() => {});
    this.time = opts.time ?? 0;
    this.enabled = true;
    this.dragHand = null;
    this.lastAngle = 0;

    this.drawFace();
    // Ghost hands create a one-shot visual demo without changing the real clock.
    this.hourGuide = this.makeHand(radius * 0.5, 28, 0xe0533d).setAlpha(0.34).setVisible(false);
    this.minuteGuide = this.makeHand(radius * 0.8, 22, 0x3a6fd8).setAlpha(0.34).setVisible(false);
    this.hourHand = this.makeHand(radius * 0.5, 28, 0xe0533d);
    this.minuteHand = this.makeHand(radius * 0.8, 22, 0x3a6fd8);
    const cap = scene.add.graphics();
    cap.fillStyle(0x4a3b52).fillCircle(0, 0, 18).fillStyle(0xffd65c).fillCircle(0, 0, 8);
    this.add(cap);
    this.render();

    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onUp, this);
    scene.input.on('pointerupoutside', this.onUp, this);
    this.once('destroy', () => {
      this.hideGuide();this.snapTween?.stop();
      scene.input.off('pointerdown', this.onDown, this);
      scene.input.off('pointermove', this.onMove, this);
      scene.input.off('pointerup', this.onUp, this);
      scene.input.off('pointerupoutside', this.onUp, this);
    });
  }

  drawFace() {
    const r = this.radius;
    const hasFrame = this.scene.textures.exists('clock_case');
    if (hasFrame) {
      const shadow = this.scene.add.graphics();
      shadow.fillStyle(0x5c3422, 0.22).fillCircle(6, 12, r + 24);
      this.add(shadow);
      this.add(this.scene.add.image(0, 0, 'clock_case').setDisplaySize((r + 26) * 2, (r + 26) * 2));
    }
    const g = this.scene.add.graphics();
    if (!hasFrame) {
      g.fillStyle(0x000000, 0.15).fillCircle(6, 12, r + 26);
      g.fillStyle(0xf2a03d).fillCircle(0, 0, r + 26);
      g.fillStyle(0xfff6e4).fillCircle(0, 0, r);
    }
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const big = i % 5 === 0;
      // Keep every printed mark inside the cream dial in the illustrated bezel.
      const r1 = r - (big ? 43 : 31);
      const r2 = r - 22;
      g.lineStyle(big ? 6 : 3, 0x8a7a6a, big ? 1 : 0.6);
      g.lineBetween(Math.sin(a) * r1, -Math.cos(a) * r1, Math.sin(a) * r2, -Math.cos(a) * r2);
    }
    this.add(g);
    for (let n = 1; n <= 12; n++) {
      const a = (n / 12) * Math.PI * 2;
      const rr = r - Math.round(r * 0.305);
      this.add(this.scene.add.text(Math.sin(a) * rr, -Math.cos(a) * rr, String(n), {
        fontFamily: FONT, fontSize: `${Math.round(r * 0.24)}px`, fontStyle: 'bold', color: '#4a3b52',
      }).setOrigin(0.5));
    }
  }

  makeHand(len, width, color) {
    const c = this.scene.add.container(0, 0);
    const g = this.scene.add.graphics();
    g.fillStyle(0x000000, 0.18).fillRoundedRect(-width / 2 + 4, -len + 6, width, len + 16, width / 2);
    g.fillStyle(color).fillRoundedRect(-width / 2, -len, width, len + 16, width / 2);
    g.fillStyle(0xffffff, 0.35).fillRoundedRect(-width / 2 + 3, -len + 4, width / 3, len - 10, width / 6);
    c.add(g);
    c.handLen = len;
    this.add(c);
    return c;
  }

  /** One short, non-blocking demo: the translucent hands sweep toward Coco's target. */
  showGuide(target) {
    this.hideGuide();
    if (!this.enabled) return;
    this.hourGuide.setVisible(true).setAlpha(0.34).setRotation(0);
    this.minuteGuide.setVisible(true).setAlpha(0.34).setRotation(0);
    const targetAngles = handAngles(target);
    const progress = { value: 0 };
    this.guideTween = this.scene.tweens.add({
      targets: progress, value: 1, delay: 450, duration: 1350, ease: 'Sine.easeInOut',
      onUpdate: () => {
        this.hourGuide.rotation = targetAngles.hour * progress.value;
        this.minuteGuide.rotation = targetAngles.minute * progress.value;
      },
      onComplete: () => {
        this.guideDelay = this.scene.time.delayedCall(1000, () => {
          this.guideDelay = null;
          this.guideFade = this.scene.tweens.add({
            targets: [this.hourGuide, this.minuteGuide], alpha: 0, duration: 450,
            onComplete: () => {
              this.hourGuide.setVisible(false).setAlpha(0.34);
              this.minuteGuide.setVisible(false).setAlpha(0.34);
            },
          });
        });
      },
    });
  }

  hideGuide() {
    this.guideTween?.stop();
    this.guideFade?.stop();
    this.guideDelay?.remove(false);
    this.guideDelay = null;
    if (this.hourGuide) this.hourGuide.setVisible(false).setAlpha(0.34).setRotation(0);
    if (this.minuteGuide) this.minuteGuide.setVisible(false).setAlpha(0.34).setRotation(0);
  }

  /** Flash whichever hand(s) are wrong and softly glow their correct target position. */
  flashWrongHands({ hourWrong, minuteWrong, targetMinutes }) {
    this.hideGuide();
    const targetAngles = handAngles(targetMinutes);
    if (hourWrong) {
      this.scene.tweens.add({ targets: this.hourHand, alpha: 0.25, yoyo: true, repeat: 3, duration: 110 });
      this.hourGuide.setVisible(true).setAlpha(0.45).setRotation(targetAngles.hour);
    }
    if (minuteWrong) {
      this.scene.tweens.add({ targets: this.minuteHand, alpha: 0.25, yoyo: true, repeat: 3, duration: 110 });
      this.minuteGuide.setVisible(true).setAlpha(0.45).setRotation(targetAngles.minute);
    }
    this.guideDelay = this.scene.time.delayedCall(1800, () => {
      this.guideFade = this.scene.tweens.add({
        targets: [this.hourGuide, this.minuteGuide], alpha: 0, duration: 400,
        onComplete: () => this.hideGuide(),
      });
    });
  }

  setTime(t, silent = false) {
    this.time = t;
    this.render();
    if (!silent) this.onChange(this.time);
  }

  render() {
    const a = handAngles(this.time);
    this.hourHand.rotation = a.hour;
    this.minuteHand.rotation = a.minute;
  }

  /** Choose which hand a press grabs: the one angularly nearest, preferring hour hand near the centre. */
  pickHand(ang, dist) {
    const a = handAngles(this.time);
    const dMin = Math.abs(angleDelta(ang, a.minute));
    const dHour = Math.abs(angleDelta(ang, a.hour));
    if (dist < this.radius * 0.6 && dHour < 0.6 && dHour < dMin + 0.3) return 'hour';
    if (dHour < 0.35 && dMin > 0.6) return 'hour';
    return 'minute';
  }

  onDown(p) {
    if (!this.enabled) return;
    const dx = p.x - this.x, dy = p.y - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist > this.radius + 40) return;
    this.hideGuide();
    this.snapTween?.stop();
    this.lastAngle = pointerAngle(dx, dy);
    this.dragHand = this.preferredHand || this.pickHand(this.lastAngle, dist);
    const hand = this.dragHand === 'hour' ? this.hourHand : this.minuteHand;
    this.scene.tweens.add({ targets: hand, scale: 1.08, duration: 90 });
    this.lastStep = Math.floor(this.time / 5);
  }

  onMove(p) {
    if (!this.dragHand || !p.isDown) return;
    const ang = pointerAngle(p.x - this.x, p.y - this.y);
    this.setTime(dragTime(this.time, this.dragHand, this.lastAngle, ang));
    this.lastAngle = ang;
    const step = Math.floor(this.time / 5);
    if (step !== this.lastStep) {
      this.lastStep = step;
      sfx.tick();
      this.emit('tick');
    }
  }

  onUp() {
    if (!this.dragHand) return;
    const hand = this.dragHand === 'hour' ? this.hourHand : this.minuteHand;
    this.dragHand = null;
    this.scene.tweens.add({ targets: hand, scale: 1, duration: 120 });
    this.snapTo(snapTime(this.time, this.snapMode));
  }

  /** Smoothly animate to a time (shortest way round). */
  snapTo(target) {
    this.snapTween?.stop();
    let from = this.time;
    let d = target - from;
    if (d > 360) d -= 720;
    if (d < -360) d += 720;
    const proxy = { v: 0 };
    this.snapTween=this.scene.tweens.add({
      targets: proxy, v: 1, duration: 140, ease: 'Back.easeOut',
      onUpdate: () => this.setTime(((from + d * proxy.v) % 720 + 720) % 720),
      onComplete: () => { this.setTime(target); sfx.snap(); this.emit('snapped', target); },
    });
  }
}
