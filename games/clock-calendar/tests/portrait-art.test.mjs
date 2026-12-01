import assert from 'node:assert/strict';
import {access,readFile} from 'node:fs/promises';
import test from 'node:test';
import {DAYS_OUT,PLACES} from '../src/portrait-plan.js';
import {artURL,installArt,townView} from '../src/portrait-view.js';

test('portrait art works with a cached classic asset manifest',async()=>{
  const manifest=JSON.parse(await readFile(new URL('../asset_map.json',import.meta.url),'utf8'));
  const classic=Object.fromEntries(Object.entries(manifest).filter(([id])=>!id.startsWith('portrait_')));
  installArt(classic);
  const ids=new Set(['portrait_town','portrait_dial','portrait_station_deck','portrait_calendar_desk',
    ...DAYS_OUT.map(day=>day.art),...Object.values(PLACES).map(place=>place.background)]);
  for(const id of ids){
    const url=new URL(artURL(id));
    assert.match(url.pathname,/\/portrait-assets\/[^/]+\.webp$/);
    await access(url);
  }
  const menu=townView({checkpoints:{},scores:{}},'days',false);
  assert.match(menu,/clock-square\.webp/);
  assert.equal([...menu.matchAll(/class="trip-art"/g)].length,3);
  assert.equal(artURL('place_tower'),classic.place_tower.url);
});
