import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BAG_LIMIT, DAY_TICKS, PACK_TICKS, START_TICK, TICKS_PER_SECOND, SurvivalSession, islandSeed, items, makeIsland,
} from '../src/simulation/session.ts';

const seed = '2026-12-09';

function perform(run, site, id) {
  run.at = site;
  assert.equal(run.begin(site, id), true, id);
  run.step(run.work.option.seconds * TICKS_PER_SECOND);
}

function prepareBeach(run) {
  perform(run, 'wood', 'driftwood');
  perform(run, 'wood', 'driftwood');
  perform(run, 'palms', 'leaves');
  perform(run, 'beach', 'sos');
}

test('the Seoul date controls the schedule and the bag caps unique items and recorded packing time', () => {
  assert.equal(islandSeed(new Date('2026-12-08T15:00:00Z')), seed);
  assert.deepEqual(makeIsland(seed), makeIsland(seed));
  assert.notDeepEqual(makeIsland(seed), makeIsland('2026-12-10'));
  const island = makeIsland(seed);
  for (const [day, search] of island.searches.entries()) {
    const hour = (search % DAY_TICKS) * 24 / DAY_TICKS;
    assert.equal(Math.floor(search / DAY_TICKS), day + 1);
    assert.ok(hour >= 8 && hour <= 17);
  }
  const run = new SurvivalSession(island, ['watch', ...Object.keys(items)], PACK_TICKS + 300);
  assert.equal(BAG_LIMIT, 6);
  assert.equal(run.packed.size, BAG_LIMIT);
  assert.equal(run.totalTicks, PACK_TICKS);
  assert.equal(run.clock, START_TICK);
  assert.equal(run.plane, false);
});

test('the SOS and a timed smoke signal can rescue an empty-bag run', () => {
  const run = new SurvivalSession(makeIsland(seed), [], 20);
  run.exposed = false;
  assert.equal(run.begin('beach', 'sos'), false);
  prepareBeach(run);
  perform(run, 'beach', 'fire');
  assert.equal(run.signal, 2);
  run.step(run.searchAt - run.clock - 1);
  assert.equal(run.ending, null);
  assert.equal(run.plane, false);
  run.step(1);
  assert.equal(run.day, 2);
  assert.equal(run.plane, true);
  perform(run, 'beach', 'smoke');
  assert.equal(run.ending, 'rescue');
  assert.equal(run.signal, 4);
  assert.equal(run.totalTicks, run.tick + 20);
});

test('a packed mirror can replace the fire, with daylight and an existing signal', () => {
  const island = makeIsland(seed);
  island.skies.fill('clear');
  const run = new SurvivalSession(island, ['mirror'], 0);
  run.exposed = false;
  assert.equal(run.begin('beach', 'mirror'), false);
  prepareBeach(run);
  run.step(run.searchAt - run.clock);
  perform(run, 'beach', 'mirror');
  assert.equal(run.ending, 'rescue');
  assert.equal(run.fire, false);
});

test('clean spring water refills a packed bottle and the puddle has a delayed penalty', () => {
  const run = new SurvivalSession(makeIsland(seed), ['bottle'], 0);
  run.step(1000);
  const water = run.stats.water;
  run.useItem('water');
  assert.ok(run.stats.water > water);
  assert.equal(run.canteen, 0);
  perform(run, 'stream', 'fill');
  assert.equal(run.canteen, 1);
  perform(run, 'wreck', 'puddle');
  run.step(44 * TICKS_PER_SECOND);
  assert.equal(run.stats.health, 100);
  run.step(11);
  assert.ok(run.stats.health < 100);
  assert.match(run.notice, /악취/);
  run.step(1100);
  assert.equal(run.ending, 'illness');
});

test('thirst and the day-five storm end the run and freeze the result', () => {
  const dry = new SurvivalSession(makeIsland(seed), [], 0);
  dry.step(3 * DAY_TICKS);
  assert.equal(dry.ending, 'thirst');
  const stranded = new SurvivalSession(makeIsland(seed), ['scarf', 'repellent'], 0);
  stranded.exposed = false;
  perform(stranded, 'wood', 'driftwood');
  perform(stranded, 'beach', 'fire');
  for (let elapsed = 0; elapsed < 4 * DAY_TICKS && !stranded.ending; elapsed += 100) {
    stranded.step(100);
    stranded.stats.water = 100;
    stranded.stats.spirit = 100;
  }
  assert.equal(stranded.ending, 'storm');
  assert.equal(stranded.day, 5);
  const completed = stranded.tick;
  stranded.step(DAY_TICKS);
  assert.equal(stranded.tick, completed);
});

test('bare hands gather one branch per tree and a club must be made with gathered wood', () => {
  const run = new SurvivalSession(makeIsland(seed), [], 0);
  assert.equal(run.hasClub, false);
  assert.equal(run.clubEquipped, false);
  assert.equal(run.makeClub(), false);
  assert.equal(run.useHand(4), 'hit');
  assert.equal(run.useHand(4), null);
  run.step(TICKS_PER_SECOND);
  assert.equal(run.useHand(4), 'gathered');
  assert.equal(run.wood, 2);
  run.step(TICKS_PER_SECOND);
  assert.equal(run.useHand(4), 'swing');
  assert.equal(run.wood, 2);
  assert.equal(run.makeClub(), true);
  assert.equal(run.wood, 0);
  assert.equal(run.clubEquipped, true);
  assert.equal(run.makeClub(), false);
  run.step(TICKS_PER_SECOND);
  assert.equal(run.useHand(5), 'swing');
  assert.equal(run.branchHits(5), 0);
  run.clubEquipped = false;
  run.wood = 7;
  run.step(TICKS_PER_SECOND);
  assert.equal(run.useHand(5), 'hit');
  run.step(TICKS_PER_SECOND);
  assert.equal(run.useHand(5), 'gathered');
  assert.equal(run.wood, 8);
  perform(run, 'beach', 'fire');
  assert.equal(run.wood, 7);
});
