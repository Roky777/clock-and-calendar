export const GAMES = [
  {id:'animal-mayhem',name:'Animal Mayhem',subtitle:'Animal Safari',tag:'Animals & their world',rule:'Listen, find the animal, and explore its habitat.',note:'Follow calls through the farm, pond, and woodland to fill your field guide.',color:'wild',background:'farm_background',characters:['animal_cow','animal_pig','animal_bunny']},
  {id:'sproutville',name:'Sproutville',subtitle:'Plant & Farm Lab',tag:'Grow something lovely',rule:'Look at the picture. Choose what your plant needs.',note:'Discover seeds, care for plants, and watch a little garden grow.',color:'sprout',background:'garden_beds_bg',characters:[]},
  {id:'clock-calendar',name:'Clock & Calendar Town',subtitle:'A little time adventure',tag:'Time, days & little routines',rule:'Plan your day and get there on time.',note:'Put a day in order, set clocks, catch a train, and bake for a party.',color:'clock',background:'town_map',characters:['clock_case','cupcake'],entry:'./src/portrait-game.js'},
  {id:'my-little-world',name:'My Little World',subtitle:'Body & Healthy Habits',tag:'Small habits, happy days',rule:'Look, remember, and match the picture friends.',note:'Explore your senses, wash hands, pack a picnic, and plan a happy day.',color:'body',background:'kitchen_background',characters:['lunchbox_open','food_apple','toothbrush']},
  {id:'measure-compare',name:'Measure & Compare',subtitle:'Build, Balance & Pour',tag:'Maths in the market square',rule:'Look at the pictures and use your tools.',note:'Fit a ramp, balance a parcel, and fill a juice order.',color:'sprout',background:'cover',characters:[],entry:'./src/game.js'},
  {id:'moon-postcard',name:'Moon Postcard',subtitle:'Space Explorers',tag:'Moon & planets',rule:'Build your rocket and bring your photos home.',note:'Build a rocket, explore the Moon, and photograph Mars, Jupiter, and Saturn.',color:'moon',background:'moon-map',characters:['explorer-idle'],entry:'./src/game.js'},
  {id:'earth-care-rangers',name:'Earth Care Rangers',subtitle:'Park Patrol',tag:'Care for shared spaces',rule:'Spot the litter, sort it, and help the park.',note:'Water a garden, save water at the picnic patch, and give a nesting bird some space.',color:'sprout',background:'park-panorama',characters:['ranger-idle'],entry:'./src/game.js'},
];

export async function gameAssets(game) {
  const base = new URL(`../games/${game.id}/`, import.meta.url);
  const response = await fetch(new URL('asset_map.json', base));
  if (!response.ok) throw Error('Game artwork missing');
  const assets = await response.json();
  return id => assets[id]?.url ? new URL(assets[id].url, base).href : null;
}
