import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addItemToInventory,
  addSkillXp,
  advanceCalendar,
  advanceCropDay,
  applyPassOutPenalty,
  calculateCombatDamage,
  calculateGiftFondness,
  formatClock,
  getEnergyCost,
  getItemSellPrice,
  getToolAoeOffsets,
  harvestCrop,
  removeItemFromInventory,
  rollFishCatch,
  shouldSpawnRainbow,
} from './rules';

test('calendar rolls over days, seasons, and years correctly', () => {
  assert.deepEqual(advanceCalendar(1, 'Spring', 27), { year: 1, season: 'Spring', day: 28 });
  assert.deepEqual(advanceCalendar(1, 'Spring', 28), { year: 1, season: 'Summer', day: 1 });
  assert.deepEqual(advanceCalendar(1, 'Winter', 28), { year: 2, season: 'Spring', day: 1 });
});

test('rainbow spawns only after stormy weather followed by sunny or dandelion', () => {
  assert.equal(shouldSpawnRainbow('Stormy', 'Sunny'), true);
  assert.equal(shouldSpawnRainbow('Stormy', 'Dandelion'), true);
  assert.equal(shouldSpawnRainbow('Rainy', 'Sunny'), false);
  assert.equal(shouldSpawnRainbow('Stormy', 'Rainy'), false);
});

test('clock formatting renders 12-hour AM/PM cleanly', () => {
  assert.equal(formatClock(6 * 60), '6:00 AM');
  assert.equal(formatClock(12 * 60 + 30), '12:30 PM');
  assert.equal(formatClock(20 * 60 + 5), '8:05 PM');
  assert.equal(formatClock(27 * 60), '3:00 AM');
});

test('multi-harvest Biluochun tea grows in 4d, regrows every 2d up to 5 harvests', () => {
  let crop = { cropId: 'biluochun', daysGrown: 0, stage: 0, harvestsDone: 0, ready: false, fertilized: false };
  // Unwatered pauses growth
  const paused = advanceCropDay(crop, false, 'Spring');
  assert.equal(paused.grew, false);
  assert.equal(paused.crop?.daysGrown, 0);

  // Water for 4 days
  for (let i = 0; i < 4; i++) {
    const res = advanceCropDay(crop, true, 'Spring');
    assert.ok(res.crop);
    crop = res.crop;
  }
  assert.equal(crop.ready, true);

  // Harvest #1 -> regrows
  const h1 = harvestCrop(crop);
  assert.ok(h1.remaining);
  assert.equal(h1.remaining.harvestsDone, 1);
  assert.equal(h1.remaining.ready, false);

  // Regrow takes 2 days
  let regrow = advanceCropDay(h1.remaining, true, 'Spring').crop!;
  assert.equal(regrow.ready, false);
  regrow = advanceCropDay(regrow, true, 'Spring').crop!;
  assert.equal(regrow.ready, true);

  // 5th harvest removes crop
  const finalH = harvestCrop({ ...regrow, harvestsDone: 4 });
  assert.equal(finalH.remaining, null);
});

test('Scale Powder doubles growth speed per watered day', () => {
  const start = { cropId: 'turnip', daysGrown: 0, stage: 0, harvestsDone: 0, ready: false, fertilized: true };
  const day1 = advanceCropDay(start, true, 'Spring');
  assert.equal(day1.crop?.daysGrown, 2);
  const day2 = advanceCropDay(day1.crop!, true, 'Spring');
  assert.equal(day2.crop?.ready, true);
});

test('higher tool tiers reduce vitality cost and expand AoE tiles', () => {
  const starterCost = getEnergyCost('hoe', 0, 1);
  const darkCost = getEnergyCost('hoe', 4, 25);
  assert.ok(darkCost < starterCost);
  assert.equal(getToolAoeOffsets('hoe', 0, 'down').length, 1);
  assert.equal(getToolAoeOffsets('hoe', 1, 'down').length, 2);
  assert.equal(getToolAoeOffsets('hoe', 4, 'down').length, 9);
});

test('NPC gifting applies favorite/like/neutral/dislike and 2x birthday multiplier', () => {
  const fav = calculateGiftFondness('ella', 'strawberry', 'Spring', 1, () => 0.5);
  assert.equal(fav.reaction, 'favorite');
  assert.ok(fav.points >= 86 && fav.points <= 92);

  const favBday = calculateGiftFondness('ella', 'strawberry', 'Spring', 12, () => 0.5);
  assert.equal(favBday.isBirthday, true);
  assert.equal(favBday.points, fav.points * 2);

  const dislike = calculateGiftFondness('ella', 'coal', 'Spring', 1, () => 0.5);
  assert.equal(dislike.points, -10);
});

test('inventory add/remove and quality sell pricing', () => {
  let inv = addItemToInventory([], 'turnip', 3, 0);
  inv = addItemToInventory(inv, 'turnip', 2, 2);
  assert.equal(inv.length, 2);
  assert.ok(getItemSellPrice('turnip', 3) > getItemSellPrice('turnip', 0));
  const after = removeItemFromInventory(inv, 'turnip', 4);
  assert.ok(after);
  assert.equal(after.length, 1);
  assert.equal(after[0].quality, 2);
  assert.equal(after[0].qty, 1);
  assert.equal(removeItemFromInventory(after, 'turnip', 5), null);
});

test('pass-out penalty drops non-weapon bag items', () => {
  const inv = [
    { itemId: 'rusty_blade', qty: 1, quality: 0 as const },
    { itemId: 'wood', qty: 8, quality: 0 as const },
  ];
  const res = applyPassOutPenalty(inv, () => 0);
  assert.equal(res.lostItems.length, 1);
  assert.ok(res.lostItems[0].includes('Wood'));
});

test('combat shield reflects damage and skills level up up to cap 50', () => {
  const shielded = calculateCombatDamage(20, 4, 0, true, () => 0.9);
  assert.equal(shielded.dmg, 0);
  assert.ok(shielded.reflected > 0);

  const normal = calculateCombatDamage(25, 5, 1, false, () => 0.5);
  assert.ok(normal.dmg > 20);
  assert.equal(normal.crit, true);

  const lv = addSkillXp({ level: 1, xp: 0 }, 200);
  assert.equal(lv.leveledUp, true);
  assert.ok(lv.progress.level >= 2);
});

test('bait improves rare fish rolls', () => {
  const withBait = rollFishCatch(5, true, () => 0.15);
  const withoutBait = rollFishCatch(5, false, () => 0.15);
  assert.equal(withBait.fishId, 'fish_king');
  assert.equal(withoutBait.fishId, 'golden_koi');
});
