import{navigationRoute,nextStoryDay}from './navigationLogic.js';
import{getNavigation,rememberNavigation,completeNavigation,getStoryVisits,recordStoryVisit}from './gameStore.js';
import {ClockComponent} from './ClockComponent.js';
import {getPictureRounds,getStoryRound,shufflePictures,answerIsCorrect,minuteSteps,DAYS} from './pictureLogic.js';
import {buildMonthGrid} from './calendarLogic.js';
import {MY_DAYS} from './myDayLogic.js';
import {makeCharacter} from './characterRig.js';
import {FONT,preloadUiAssets,popSparkles,transitionTo} from './uiArt.js';
import {makeMapButton,makeSoundToggleButton,earnStars,earnSticker,recordRoundOutcome} from './gameStore.js';
import {sfx,unlockAudio} from './audio.js';
import {say,stopNarration} from './narration.js';
import {picture,text,panel,arrow,tick,miniClock,numberedToken,iconButton,DAY_PALETTE} from './pictureArt.js';
const PLACE_TITLES={home:'Home',tower:'Clock Tower',school:'School',bakery:"Coco's Bakery"};
const PHRASES={sort:'Put the picture with the sun or the moon.',order:'Put the pictures in story order.',gap:'Which picture goes in the empty space?',matchClock:'Find the clocks that look the same.',setClock:'Move the hands to match the little clock.',week:'Put the days on the train, in order.',months:'Put the months in order.',date:'Find the date on the calendar.',schedule:'Put each activity by its matching clock.',timer:'Count the five-minute turns. Choose the matching timer.',bakeClock:'Set the oven clock. Then tap the cupcake.',dayParts:'Put each picture in its part of the day.'};
export class PicturePlayScene extends Phaser.Scene{
 constructor(){super('PicturePlay');}
 init(data={}){this.continuing=false;this.place=data.place||'home';this.level=data.level||data.config?.activityLevel||1;this.config=data.config||{};this.mode=data.mode||'play';this.story=data.story||null;this.roundIndex=Math.max(0,Math.min(2,Number(data.resumeRound)||0));this.mistakes=0;}
 preload(){preloadUiAssets(this);for(const[id,assetId]of [['ticky','ticky_pop'],['chef_coco','coco_pop']]){if(this.textures.exists(id))continue;const a=window.lib?.getAsset?.(assetId);if(a?.url)this.load.image(id,a.url);}}
 create(){
  this.rounds=this.story?[getStoryRound(this.story.day,this.story.step,getStoryVisits()[this.story.day]||0)]:getPictureRounds(this.place,this.level);
  const bg={home:'home_bg',tower:'tower_bg',school:'school_bg',bakery:'bakery_bg'}[this.place];this.add.image(360,640,bg).setDisplaySize(720,1280);
  makeMapButton(this,this.config,this.mode);makeSoundToggleButton(this,this.mode);
  this.hintButton=iconButton(this,546,58,null,()=>this.hint(true),{size:104,kind:'help'});

  this.guide=makeCharacter(this,this.place==='bakery'?'chef_coco':'ticky',105,226,this.place==='bakery'?101:105,this.place==='bakery'?145:116,{depth:12});
  this.progress=this.add.container(350,133).setDepth(20);
  this.input.on('dragstart',this.dragStart,this);this.input.on('drag',this.dragMove,this);this.input.on('dragend',this.dragEnd,this);
  this.events.once('shutdown',()=>{stopNarration();this.hintTimer?.remove();this.demoTween?.stop();this.demoGhost?.destroy();this.input.off('dragstart',this.dragStart,this);this.input.off('drag',this.dragMove,this);this.input.off('dragend',this.dragEnd,this);});
  this.beginRound();
 }
 beginRound(){
  this.selectedCard=null;this.demoGhost?.destroy();this.nextGlow?.stop();this.clock=null;this.demoTween?.stop();this.hintTimer?.remove();this.layer?.destroy(true);this.layer=this.add.container(0,0).setDepth(15);this.cards=[];this.targets=[];this.choiceButtons=[];this.dateTiles=[];this.busy=false;this.phase='enter';this.questionMistakes=0;this.current=this.rounds[this.roundIndex];
  if(!this.current){this.finish();return;}if(this.mode!=='edit')rememberNavigation(this.story?'day:'+this.story.day:this.place+':'+this.level,this.story?this.story.step:this.roundIndex);
  this.progress.removeAll(true);for(let i=0;i<this.rounds.length;i++){const g=this.add.graphics();g.fillStyle(i<this.roundIndex?0x43a481:i===this.roundIndex?0xf8bd54:0xffffff).fillCircle((i-(this.rounds.length-1)/2)*29,0,8);g.lineStyle(2,0x355262).strokeCircle((i-(this.rounds.length-1)/2)*29,0,8);this.progress.add(g);}
  this.instruction=PHRASES[this.current.kind];if(this.story&&this.story.step===0)this.instruction=['Let us get ready for school. ','Let us get ready for the park. ','Let us get ready for a birthday party. '][this.story.day]+this.instruction;
  const q=this.current;
  if(q.kind==='sort')this.buildSort(q);else if(q.kind==='gap')this.buildGap(q);else if(q.kind==='date')this.buildDate(q);else if(q.kind==='timer')this.buildTimer(q);else if(q.kind==='setClock'||q.kind==='bakeClock')this.buildClock(q);else this.buildDrag(q);
  for(const t of this.targets)if(this.mode!=='edit')t.setSize(t.w,t.h).setInteractive({useHandCursor:true}).on('pointerdown',()=>{const card=this.selectedCard;if(!card||this.phase!=='play'||card.locked)return;card.wasDragged=true;card.setPosition(t.x,t.y);this.dragEnd(null,card);});
  const entering=this.layer,inputs=[];const gather=o=>{if(o.input?.enabled){inputs.push(o);o.input.enabled=false;}o.list?.forEach(gather);};gather(entering);if(this.clock)this.clock.enabled=false;entering.setAlpha(0);this.tweens.add({targets:entering,alpha:1,duration:140,onComplete:()=>{if(!entering.active||this.phase!=='enter')return;inputs.forEach(o=>{if(o.active&&o.input)o.input.enabled=true;});this.phase='play';if(this.clock)this.clock.enabled=this.mode!=='edit';say(this.instruction);}});
  this.hintTimer=this.time.delayedCall(12000,()=>{if(this.phase==='play')this.hint(false);});
  this.time.delayedCall(700,()=>{if(this.phase==='play')this.hint(false);});
 }
 goalCaption(caption){panel(this,360,185,630,78,this.layer);const label=text(this,caption,360,185,36,'#35566a',this.layer);label.setWordWrapWidth(590);}
 feedback(ok,target){if(ok){sfx.pop();this.guide?.landReact(true);if(target)popSparkles(this,target.x,target.y,5);}else{sfx.boop();this.guide?.landReact(false);}}
 fail(object){if(this.busy||this.phase!=='play')return;this.mistakes++;this.questionMistakes++;this.feedback(false);if(object)this.tweens.add({targets:object,angle:{from:-3,to:3},duration:70,yoyo:true,repeat:1,onComplete:()=>object.setAngle(0)});if(this.questionMistakes>=2)this.hint(false);}
 success(){if(this.busy)return;this.busy=true;this.phase='celebrate';this.feedback(true,{x:360,y:620});say('Well done!');this.time.delayedCall(850,()=>{this.roundIndex++;this.beginRound();});}
 hint(replay){if(this.phase==='finished')return;if(this.phase==='decorate'){say('Tap a topping to decorate.');this.tweens.add({targets:this.cupcake,scale:1.04,duration:250,yoyo:true});return;}if(this.phase!=='play')return;if(replay)say(this.instruction);if(this.cards.some(c=>!c.locked)){this.demoFirst();return;}if(this.clock){this.clock.showGuide(this.current.target);return;}const choice=this.choiceButtons.find(c=>answerIsCorrect(this.current,c.answer));if(choice)this.tweens.add({targets:choice,scale:1.08,duration:350,yoyo:true,repeat:1});const date=this.dateTiles.find(c=>c.day===this.current.targetDay);if(date)this.tweens.add({targets:date,scale:1.12,duration:350,yoyo:true,repeat:1});}
 demoFirst(){const card=this.cards.find(c=>!c.locked);if(!card)return;const target=this.targets.find(t=>!t.filled&&t.expected===card.answer);if(!target)return;this.demoTween?.stop();this.demoHand?.destroy();this.demoGhost?.destroy();if(card.def.image){this.demoGhost=picture(this,card.def.image,card.x,card.y,100,105,this.layer).setAlpha(.45).setDepth(79);this.tweens.add({targets:this.demoGhost,x:target.x,y:target.y,duration:1100,yoyo:true,onComplete:()=>this.demoGhost?.destroy()});}const hand=picture(this,'point_hand',card.x+30,card.y+26,62,62,this.layer).setDepth(80).setAlpha(.8);this.demoHand=hand;this.demoTween=this.tweens.add({targets:hand,x:target.x+24,y:target.y+25,duration:1100,yoyo:true,repeat:0,ease:'Sine.inOut',onComplete:()=>hand.destroy()});}
 tile(x,y,w,h,def){const card=panel(this,x,y,w,h,this.layer);card.setSize(w,h);card.w=w;card.h=h;card.def=def;card.answer=def.id;card.homeX=x;card.homeY=y;card.locked=false;return card;}
 target(x,y,w,h,expected){const t=panel(this,x,y,w,h,this.layer);t.w=w;t.h=h;t.expected=expected;t.filled=false;this.targets.push(t);return t;}
 draggable(card){if(this.mode==='edit')return;card.setInteractive({useHandCursor:true,draggable:true});this.input.setDraggable(card);card.on('pointerdown',()=>{if(this.busy||this.phase!=='play'||card.locked)return;this.selectedCard=card;card.wasDragged=false;this.demoTween?.stop();this.demoHand?.destroy();this.demoGhost?.destroy();this.cards.filter(c=>!c.locked).forEach(c=>c.setScale(c===card?1.04:1));this.targets.filter(t=>!t.filled).forEach(t=>this.tweens.add({targets:t,alpha:.7,duration:240,yoyo:true}));});this.cards.push(card);}
 dragStart(_,card){if(this.busy||this.phase!=='play'||card.locked||!this.cards.includes(card))return;this.demoTween?.stop();this.demoHand?.destroy();this.selectedCard=card;card.wasDragged=false;this.demoGhost?.destroy();card.setDepth(70);this.layer.bringToTop(card);this.tweens.add({targets:card,scale:1.04,duration:90});if(card.def.caption)say(card.def.caption);sfx.press();}
 dragMove(_,card,x,y){if(this.busy||this.phase!=='play'||card.locked||!this.cards.includes(card))return;if(Math.hypot(x-card.homeX,y-card.homeY)>12)card.wasDragged=true;card.setPosition(x,y);}
 dragEnd(_,card){if(this.busy||this.phase!=='play'||card.locked||!this.cards.includes(card))return;if(!card.wasDragged)return;this.selectedCard=null;card.setDepth(20);const near=this.targets.filter(t=>!t.filled&&Math.abs(t.x-card.x)<t.w*.62+20&&Math.abs(t.y-card.y)<t.h*.62+20).sort((a,b)=>Phaser.Math.Distance.Between(card.x,card.y,a.x,a.y)-Phaser.Math.Distance.Between(card.x,card.y,b.x,b.y))[0];if(near&&near.expected===card.answer){near.filled=true;card.locked=true;card.disableInteractive();near.number?.setVisible(false);this.tweens.add({targets:card,x:near.x,y:near.y,scale:.88,duration:220,ease:'Sine.out'});this.feedback(true,near);if(this.cards.every(c=>c.locked))this.time.delayedCall(350,()=>this.success());}else{if(near)this.fail(card);this.tweens.add({targets:card,x:card.homeX,y:card.homeY,scale:1,duration:250,ease:'Sine.out'});}}
 buildSort(q){
  this.goalCaption('Day or night?');picture(this,q.item.image,420,270,108,108,this.layer);
  for(const[id,x,img]of [['sun',205,'day_sun'],['moon',515,'night_moon']]){const t=this.target(x,540,240,270,id);picture(this,'ui_wicker_basket',0,42,216,145,t);picture(this,img,0,-78,82,82,t);}
  const card=this.tile(360,950,196,204,q.item);picture(this,q.item.image,0,0,157,160,card);card.answer=q.answer;this.draggable(card);
 }
 buildGap(q){
  this.goalCaption('Finish the little story!');
  const before=q.direction==='before',gapX=before?230:490,refX=before?490:230;
  const reference=this.tile(refX,525,215,235,q.reference);picture(this,q.reference.image,0,0,175,185,reference);
  const slot=this.target(gapX,525,215,235,q.answer);text(this,'?',0,0,65,'#b98630',slot);arrow(this,360,525,35,this.layer);
  q.choices.forEach((def,i)=>{const card=this.tile(210+i*300,955,210,235,def);picture(this,def.image,0,0,175,185,card);card.answer=def.id;this.draggable(card);});
 }
 buildDrag(q){
  const items=q.items,count=items.length;
  this.goalCaption({order:'Make the little story',matchClock:'Match the clocks',week:'Build the Week Train',months:'Put the months in order',schedule:'Make the picture timetable',dayParts:'Morning, afternoon, night'}[q.kind]);
  let targetPositions=[],trayPositions=[],w=170,h=190;
  if(q.kind==='schedule')h=224;
  if(q.kind==='week'){
   w=132;h=126;
   targetPositions=count<=3?[240,420,600].slice(0,count).map(x=>({x,y:500})):Array.from({length:count},(_,i)=>i<3?{x:240+i*180,y:430}:{x:100+(i-3)*174,y:635});
   trayPositions=count<=3?[150,360,570].map(x=>({x,y:935})):Array.from({length:count},(_,i)=>i<4?{x:100+i*174,y:865}:{x:185+(i-4)*175,y:1055});
   picture(this,'ui_train_engine',80,count<=3?500:430,145,130,this.layer);
   const rails=this.add.graphics();rails.lineStyle(6,0x748c91);for(const y of(count<=3?[568]:[498,703]))rails.lineBetween(35,y,690,y);this.layer.add(rails);
  }else if(count===4){w=144;h=166;targetPositions=[108,276,444,612].map(x=>({x,y:545}));trayPositions=[108,276,444,612].map(x=>({x,y:955}));}
  else{const xs=count===2?[210,510]:[150,360,570];targetPositions=xs.map(x=>({x,y:560}));trayPositions=xs.map(x=>({x,y:955}));}
  if(q.kind==='order'){
   for(let i=0;i<count;i++){const x=320+(i-(count-1)/2)*95;picture(this,items[i].image,x,270,69,72,this.layer);if(i<count-1)arrow(this,x+47,270,17,this.layer);}
  }else if(q.kind==='months'){
   for(let i=0;i<count;i++)numberedToken(this,290+i*80,270,i+1,'',this.layer,54);
  }else if(q.kind==='matchClock'){
   miniClock(this,380,265,58,items[0].time,this.layer);arrow(this,450,265,28,this.layer);miniClock(this,520,265,58,items[0].time,this.layer);
  }else if(q.kind==='schedule'){picture(this,'symbol_calendar',405,270,85,95,this.layer);picture(this,'symbol_book',510,270,75,75,this.layer);}
  else if(q.kind==='dayParts'){picture(this,'day_sun',375,265,70,70,this.layer);arrow(this,437,265,25,this.layer);picture(this,'night_moon',500,265,70,70,this.layer);}
  items.forEach((def,i)=>{
   const pos=targetPositions[i],expected=q.kind==='dayParts'?def.target:q.kind==='matchClock'?String(def.time):def.id;
   let t;
   if(q.kind==='week'){t=this.add.container(pos.x,pos.y);this.layer.add(t);t.w=140;t.h=132;t.expected=expected;t.filled=false;picture(this,'ui_train_car',0,0,152,132,t);t.number=text(this,def.number,0,-15,33,'#7798a5',t);this.targets.push(t);}
   else{t=this.target(pos.x,pos.y,w,h,expected);if(q.kind==='matchClock')miniClock(this,0,0,70,def.time,t);else if(q.kind==='schedule')miniClock(this,0,-34,54,def.time,t);else if(q.kind==='months'){picture(this,'symbol_calendar',0,-6,102,112,t);t.number=text(this,def.number,0,2,37,'#7996a3',t);}else if(q.kind==='dayParts'){if(i===0)picture(this,'day_sun',0,-42,82,82,t);else if(i===1)miniClock(this,0,-42,46,720,t);else picture(this,'night_moon',0,-42,82,82,t);picture(this,def.image,0,48,62,62,t).setAlpha(.18);}else t.number=text(this,i+1,0,0,45,'#9aafab',t);}
  });
  shufflePictures(items).forEach((def,i)=>{
   const pos=trayPositions[i],card=this.tile(pos.x,pos.y,w,h,def);
   if(q.kind==='matchClock')miniClock(this,0,0,64,def.time,card);
   else if(q.kind==='week')numberedToken(this,0,-5,def.number,def.caption,card,106);
   else if(q.kind==='months'){picture(this,'symbol_calendar',0,-12,112,120,card);text(this,def.number,0,-2,37,'#246279',card);text(this,def.caption,0,59,23,'#3e6070',card);}
   else if(q.kind==='schedule'){picture(this,def.image,0,-45,90,88,card);miniClock(this,0,52,43,def.time,card);}
   else picture(this,def.image,0,0,w*.80,h*.78,card);
   card.answer=q.kind==='dayParts'?def.target:q.kind==='matchClock'?String(def.time):def.id;this.draggable(card);
  });
 }
 buildDate(q){
  this.goalCaption(q.referenceDay?'Which day comes next?':'Find the matching date');
  if(q.referenceDay){picture(this,'symbol_calendar',330,270,126,132,this.layer);text(this,q.referenceDay,330,285,40,'#245e70',this.layer);arrow(this,435,270,34,this.layer);text(this,'?',515,270,56,'#b98630',this.layer);}else{picture(this,'symbol_calendar',450,270,136,144,this.layer);text(this,q.targetDay,450,285,47,'#245e70',this.layer);}
  const board=this.add.container(360,805);this.layer.add(board);const page=this.add.graphics();page.fillStyle(0xfffdf5).fillRoundedRect(-355,-395,710,790,24);page.lineStyle(3,0x4698a4).strokeRoundedRect(-355,-395,710,790,24);board.add(page);text(this,'5 / 2026',0,-320,26,'#35566a',board);
  ['S','M','T','W','T','F','S'].forEach((v,i)=>text(this,v,-300+i*100,-250,24,'#456878',board));
  buildMonthGrid(q.year,q.month).forEach((day,i)=>{if(!day)return;const x=-300+(i%7)*100,y=-165+Math.floor(i/7)*100,tile=this.add.container(x,y),g=this.add.graphics(),focus=q.focus.includes(day);g.fillStyle(day===q.referenceDay?0xffdf93:0xffffff).fillRoundedRect(-44,-44,88,88,15);g.lineStyle(2,focus?0x349bab:0xbed6d9).strokeRoundedRect(-44,-44,88,88,15);tile.add(g);text(this,day,0,0,37,focus?'#244454':'#a5b7ba',tile);tile.setSize(100,100);tile.day=day;tile.setAlpha(focus?1:.55);board.add(tile);this.dateTiles.push(tile);if(focus&&this.mode!=='edit')tile.setInteractive({useHandCursor:true}).on('pointerdown',()=>{if(this.phase!=='play'||this.busy)return;if(answerIsCorrect(q,day)){tick(this,tile.x,tile.y,42,board);this.success();}else this.fail(tile);});});
 }
 buildClock(q){
  this.goalCaption(q.steps?'Count the five-minute steps':'Make these clocks match');
  if(q.steps){miniClock(this,335,270,62,q.start,this.layer);arrow(this,413,270,25,this.layer);picture(this,'symbol_hourglass',470,257,56,74,this.layer);for(let i=0;i<q.steps;i++){const g=this.add.graphics();g.fillStyle(0x349cb9).fillCircle(525+i*22,270,7);this.layer.add(g);}say('Move the blue hand by '+q.steps+' five-minute steps.');}
  else miniClock(this,455,270,74,q.target,this.layer);
  const bakery=q.kind==='bakeClock',radius=bakery?185:205,cy=bakery?622:650;
  this.clock=new ClockComponent(this,360,cy,radius,{snapMode:q.snap,time:q.start||0});this.layer.add(this.clock);this.clock.setDepth(20);this.clock.enabled=this.mode!=='edit';
  if(q.steps){const nodes=minuteSteps(q.start,q.steps);nodes.forEach((t,i)=>{const a=(t%60)/60*Math.PI*2,x=360+Math.sin(a)*(radius+31),y=cy-Math.cos(a)*(radius+31),g=this.add.graphics();g.fillStyle(0xf6c566).fillCircle(x,y,13);g.lineStyle(2,0xa87e33).strokeCircle(x,y,13);this.layer.add(g);text(this,i+1,x,y,17,'#5b522f',this.layer);});}
  if(bakery){this.oven=picture(this,'pink_oven',245,1010,245,235,this.layer);this.confirm=iconButton(this,555,1010,'cupcake',()=>this.checkClock(),{size:116,parent:this.layer});}
  else this.confirm=iconButton(this,360,1100,null,()=>this.checkClock(),{size:112,parent:this.layer,kind:'check'});
  this.clock.on('snapped',()=>{if(this.phase==='play'&&this.clock&&answerIsCorrect(q,this.clock.time)){this.tweens.add({targets:this.confirm,scale:1.08,duration:200,yoyo:true,repeat:1});this.time.delayedCall(700,()=>{if(this.phase==='play'&&!this.clock?.dragHand&&this.clock&&answerIsCorrect(q,this.clock.time))this.checkClock();});}});
  this.time.delayedCall(650,()=>{if(this.clock?.active&&this.phase==='play'){const hand=q.target%60===0?this.clock.hourHand:this.clock.minuteHand;this.tweens.add({targets:hand,scale:1.10,duration:400,yoyo:true});}});
 }
 checkClock(){if(this.busy||this.phase!=='play'||this.clock?.dragHand)return;if(answerIsCorrect(this.current,this.clock.time)){this.clock.enabled=false;if(this.current.kind==='bakeClock')this.bakeReward();else this.success();}else{this.fail(this.confirm);this.clock.flashWrongHands({hourWrong:Math.floor(this.current.target/60)!==Math.floor(this.clock.time/60),minuteWrong:this.current.target%60!==this.clock.time%60,targetMinutes:this.current.target});}}
 buildTimer(q){
  // Turn the oven's hands to bake: children act on the timer itself.
  this.current={...q,kind:'bakeClock',target:q.end,snap:'five'};
  this.buildClock(this.current);
 }
 bakeReward(){
  if(this.busy)return;this.busy=true;this.phase='baking';this.demoHand?.destroy();this.hintTimer?.remove();this.clock&&(this.clock.enabled=false);sfx.oven();this.guide?.happy();
  const oven=this.oven||picture(this,'pink_oven',360,790,265,265,this.layer);this.tweens.add({targets:oven,scaleX:oven.scaleX*1.04,scaleY:oven.scaleY*.97,duration:180,yoyo:true,repeat:2});
  this.time.delayedCall(850,()=>this.decorate());
 }
 decorate(){
  this.layer.destroy(true);this.layer=this.add.container(0,0).setDepth(15);this.cards=[];this.targets=[];this.clock=null;this.phase='rewardEnter';this.busy=false;this.toppingCount=0;this.time.delayedCall(140,()=>{if(this.phase==='rewardEnter')this.phase='decorate';});
  this.cupcake=this.add.container(360,635);this.layer.add(this.cupcake);picture(this,'cupcake',0,0,280,340,this.cupcake);tick(this,450,270,60,this.layer);say('Perfect timing! Decorate your cupcake.');
  ['candy_flower','blueberries','sugar_stars'].forEach((id,i)=>{const b=iconButton(this,190+i*170,955,id,()=>{if(this.phase!=='decorate'||this.toppingCount>=6)return;const spots=[[-52,-43],[48,-51],[-20,-77],[26,-81],[-60,-9],[62,-14]],pos=spots[this.toppingCount++];const topping=picture(this,id,pos[0],pos[1],49,49,this.cupcake);topping.setAngle((this.toppingCount%2?1:-1)*10);sfx.pop();this.decorateExit?.remove();this.tweens.add({targets:this.cupcake,scale:1.04,duration:140,yoyo:true});},{size:118,parent:this.layer});b.toppingId=id;});
  iconButton(this,580,1135,null,()=>this.advanceDecoration(),{size:120,parent:this.layer,kind:'next'});text(this,'Deliver!',365,1135,36,'#287864',this.layer);this.time.delayedCall(800,()=>{if(this.phase==='decorate')this.hint(false);});
 }
 advanceDecoration(){if(this.phase!=='decorate'&&this.phase!=='rewardEnter')return;this.decorateExit?.remove();this.roundIndex++;this.beginRound();}
 finish(){
  this.phase='finished';this.busy=true;this.hintTimer?.remove();this.hintButton.setVisible(true);this.guide?.happy();recordRoundOutcome(this.mistakes);earnStars(this.place,this.mistakes===0?3:this.mistakes<3?2:1);
  if(this.story&&this.story.step<2){this.time.delayedCall(650,()=>transitionTo(this,'PicturePlay',{place:['home','tower','school'][this.story.step+1],level:1,story:{...this.story,step:this.story.step+1},config:this.config,mode:this.mode},'clouds'));return;}
  if(!this.story&&this.mode!=='edit')completeNavigation(this.place+':'+this.level);
  if(this.story){earnSticker(MY_DAYS[this.story.day].id);if(this.mode!=='edit'){recordStoryVisit(this.story.day);completeNavigation('day:'+this.story.day);}}
  this.progress.setVisible(false);const icon=this.story?['routine_school','day_sun','cupcake'][this.story.day]:{home:'routine_school',tower:'ticky',school:'ui_train_engine',bakery:'cupcake'}[this.place];picture(this,icon,360,590,290,320,this.layer);tick(this,360,820,75,this.layer);text(this,'Well done!',360,925,32,'#285e6b',this.layer);say(this.story?'You finished your day. Well done!':'Well done! You did it!');
  if(this.mode!=='edit'){const next=panel(this,360,1100,360,100,this.layer);text(this,this.story?'Next day ▶':'Keep playing ▶',0,0,36,'#287864',next);next.setSize(360,100).setInteractive({useHandCursor:true}).on('pointerdown',()=>{if(this.continuing)return;this.continuing=true;const route=navigationRoute(getNavigation(),this.config,this.mode,this.story?'day:'+nextStoryDay(getStoryVisits()):undefined);transitionTo(this,route.scene,route.data);});}
 }
}
