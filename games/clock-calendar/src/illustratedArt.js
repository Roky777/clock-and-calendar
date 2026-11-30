// Illustrated production assets; sprites are extracted from shared atlases once.
const SOURCES = ['illustrated_buildings_v2','illustrated_rooms_v4','illustrated_routines_v2','illustrated_ui_v2','illustrated_map_v3','illustrated_props_v2','illustrated_school_v2','illustrated_symbols_v4','illustrated_train_toys','illustrated_train_meadow'];
export function preloadIllustratedArt(scene) {
  for (const id of SOURCES) {
    if (scene.textures.exists(id)||scene.textures.__illustratedSourceDone?.has(id)) continue;
    let asset;try { asset=window.lib?.getAsset?.(id); } catch {}
    if(asset?.url) scene.load.image(id,asset.url);
  }
  installIllustratedArt(scene);
  scene.load.once('complete',()=>installIllustratedArt(scene));
}
function extract(scene,source,id,col,row,cols,rows,{trim=true}={}) {
  const manager=scene.textures;if(!manager.exists(source))return;
  const mark=source+':'+id;
  manager.__illustratedKeys ||= new Set();if(manager.__illustratedKeys.has(mark))return;
  const image=manager.get(source).getSourceImage();
  const x0=Math.round(col*image.width/cols),y0=Math.round(row*image.height/rows);
  const w=Math.round((col+1)*image.width/cols)-x0,h=Math.round((row+1)*image.height/rows)-y0;
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,x0,y0,w,h,0,0,w,h);
  let left=0,top=0,right=w-1,bottom=h-1;
  if(trim){
    const px=ctx.getImageData(0,0,w,h).data;left=w;top=h;right=bottom=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(px[(y*w+x)*4+3]>120){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
    left=Math.max(0,left-3);top=Math.max(0,top-3);right=Math.min(w-1,right+3);bottom=Math.min(h-1,bottom+3);
  }
  if(manager.exists(id))manager.remove(id);
  const t=manager.createCanvas(id,right-left+1,bottom-top+1);
  t.getContext().drawImage(canvas,left,top,right-left+1,bottom-top+1,0,0,right-left+1,bottom-top+1);t.refresh();manager.__illustratedKeys.add(mark);
}
export function installIllustratedArt(scene) {
  ['place_home','place_tower','place_school','place_bakery'].forEach((id,i)=>extract(scene,SOURCES[0],id,i%2,Math.floor(i/2),2,2));
  ['home_bg','tower_bg','school_bg','bakery_bg'].forEach((id,i)=>extract(scene,SOURCES[1],id,i%2,Math.floor(i/2),2,2,{trim:false}));
  ['routine_wake','routine_dress','routine_breakfast','routine_brush','routine_bath','routine_sleep','routine_dinner','routine_school','routine_socks','routine_shoes','day_sun','night_moon'].forEach((id,i)=>extract(scene,SOURCES[2],id,i%4,Math.floor(i/4),4,3));
  ['ui_action_green'].forEach((id,i)=>extract(scene,SOURCES[3],id,i%2,Math.floor(i/2),2,2));
  ['ui_train_car','ui_wicker_basket','ui_clean_card'].forEach((id,i)=>extract(scene,SOURCES[6],id,i%2,Math.floor(i/2),2,2));
  ['symbol_book','symbol_art','symbol_science','symbol_maths','symbol_snack','symbol_hourglass','symbol_calendar','symbol_replay'].forEach((id,i)=>extract(scene,SOURCES[7],id,i%4,Math.floor(i/4),4,2));
  ['town_map'].forEach(id=>extract(scene,SOURCES[4],id,0,0,1,1,{trim:false}));
  ['pink_oven','cupcake','blueberries','candy_flower','sugar_stars','point_hand','clock_case','ui_train_engine'].forEach((id,i)=>extract(scene,SOURCES[5],id,i%4,Math.floor(i/4),4,2));
  ['train_engine','train_carriage','train_station_red','train_station_blue','train_station_gold','train_tree','train_rocks','train_bridge'].forEach((id,i)=>extract(scene,SOURCES[8],id,i%4,Math.floor(i/4),4,2));
  extract(scene,SOURCES[9],'train_meadow',0,0,1,1,{trim:false});
  scene.textures.__illustratedSourceDone ||= new Set();for(const source of SOURCES){if(scene.textures.exists(source)){scene.textures.__illustratedSourceDone.add(source);scene.textures.remove(source);}}
}
export function fitIllustration(image,w,h) {
  const source=image.texture.getSourceImage(),scale=Math.min(w/source.width,h/source.height);
  return image.setDisplaySize(source.width*scale,source.height*scale);
}
// Nine-slicing keeps illustrated contours and corner details crisp at different sizes.
export function illustratedPanel(scene,key,x,y,w,h) {
  if(!scene.textures.exists(key))return null;
  const frame=scene.textures.getFrame(key);
  if(key==='ui_action_green'||key==='ui_action_blue'||key==='ui_speech_bubble'){const scale=h/frame.height,cap=Math.round(frame.height*.53);return scene.add.nineslice(x,y,key,null,w/scale,frame.height,cap,cap,0,0).setScale(scale);}
  const edge=Math.round(Math.min(frame.width,frame.height)*.20);
  const scale=Math.min(1,w/frame.width,h/frame.height);
  return scene.add.nineslice(x,y,key,null,w/scale,h/scale,edge,edge,edge,edge).setScale(scale);
}
