// Reusable living character rig: contact shadow, breathing, blinking, idle sway,
// drag gaze/lean tracking, and joyful / thinking / encouraging reactions.
import { popSparkles } from './uiArt.js';

export function makeCharacter(scene, textureId, x, y, w, h, { depth = 15, shadowOffsetY = h * 0.44, float = false } = {}) {
  // Standalone activities use the task itself as the visual focus.
  if (window.__STANDALONE) return {lookAt(){},resetPose(){},happy(){},thinking(){},encourage(){},landReact(){}};

  const root = scene.add.container(x, y).setDepth(depth);

  // Soft contact shadow grounded under the character
  const shadow = scene.add.ellipse(0, shadowOffsetY, w * 0.62, Math.max(14, h * 0.12), 0x422618, float ? 0.14 : 0.24);
  root.add(shadow);

  // Body container so breathing / jumping / tilting pivot naturally
  const body = scene.add.container(0, 0);
  const sprite = scene.textures.exists(textureId)
    ? scene.add.image(0, 0, textureId).setDisplaySize(w, h)
    : scene.add.circle(0, 0, Math.min(w, h) * 0.38, 0xffd65c);
  body.add(sprite);

  // Subtle blink eyelids positioned near upper-mid face; softly tinted to match warm skin/body
  const modern=textureId==='ticky'&&scene.textures.get(textureId).getSourceImage().width>700;
  const faceInfo=modern?{xs:[-.216,.045],y:0,color:0xffffff}:textureId==='ticky'?{xs:[-.0725,.0525],y:.0075,color:0xffffff}:textureId==='chef_coco'?{xs:[-.10125,.10125],y:-.0675,color:0xb87a43}:{xs:[-.057,.074],y:-.0775,color:0x00bde9};
  const lid=(fx)=>{const c=scene.add.container(w*fx,h*faceInfo.y).setVisible(false),m=scene.add.ellipse(0,0,w*(modern?.12:.075),h*(modern?.135:.105),faceInfo.color),g=scene.add.graphics();g.lineStyle(2.5,0x25233a);g.beginPath();g.moveTo(-w*.025,1);g.lineTo(0,-h*.008);g.lineTo(w*.025,1);g.strokePath();c.add([m,g]);body.add(c);return c;};
  const blinkL=lid(faceInfo.xs[0]),blinkR=lid(faceInfo.xs[1]);
  root.add(body);

  // Idle breathing + gentle sway
  const breathTween = scene.tweens.add({
    targets: body,
    scaleY: 1.016,
    scaleX: 0.992,
    y: float ? -10 : -4,
    angle: { from: -1, to: 1 },
    yoyo: true,
    repeat: -1,
    duration: float ? 1400 : 1050,
    ease: 'Sine.inOut',
  });

  const shadowTween = scene.tweens.add({
    targets: shadow,
    scaleX: 0.9,
    alpha: float ? 0.09 : 0.17,
    yoyo: true,
    repeat: -1,
    duration: float ? 1400 : 1050,
    ease: 'Sine.inOut',
  });

  // Periodic natural blink every 3.2 - 4.8 seconds
  const blinkTimer = scene.time.addEvent({
    delay: Phaser.Math.Between(3200, 4800),
    loop: true,
    callback: () => {
      if (!body.active || textureId !== 'ticky') return;
      blinkL.setVisible(true);
      blinkR.setVisible(true);
      scene.time.delayedCall(120, () => {
        if (blinkL.active) blinkL.setVisible(false);
        if (blinkR.active) blinkR.setVisible(false);
      });
    },
  });

  root.once('destroy', () => {
    breathTween?.stop();
    shadowTween?.stop();
    blinkTimer?.remove(false);
  });

  return {
    container: root,
    body,
    sprite,
    /** Lean subtly toward whatever the player is dragging on screen. */
    lookAt(tx, ty) {
      if (!root.active) return;
      const dx = Math.max(-1, Math.min(1, (tx - root.x) / 320));
      const dy = Math.max(-1, Math.min(1, (ty - root.y) / 420));
      scene.tweens.add({
        targets: body,
        x: dx * 7,
        angle: dx * 7 + dy * 2,
        duration: 140,
        ease: 'Sine.easeOut',
      });
    },
    /** Return to neutral gaze after drop. */
    resetPose() {
      if (!root.active) return;
      scene.tweens.add({ targets: body, x: 0, angle: 0, duration: 220, ease: 'Sine.easeOut' });
    },
    /** Joyful jump + sparkle eyes! */
    happy() {
      if (!root.active) return;
      popSparkles(scene, root.x, root.y - h * 0.22, 8);
      scene.tweens.add({
        targets: body,
        y: -26,
        scaleX: 1.09,
        scaleY: 0.94,
        angle: { from: -8, to: 8 },
        yoyo: true,
        repeat: 1,
        duration: 180,
        ease: 'Back.easeOut',
        onComplete: () => { if (body.active) body.setScale(1).setAngle(0).setY(0); },
      });
    },
    /** Curious head tilt while waiting or thinking. */
    thinking() {
      if (!root.active) return;
      scene.tweens.add({
        targets: body,
        angle: -10,
        duration: 280,
        yoyo: true,
        hold: 400,
        ease: 'Sine.easeInOut',
      });
    },
    /** Warm, encouraging nod after a miss — never sad or angry. */
    encourage() {
      if (!root.active) return;
      scene.tweens.add({
        targets: body,
        y: 8,
        angle: 6,
        yoyo: true,
        repeat: 1,
        duration: 160,
        ease: 'Sine.easeInOut',
        onComplete: () => { if (body.active) body.setY(0).setAngle(0); },
      });
    },
    landReact(isCorrect) {
      this.resetPose();
      if (isCorrect) this.happy();
      else this.encourage();
    },
  };
}
