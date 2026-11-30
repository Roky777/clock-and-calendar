import{navigationRoute}from './navigationLogic.js';
import{getNavigation,rememberNavigation,completeNavigation}from './gameStore.js';
import {createTrainBoard,stationPlan,rotateRail,traceTrain,solutionForStation,firstRouteHint,trainMotion,pointOnMotion,ports} from './trainLogic.js';
import {createRailTextures,addRailSprite,railKey,routePreview} from './trainArt.js';
import {FONT,preloadUiAssets,transitionTo,popSparkles} from './uiArt.js';
import {picture,text,numberedToken,arrow,iconButton,tick} from './pictureArt.js';
import {makeCharacter} from './characterRig.js';
import {getTrainProgress,saveTrainSession,flushTrainProgress,recordTrainWin,makeMapButton,makeSoundToggleButton,earnStars} from './gameStore.js';
import {say,stopNarration} from './narration.js';
import {sfx,unlockAudio} from './audio.js';
import {DAYS} from './pictureLogic.js';
const SIZE=112,X=136,Y=430;
const pos=i=>({x:X+i%5*SIZE,y:Y+Math.floor(i/5)*SIZE});
export class TrainRouteScene extends Phaser.Scene{
 constructor(){super('TrainRoute');}
 init(data={}){this.config=data.config||{};this.mode=data.mode||'play';this.mission=Number.isInteger(data.mission)?Math.max(0,Math.min(5,data.mission)):getTrainProgress().lastMission;}
 preload(){preloadUiAssets(this);if(!this.textures.exists('ticky')){const a=window.lib?.getAsset?.('ticky_pop');if(a?.url)this.load.image('ticky',a.url);}}
 create(){
  createRailTextures(this);this.add.image(360,640,this.textures.exists('train_meadow')?'train_meadow':'town_map').setDisplaySize(720,1280);
  if(window.__CLOCK_TRACKS)iconButton(this,62,58,null,()=>location.assign('./'),{size:104,kind:'next'}).setAngle(180);
  else makeMapButton(this,this.config,this.mode);
  makeSoundToggleButton(this,this.mode);this.hintButton=iconButton(this,546,58,null,()=>this.hint(),{size:104,kind:'help'});
  this.stageButton=this.add.container(320,58).setDepth(80);text(this,'Day Train',-45,0,30,'#244454',this.stageButton);const grid=this.add.graphics();grid.fillStyle(0x458d98);for(let r=0;r<2;r++)for(let c=0;c<3;c++)grid.fillRoundedRect(77+c*12,-11+r*13,9,9,2);this.stageButton.add(grid);grid.setVisible(false);this.stageButton.setSize(290,104);
  this.guide=makeCharacter(this,'ticky',105,226,105,116,{depth:12});this.events.once('shutdown',()=>{this.stopMotion();if(this.phase!=='win'&&this.phase!=='picker')this.saveActive();flushTrainProgress();stopNarration();});
  this.beginMission(this.mission);
 }
 stopMotion(){this.motionTween?.stop();this.steamTimer?.remove();this.hintTween?.stop();this.returnDelay?.remove();}
 clearBody(){this.stopMotion();this.layer?.destroy(true);this.layer=this.add.container(0,0).setDepth(15);this.overlay?.destroy(true);this.overlay=this.add.container(0,0).setDepth(25);this.trainLayer?.destroy(true);this.trainLayer=this.add.container(0,0).setDepth(40);}
 beginMission(mission){
  this.clearBody();this.mission=mission;if(this.mode!=='edit')rememberNavigation('train:'+mission);const progress=getTrainProgress(),saved=progress.sessions[mission],seed=saved?.seed??progress.clears[mission]*17+mission*31;
  this.board=createTrainBoard(mission,seed);this.delivered=saved?.delivered||0;if(saved)this.board.cells.forEach((cell,i)=>{if(!cell.fixed){const count=cell.kind==='I'?2:cell.kind==='L'?4:3;cell.rotation=saved.rotations[i]%count;}});
  this.attempts=0;this.phase='plan';this.tileViews=[];this.stationViews=[];this.goal=stationPlan(this.board,this.delivered);this.motion=null;this.distance=0;
  const ground=this.add.graphics();ground.lineStyle(4,0x7a9988,.24);ground.lineBetween(0,Y+2*SIZE,X-SIZE/2,Y+2*SIZE);this.layer.add(ground);
  for(const cell of this.board.cells){const p=pos(cell.index);if(cell.kind==='empty'){if(cell.obstacle)picture(this,cell.obstacle==='tree'?'train_tree':'train_rocks',p.x,p.y,cell.obstacle==='tree'?65:48,cell.obstacle==='tree'?72:43,this.layer).setAlpha(.9);continue;}
   if(cell.kind==='station'){this.buildStation(cell,p);continue;}
   const c=this.add.container(p.x,p.y);this.layer.add(c);const art=addRailSprite(this,cell,0,0,112,c);c.art=art;c.cell=cell;c.setSize(108,108);this.tileViews[cell.index]=c;
   if(!cell.fixed&&this.mode!=='edit')c.setInteractive({useHandCursor:true}).on('pointerdown',()=>this.turn(cell.index));
  }
  this.carriage=picture(this,'train_carriage',42,Y+2*SIZE,52,72,this.trainLayer).setAngle(90);this.cargo=this.add.container(42,Y+2*SIZE);this.trainLayer.add(this.cargo);this.train=picture(this,'train_engine',X,Y+2*SIZE,68,96,this.trainLayer).setAngle(90);
  this.control=this.add.container(360,1110).setDepth(80);this.controlInk=this.add.graphics();this.control.add(this.controlInk);this.control.setSize(124,124);this.layer.add(this.control);if(this.mode!=='edit')this.control.setInteractive({useHandCursor:true}).on('pointerdown',()=>this.activateControl());
  this.status=text(this,'',360,1010,25,'#355d66',this.layer);this.drawGoal();this.drawControl();this.drawCargo();this.saveActive();
  if(this.mode!=='edit')this.time.delayedCall(650,()=>{if(this.phase==='plan')this.hint();});
 }
 buildStation(cell,p){const c=this.add.container(p.x,p.y);this.layer.add(c);const rail=this.add.graphics();rail.lineStyle(8,0x4c655b).lineBetween(-56,-7,-17,-7).lineBetween(-56,7,-17,7);rail.lineStyle(3,0xe4ddc3).lineBetween(-56,-7,-17,-7).lineBetween(-56,7,-17,7);c.add(rail);picture(this,['train_station_red','train_station_blue','train_station_gold'][cell.station],16,-5,91,104,c);c.station=cell.station;c.setSize(112,216);c.marker=this.add.container(0,-76);c.add(c.marker);if(this.mode!=='edit')c.setInteractive({useHandCursor:true}).on('pointerdown',()=>{say(DAYS[this.goal.labels[cell.station]]);this.tweens.add({targets:c.marker,scale:1.08,duration:150,yoyo:true});});this.stationViews.push(c);}
 drawGoal(){
  this.goalLayer?.destroy(true);this.goalLayer=this.add.container(0,0);this.layer.add(this.goalLayer);this.goal=stationPlan(this.board,this.delivered);
  const total=this.goal.total;for(let i=0;i<total;i++){const g=this.add.graphics();g.fillStyle(i<this.delivered?0x4f9f7e:0xffffff).fillCircle(350+(i-(total-1)/2)*30,135,8);g.lineStyle(2,0x527d77).strokeCircle(350+(i-(total-1)/2)*30,135,8);this.goalLayer.add(g);}
  text(this,this.goal.step<0?'Find the day before':'Find the next day',415,178,22,'#355d66',this.goalLayer);
  const explicit=this.mission<3,currentX=this.goal.step<0?465:300,targetX=this.goal.step<0?300:465;
  numberedToken(this,currentX,258,this.goal.current+1,DAYS[this.goal.current],this.goalLayer,94);
  if(explicit)numberedToken(this,targetX,258,this.goal.target+1,DAYS[this.goal.target],this.goalLayer,94);else{picture(this,'symbol_calendar',targetX,258,94,104,this.goalLayer);text(this,'?',targetX,273,42,'#b28a37',this.goalLayer);}
  arrow(this,383,258,33,this.goalLayer);
  for(const s of this.stationViews){s.marker.removeAll(true);numberedToken(this,0,0,this.goal.labels[s.station]+1,DAYS[this.goal.labels[s.station]],s.marker,68);}
  this.drawCargo();say('Turn the tracks. Take the train to '+DAYS[this.goal.target]+'. Then tap play.');
 }
 drawCargo(){if(!this.cargo)return;this.cargo.removeAll(true);for(let i=0;i<this.delivered;i++){const g=this.add.graphics();g.fillStyle([0xf7c466,0x76c8c4,0xe7a7ad][i]).fillCircle(-13+i*13,0,7);g.lineStyle(1,0x48615a).strokeCircle(-13+i*13,0,7);this.cargo.add(g);}}
 drawControl(){if(!this.controlInk)return;const g=this.controlInk;g.clear();g.fillStyle(this.phase==='return'?0xe0e9dc:0xfffcf0).fillCircle(0,0,54);g.lineStyle(3,0x355750).strokeCircle(0,0,54);g.fillStyle(0x198f9a);if(this.phase==='running')g.fillRoundedRect(-17,-17,34,34,5);else if(this.phase==='win'){g.fillTriangle(-18,-21,-18,21,10,0);g.fillTriangle(5,-21,5,21,31,0);}else g.fillTriangle(-15,-25,-15,25,28,0);}
 turn(index){if(this.phase==='running'||this.phase==='blocked'){this.cancelRun(()=>this.turn(index));return;}if(this.phase!=='plan')return;const c=this.board.cells[index],view=this.tileViews[index];if(!rotateRail(this.board,index)||!view)return;this.hintTween?.stop();this.hintOverlay?.destroy();this.hintHand?.destroy();sfx.snap();if(c.kind==='switch'){view.art.setTexture(railKey(c));this.tweens.add({targets:view,scale:1.05,duration:100,yoyo:true});}else{view.railTween?.stop();const from=view.art.angle,period=c.kind==='I'?180:360,delta=((c.rotation*90-from)%period+period)%period;view.railTween=this.tweens.add({targets:view.art,angle:from+delta,duration:150,ease:'Sine.out'});}this.status.setText('');this.saveActive();}
 saveActive(){if(!this.board||this.phase==='win'||this.phase==='picker')return;saveTrainSession(this.mission,{seed:this.board.seed,rotations:this.board.cells.map(c=>c.rotation),delivered:this.delivered});}
 activateControl(){unlockAudio();if(this.phase==='plan')this.launch();else if(this.phase==='running'||this.phase==='blocked')this.cancelRun();else if(this.phase==='win'){if(this.mission===5){if(window.__CLOCK_TRACKS)location.assign('./');else transitionTo(this,'TownMap',{config:this.config,mode:this.mode});}else{const route=navigationRoute(getNavigation(),this.config,this.mode);transitionTo(this,route.scene,route.data);}}}
 positionTrain(distance){if(!this.motion||!this.train?.active)return;const front=pointOnMotion(this.motion,distance),rear=pointOnMotion(this.motion,distance-94);this.train.setPosition(front.x,front.y).setAngle(front.angle);this.carriage.setPosition(rear.x,rear.y).setAngle(rear.angle);this.cargo.setPosition(rear.x,rear.y).setAngle(rear.angle);this.distance=distance;}
 launch(){
  if(this.phase!=='plan')return;this.phase='running';this.hintTween?.stop();this.hintOverlay?.destroy();this.hintHand?.destroy();this.status.setText('');this.drawControl();this.lastTrace=traceTrain(this.board);this.motion=trainMotion(this.lastTrace,{size:SIZE,x:X,y:Y});this.distance=0;sfx.press();
  const proxy={distance:0};this.steamTimer?.remove();this.steamTimer=this.time.addEvent({delay:180,loop:true,callback:()=>{if(this.phase!=='running'||!this.train?.active)return;const puff=this.add.circle(this.train.x-5,this.train.y,4,0xfffdf0,.65);this.trainLayer.add(puff);this.tweens.add({targets:puff,y:puff.y-18,alpha:0,scale:2,duration:470,onComplete:()=>puff.destroy()});}});
  this.motionTween=this.tweens.add({targets:proxy,distance:this.motion.length,duration:Math.max(450,this.motion.length/235*1000),ease:'Linear',onUpdate:()=>this.positionTrain(proxy.distance),onComplete:()=>this.arrive()});
 }
 arrive(){
  this.steamTimer?.remove();if(this.lastTrace.type==='station'&&this.lastTrace.station===this.goal.goal){this.delivered++;this.guide.happy();sfx.ding();const station=this.stationViews.find(s=>s.station===this.lastTrace.station);popSparkles(this,station.x,station.y-30,7);this.drawCargo();if(this.delivered>=this.goal.total){this.win();return;}this.saveActive();this.phase='blocked';this.status.setText('All aboard!');say('All aboard! Let us get the next day.');this.returnDelay=this.time.delayedCall(800,()=>this.returnToStart());}
  else{this.attempts++;this.phase='blocked';sfx.boop();this.guide.landReact(false);this.status.setText(this.lastTrace.type==='station'?'Try another station':'Fix the track');say(this.lastTrace.type==='station'?'That is a different day. Let us try another route.':'The tracks do not join yet. Turn a piece and try again.');this.highlightProblem();this.returnDelay=this.time.delayedCall(750,()=>this.returnToStart());}
  this.drawControl();
 }
 returnToStart(after){
  if(!this.motion){this.phase='plan';this.drawControl();after?.();return;}this.motionTween?.stop();this.steamTimer?.remove();this.returnDelay?.remove();this.phase='return';this.drawControl();const proxy={distance:this.distance};this.motionTween=this.tweens.add({targets:proxy,distance:0,duration:Math.max(260,this.distance/370*1000),ease:'Sine.inOut',onUpdate:()=>this.positionTrain(proxy.distance),onComplete:()=>{this.phase='plan';this.drawGoal();this.drawControl();this.saveActive();after?.();if(this.attempts>=2)this.hint();}});
 }
 cancelRun(after){if(!['running','blocked'].includes(this.phase))return;this.returnToStart(after);}
 highlightProblem(){let index=this.lastTrace.fault;if(this.lastTrace.type==='station')index=null;if(index!==null&&this.tileViews[index]&&!this.board.cells[index].fixed){const p=pos(index),g=this.add.graphics();g.lineStyle(5,0xe4ae52,.85).strokeCircle(p.x,p.y,45);this.overlay.add(g);this.tweens.add({targets:g,alpha:.2,duration:380,yoyo:true,repeat:2,onComplete:()=>g.destroy()});}else{const s=this.stationViews.find(v=>v.station===this.goal.goal);if(s)this.tweens.add({targets:s.marker,scale:1.14,duration:380,yoyo:true,repeat:1});}}
 hint(){
  if(this.phase==='picker'){say('Choose any track to play.');return;}if(this.phase==='win')return;if(!['plan','blocked'].includes(this.phase))return;
  say('Turn the tracks to reach '+DAYS[this.goal.target]+'. Then tap play.');const step=firstRouteHint(this.board,this.goal.goal);this.hintTween?.stop();this.hintOverlay?.destroy();this.hintHand?.destroy();
  if(!step){this.tweens.add({targets:this.control,scale:1.1,duration:350,yoyo:true,repeat:1});return;}
  const p=pos(step.index),cell={...this.board.cells[step.index],rotation:step.rotation},ghost=addRailSprite(this,cell,p.x,p.y,112,this.overlay);ghost.setTint(0xffdf75).setAlpha(.6);this.hintOverlay=ghost;this.hintTween=this.tweens.add({targets:ghost,alpha:.18,duration:550,yoyo:true,repeat:2,onComplete:()=>ghost.destroy()});const hand=picture(this,'point_hand',p.x+27,p.y+28,60,60,this.overlay).setAlpha(.85);this.hintHand=hand;this.tweens.add({targets:hand,y:hand.y+9,duration:380,yoyo:true,repeat:2,onComplete:()=>hand.destroy()});
 }
 win(){this.phase='win';recordTrainWin(this.mission);completeNavigation('train:'+this.mission);earnStars('school',this.attempts<2?3:2);this.goalLayer.removeAll(true);tick(this,400,235,73,this.goalLayer);text(this,'You made the route!',415,178,23,'#355d66',this.goalLayer);this.status.setText('All aboard!');this.drawControl();this.control.disableInteractive().setVisible(false);say('You made the route! All aboard!');if(this.mode!=='edit')this.time.delayedCall(2400,()=>{const route=navigationRoute(getNavigation(),this.config,this.mode);transitionTo(this,route.scene,route.data);});}
 openPicker(){
  if(this.phase!=='win'&&this.phase!=='picker')this.saveActive();flushTrainProgress();this.clearBody();this.phase='picker';text(this,'Choose a track',405,206,28,'#355d66',this.layer);const progress=getTrainProgress();this.missionCards=[];
  for(let m=0;m<6;m++){const x=m%2?510:210,y=420+Math.floor(m/2)*270,c=this.add.container(x,y);this.layer.add(c);const g=this.add.graphics();g.fillStyle(0xfffdf0).fillRoundedRect(-132,-108,264,216,24);g.lineStyle(3,0x479b9e).strokeRoundedRect(-132,-108,264,216,24);c.add(g);routePreview(this,m,0,0,1,c);text(this,m+1,-101,-75,29,'#4d7d83',c);if(progress.clears[m])tick(this,100,-75,29,c);c.setSize(264,216);this.missionCards.push(c);if(this.mode!=='edit')c.setInteractive({useHandCursor:true}).on('pointerdown',()=>this.beginMission(m));}
  say('Choose any track.');
 }
}
