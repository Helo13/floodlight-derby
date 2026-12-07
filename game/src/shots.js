// The screenshot scenes behind ?shot=title|play|goal|end. Each one stages a
// real world state through world.stage() and paints it with the real
// renderer, so the frame is what the game itself looks like — the same
// seed always gives the same frame.
export function stageShot(name, world) {
  return world.stage(name);
}
