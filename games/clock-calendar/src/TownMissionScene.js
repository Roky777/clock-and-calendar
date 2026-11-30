import {ClockComponent} from './ClockComponent.js';
import {preloadUiAssets,popSparkles} from './uiArt.js';
import {picture,text,panel,miniClock,iconButton} from './pictureArt.js';
import {sfx,unlockAudio} from './audio.js';
import {say,stopNarration} from './narration.js';
import {normalizeTownMission,townOrder,serveTownOrder,nextTownDay} from './townMissionLogic.js';
export class TownMissionScene extends Phaser.Scene{
 constructor(){super('TownMission');}
 init(data={}){this.place=data.place==='tower'?'tower':'bakery';this.config=data.config||{};this.mode=data.mode||'play';}
 preload(){preloadUiAssets(this);const asset=window.lib.getAsset(this.place==='bakery'?'bakery_bg':'tower_bg');if(asset?.url&&!this.textures.exists('mission_room_'+this.place))this.load.image('mission_room_'+this.place,asset.url);}
 async create(){
  const response=await window.lib.getUserGameState();if(!this.sys.isActive())return;this.rootSave=response?.state||{};this.progress=normalizeTownMission(this.rootSave.townMissionsV1?.[this.place]);this.wide=false;this.W=720;this.H=1280;this.scale.setGameSize(this.W,this.H);
  const bg=this.add.image(this.W/2,this.H/2,'mission_room_'+this.place);const src=bg.texture.getSourceImage();bg.setScale(Math.max(this.W/src.width,this.H/src.height));
  const wash=this.add.graphics();wash.fillStyle(0xfff6db,.12).fillRect(0,0,this.W,this.H);
  this.header=text(this,this.place==='bakery'?'A party needs 3 treats!':'Bring the town to life!',this.W/2,55,this.wide?42:38);
  this.sub=text(this,'',this.W/2,this.wide?112:130,this.wide?32:37);
  this.home=iconButton(this,58,58,null,()=>location.reload(),{size:80,kind:'library'});
  this.help=iconButton(this,this.W-58,58,null,()=>this.demo(),{size:80,kind:'help'});
  this.orders=this.add.container(0,0);this.drawOrders();
  this.events.once('shutdown',()=>{stopNarration();this.clock?.destroy();});
  if(this.progress.served===3)this.dayComplete();else this.beginOrder();
 }
 save(){this.rootSave={...this.rootSave,townMissionsV1:{...this.rootSave.townMissionsV1,[this.place]:this.progress}};window.lib.saveUserGameState(this.rootSave).catch(()=>{});}
 drawOrders(){for(const card of this.orders.list)this.tweens.killTweensOf(card);this.orders.removeAll(true);const y=this.wide?726:1190;for(let i=0;i<3;i++){const x=this.W/2+(i-1)*(this.wide?260:190),ready=i<this.progress.served,current=i===this.progress.served;const card=panel(this,x,y,this.wide?225:172,112,this.orders);picture(this,this.place==='bakery'?'cupcake':['place_home','ui_train_engine','place_tower'][i],0,-9,80,80,card).setAlpha(ready?1:.28);text(this,ready?'Delivered!':current?'Your next job':String(i+1),0,38,this.wide?24:23,ready?'#278562':'#416670',card);if(current)this.tweens.add({targets:card,scale:1.035,duration:650,yoyo:true,repeat:-1});}}
 beginOrder(){
  this.cake=null;this.work?.destroy(true);this.work=this.add.container(0,0);this.phase='clock';this.order=townOrder(this.progress.day,this.progress.served,this.place);this.sub.setText(this.order.title+' · Day '+(this.progress.day+1));
  const refX=this.wide?232:360,refY=this.wide?315:320,refR=this.wide?121:85;
  panel(this,refX,refY+5,this.wide?310:300,this.wide?340:265,this.work);text(this,'Make this time',refX,this.wide?refY-refR-37:215,this.wide?32:30,'#355c68',this.work);miniClock(this,refX,refY+5,refR,this.order.target,this.work);
  const cx=this.wide?735:360,cy=this.wide?345:690,r=this.wide?182:190;
  this.clock=new ClockComponent(this,cx,cy,r,{time:this.order.start,snapMode:this.order.snap});this.work.add(this.clock);
  this.instruction=text(this,'Drag a clock hand',cx,cy+r+51,this.wide?32:32,'#294e61',this.work);
  const colors=[['hour','Red · hours','#bf4b37'],['minute','Blue · minutes','#2969bd']];
  this.handButtons=[];colors.forEach(([hand,label,color],i)=>{const x=cx+(i?125:-125),y=this.wide?cy+r+108:cy+r+121,button=panel(this,x,y,228,65,this.work);this.handButtons.push(button);text(this,label,0,0,27,color,button);button.setSize(228,65).setInteractive({useHandCursor:true}).on('pointerdown',()=>{this.clock.preferredHand=hand;this.instruction.setText('Drag the '+(hand==='hour'?'short red':'long blue')+' hand');this.demoHand(hand);});});
  this.oven=picture(this,this.place==='bakery'?'pink_oven':'place_tower',this.wide?1120:115,this.wide?432:940,this.wide?220:140,this.wide?260:170,this.work);if(!this.wide)this.oven.setVisible(false);
  this.targetPicture=picture(this,this.order.picture,this.wide?1120:605,this.wide?205:950,this.wide?110:95,this.wide?130:110,this.work);if(!this.wide)this.targetPicture.setVisible(false);
  this.ready=iconButton(this,this.wide?1120:360,this.wide?605:1080,null,()=>this.checkTime(),{size:this.wide?108:82,parent:this.work,kind:'check'});
  this.readyCaption=text(this,this.place==='bakery'?'Bake!':this.wide?'Ring the bell!':'Ring!',this.wide?1120:535,this.wide?540:1080,this.wide?29:30,'#355c68',this.work);
  this.clock.on('tick',()=>{this.instruction.setText(this.clock.dragHand==='hour'?'Red hand = hours':'Blue hand = minutes');});
  this.clock.on('snapped',()=>{if(this.phase==='clock'&&this.clock.time===this.order.target){this.instruction.setText(this.place==='bakery'?'Ready! Tap Bake!':'Ready! Ring the bell!');this.tweens.add({targets:this.ready,scale:1.09,duration:300,yoyo:true,repeat:2});}});
  say(this.place==='bakery'?'Help bake three party treats. Make your clock match the order, then tap bake.':'Set the town clock. Ring the bell to start the next job.');
  if(this.progress.day===0&&this.progress.served===0)this.time.delayedCall(900,()=>this.demo());
 }
 demoHand(hand){if(this.phase!=='clock')return;const arm=hand==='hour'?this.clock.hourHand:this.clock.minuteHand;this.tweens.add({targets:arm,scale:1.14,duration:350,yoyo:true,repeat:1});}
 demo(){if(this.phase==='clock'){this.clock.showGuide(this.order.target);this.instruction.setText('Match the ghost hands!');say('Drag the short red hand for hours. Drag the long blue hand for minutes.');}else if(this.phase==='decorate')this.instruction.setText('Add toppings. Then tap Serve!');}
 checkTime(){if(this.phase!=='clock')return;unlockAudio();if(this.clock.time!==this.order.target){sfx.boop();this.instruction.setText('Nearly! Look at the little clock.');this.clock.flashWrongHands({hourWrong:Math.floor(this.clock.time/60)!==Math.floor(this.order.target/60),minuteWrong:this.clock.time%60!==this.order.target%60,targetMinutes:this.order.target});return;}
  this.phase='baking';this.clock.enabled=false;if(!this.wide){this.clock.setVisible(false);this.handButtons.forEach(button=>button.setVisible(false));this.ready.setVisible(false);this.readyCaption.setVisible(false);this.oven.setVisible(true).setPosition(this.W/2,700).setDisplaySize(250,300);this.instruction.setPosition(this.W/2,960);}sfx.oven();this.instruction.setText(this.place==='bakery'?'The oven is warming up…':'Ding! The town is waking up!');
  this.tweens.add({targets:this.oven,angle:{from:-2,to:2},duration:150,yoyo:true,repeat:4});
  for(let i=0;i<8;i++){const steam=this.add.circle(this.oven.x+(i%3-1)*25,this.oven.y-50,7+i%3*3,0xffffff,.65);this.work.add(steam);this.tweens.add({targets:steam,y:steam.y-105,alpha:0,delay:i*120,duration:1400,onComplete:()=>steam.destroy()});}
  this.time.delayedCall(1800,()=>this.place==='bakery'?this.decorate():this.deliver());
 }
 decorate(){this.phase='decorate';if(!this.wide)this.oven.setVisible(false);this.clock.setVisible(false);this.ready.setVisible(false);this.readyCaption.setVisible(false);this.handButtons.forEach(button=>button.setVisible(false));this.instruction.setPosition(this.clock.x,this.wide?640:860);this.instruction.setText('Decorate your treat!');this.cake=this.add.container(this.clock.x,this.clock.y);this.work.add(this.cake);picture(this,'cupcake',0,0,this.wide?290:250,this.wide?330:300,this.cake);this.toppingCount=0;
  ['candy_flower','blueberries','sugar_stars'].forEach((id,i)=>iconButton(this,this.wide?460+i*160:170+i*190,this.wide?545:940,id,()=>{if(this.phase!=='decorate'||this.toppingCount>=6)return;const n=this.toppingCount++,p=picture(this,id,-55+n%3*50,-70+Math.floor(n/3)*45,48,48,this.cake);p.setScale(0);this.tweens.add({targets:p,scale:1,duration:230,ease:'Back.out'});sfx.pop();},{size:100,parent:this.work}));
  const serve=panel(this,this.wide?1110:360,this.wide?580:1050,210,80,this.work);text(this,'Serve! ▶',0,0,32,'#287864',serve);serve.setSize(210,80).setInteractive({useHandCursor:true}).on('pointerdown',()=>this.deliver());
 }
 deliver(){if(!['decorate','baking'].includes(this.phase))return;this.phase='delivery';const targetX=this.W/2+(this.progress.served-1)*(this.wide?260:190),targetY=this.wide?726:1190;
  const gift=this.cake||picture(this,this.order.picture,this.clock.x,this.clock.y,170,180,this.work);this.tweens.add({targets:gift,x:targetX,y:targetY-15,scale:.28,duration:1000,ease:'Cubic.inOut',onComplete:()=>{popSparkles(this,targetX,targetY,12);this.progress=serveTownOrder(this.progress);this.save();this.drawOrders();if(this.progress.served===3)this.dayComplete();else this.time.delayedCall(700,()=>this.beginOrder());}});
 }
 dayComplete(){this.phase='finished';this.work?.destroy(true);this.sub.setText(this.place==='bakery'?'The party is ready!':'The whole town is ready!');this.clock=null;this.work=this.add.container(0,0);for(let i=0;i<3;i++){const item=picture(this,this.place==='bakery'?'cupcake':['place_home','ui_train_engine','place_tower'][i],this.W/2+(i-1)*210,this.H*.48,170,195,this.work);this.tweens.add({targets:item,y:item.y-15,duration:600+i*90,yoyo:true,repeat:-1});}text(this,'3 jobs done · You made it happen!',this.W/2,this.H*.66,this.wide?36:28,'#355d65',this.work);const button=panel(this,this.W/2,this.H*.79,370,90,this.work);text(this,'Next day ▶',0,0,36,'#287864',button);button.setSize(370,90).setInteractive({useHandCursor:true}).on('pointerdown',()=>{this.progress=nextTownDay(this.progress);this.save();this.drawOrders();this.beginOrder();});say('You did it! Three jobs done.');}
}
