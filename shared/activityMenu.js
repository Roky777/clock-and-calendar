import {ITEM_FRAMES,UI_FRAMES} from '../games/sproutville/src/painted-atlas.js';
import {loadPlayArt} from '../games/my-little-world/src/playArt.js';
const CATALOG={
 'sproutville':{title:'Sproutville',bg:'farm_map_bg',entries:[['grow-a-plant','Grow my garden','flowering-plant'],['arcade:sort','Harvest sorter','harvest'],['seed-tray','Seed catcher','place_seed_tray'],['farm-beds','Garden lab','place_farm_beds'],['crop-field','Harvest time','place_crop_field'],['market-stall','Farm market','place_market_stall']]},
 'clock-calendar':{title:'Clock & Calendar Town',bg:'town_map',entries:[['story','Plan my day','place_home'],['train','Track builders','ui_train_engine'],['home','Story house','place_home'],['tower','Clock tower','place_tower'],['school','Calendar station','place_school'],['bakery','Cupcake bakery','place_bakery']]},
 'my-little-world':{title:'My Little World',bg:'cozy_home_background',entries:[['journey','My healthy day','bike'],['arcade:cook','Picnic kitchen','food_sandwich'],['senses','Memory meadow','eye'],['wash','Bubble splash','soap'],['lunch','Picnic packers','lunchbox'],['day','My adventure','bike']]}
};
const load=src=>new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>resolve(null);i.src=src;});
const fit=(c,i,x,y,w,h)=>{if(!i)return;const s=Math.min(w/i.width,h/i.height);c.drawImage(i,x-i.width*s/2,y-i.height*s/2,i.width*s,i.height*s);};
export async function chooseActivity(slug,assets){
 const def=CATALOG[slug];if(!def)return;const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./activityMenu.css',import.meta.url);document.head.append(style);
 const saved=(await window.lib.getUserGameState())?.state||{};
 let atlas={},bodyArt={};if(slug==='sproutville'){const [items,ui]=await Promise.all(['sv_items','sv_ui'].map(id=>load(assets[id].url)));atlas={items,ui};}if(slug==='my-little-world'){bodyArt=await loadPlayArt(window.lib);bodyArt.food_sandwich=await load(assets.food_sandwich.url);}
 return new Promise(resolve=>{
  const root=document.createElement('section');root.className='activity-menu';root.dataset.game=slug;root.setAttribute('aria-label',def.title+' menu');root.style.backgroundImage=`linear-gradient(#ffffff0a,#ffffff0a),url("${assets[def.bg].url}")`;
  const title=document.createElement('h1');title.textContent=def.title;if(assets.ui_wood_plaque?.url)title.style.backgroundImage=`url("${assets.ui_wood_plaque.url}")`;root.append(title);
  const grid=document.createElement('div');grid.className='activity-cards';
  const choose=async id=>{id=id||(slug==='clock-calendar'&&saved.lastActivity==='arcade:route'?'train':saved.lastActivity)||(slug==='clock-calendar'?'story':slug==='my-little-world'?'journey':'grow-a-plant');await window.lib.saveUserGameState({...saved,lastActivity:id});if(id?.startsWith('arcade:')){window.__ENTRY_ARCADE=id.split(':')[1];id=null;}window.__ENTRY_ACTIVITY=id;window.__ENTRY_PLACE=id;window.__ENTRY_WORLD=id;root.remove();resolve();};
  for(const[id,name,art]of def.entries){
   const button=document.createElement('button');button.className='activity-card';
   if(slug==='clock-calendar'){const img=document.createElement('img');img.alt='';img.src=assets[art]?.url;button.append(img);}
   else{const canvas=document.createElement('canvas');canvas.width=360;canvas.height=250;canvas.className='activity-icon';const c=canvas.getContext('2d');if(slug==='my-little-world')fit(c,bodyArt[art],180,125,230,210);else{const frame=ITEM_FRAMES[art]||UI_FRAMES[art],image=ITEM_FRAMES[art]?atlas.items:atlas.ui;if(frame&&image){const[x,y,w,h]=frame,s=Math.min(270/w,215/h);c.drawImage(image,x,y,w,h,180-w*s/2,125-h*s/2,w*s,h*s);}}button.append(canvas);}
   const label=document.createElement('strong');label.textContent=name;button.append(label);button.onclick=()=>choose(id);grid.append(button);
  }
  root.append(grid);const play=document.createElement('button');play.className='activity-continue';play.textContent='Continue playing ▶';play.onclick=()=>choose(null);root.append(play);document.body.append(root);
 });
}
