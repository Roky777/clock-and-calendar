// Activities own their top-level fields. Saving one activity must not erase
// another activity's journey, medals, or the game's menu preferences.
export function mergeGameSave(previous,incoming){
 const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
 return JSON.parse(JSON.stringify({...object(previous),...object(incoming)}));
}
