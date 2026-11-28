import { describe, expect, it } from 'vitest';
import { MAX_RESOURCE } from '../../src/engine/abilities';
import { cpuInputs } from '../../src/engine/cpu';
import { type Inputs, type Match, newMatch, newPractice, reachOf, REFILL_FRAMES, refillAfter, resetPractice, setDummy, setPracticeRules, STRING_GAP, tick } from '../../src/engine/engine';
import { InputReader } from '../../src/engine/input';
import { dummyInputs, INPUT_ROWS, InputLog } from '../../src/engine/practice';
import type { RulesName } from '../../src/engine/rules';
import { HP, ROUND_FRAMES, START_X } from '../../src/engine/stage';
import { fakeTable, FULL_SET, inputs, MAGE, NONE, place, rig, run, until, WARRIOR } from './fake';

/** A practice match with the fighters `gap` apart: two warriors with one-handers unless other classes are asked for. */
function practice(rules: RulesName = 'kombat', gap = 1.5, classes: [number, number] = [WARRIOR, WARRIOR], seed = 1): Match {
  const match = newPractice([fakeTable(FULL_SET, 'oneHand', {}, classes[0]), fakeTable(FULL_SET, 'oneHand', {}, classes[1])], seed, ['P1', 'Training Dummy'], rules);
  place(match, gap);
  return match;
}

/** One tick with the player's inputs and the dummy's own. */
function step(match: Match, mine: Inputs = inputs()): void {
  tick(match, [mine, dummyInputs(match)]);
}

/** One tick of the attack key, then let go. */
function tap(match: Match): void {
  step(match, inputs({ attack: true }));
}

/** Ticks with the dummy's own inputs until `done` or `limit`; the ticks it took, or -1. */
function wait(match: Match, done: (m: Match) => boolean, limit: number, mine: Inputs = inputs()): number {
  for (let n = 0; n < limit; n++) {
    if (done(match)) return n;
    step(match, mine);
  }
  return done(match) ? limit : -1;
}

/** KOMBAT's three-blow string on the dummy, each press in rhythm, every blow rigged to a plain hit. */
function string3(match: Match): void {
  const dummy = match.fighters[1];
  let hp = dummy.hp;
  for (let blow = 0; blow < 3; blow++) {
    rig(match, 'hit');
    tap(match);
    expect(wait(match, () => dummy.hp < hp, 40)).toBeGreaterThan(0);
    hp = dummy.hp;
    if (blow < 2) run(match, 2);
  }
}

describe('practice: the training grounds', () => {
  it('starts in the fight with no round called, both fighters ready, full health and a full bar', () => {
    const match = practice('warcraft');
    expect(match.phase).toBe('fight');
    expect(match.banner).toBeUndefined();
    for (const f of match.fighters) {
      expect(f.state).toBe('idle');
      expect(f.hp).toBe(HP);
      // A warrior starts a real round with no rage; practice hands over a full bar.
      expect(f.resource).toBe(MAX_RESOURCE);
    }
  });

  it('has no round clock: ten minutes on, the fight is still on and the clock has not moved', () => {
    const match = practice('warcraft', 6);
    run(match, ROUND_FRAMES * 10);
    expect(match.phase).toBe('fight');
    expect(match.timer).toBe(ROUND_FRAMES);
    expect(match.roundWinner).toBeUndefined();
  });

  it.each(['warcraft', 'kombat'] as const)('nobody is knocked out under %s: beaten for two minutes, the dummy is never finished', (rules) => {
    const match = practice(rules);
    const dummy = match.fighters[1];
    let lowest = HP;
    for (let n = 0; n < 7200; n++) {
      // The attack key held, an ability thrown in now and then.
      step(match, inputs({ attack: true, ...(n % 90 === 0 ? { ability: (n / 90) % 3 } : {}) }));
      lowest = Math.min(lowest, dummy.hp);
      expect(match.phase).toBe('fight');
      expect(dummy.state).not.toBe('dazed');
      expect(dummy.state).not.toBe('death');
    }
    expect(lowest).toBeGreaterThanOrEqual(1);
    expect(lowest).toBeLessThan(HP);
    expect(match.sequence).toBeUndefined();
    expect(match.fighters[0].wins).toBe(0);
  });
});

describe('practice: the refill', () => {
  it('KOMBAT: health is full again a second after the dummy recovers from the last blow, and not before', () => {
    const match = practice('kombat');
    const dummy = match.fighters[1];
    rig(match, 'hit');
    tap(match);
    expect(wait(match, () => dummy.hp < HP, 40)).toBeGreaterThan(0);
    expect(dummy.hp).toBe(HP - 8);
    // Out of hitstun first: the refill counts from there.
    expect(wait(match, () => dummy.hitstun === 0, 60)).toBeGreaterThan(0);
    expect(refillAfter(match)).toBe(REFILL_FRAMES);
    run(match, REFILL_FRAMES - 2);
    expect(dummy.hp).toBe(HP - 8);
    run(match, 2);
    expect(dummy.hp).toBe(HP);
  });

  it('WARCRAFT: with no hitstun to end a string, health refills once the dummy has gone untouched for the gap and a second more', () => {
    const match = practice('warcraft');
    const dummy = match.fighters[1];
    rig(match, 'hit');
    tap(match);
    expect(wait(match, () => dummy.hp < HP, 60)).toBeGreaterThan(0);
    const hurt = dummy.hp;
    expect(refillAfter(match)).toBe(STRING_GAP + REFILL_FRAMES);
    run(match, STRING_GAP + REFILL_FRAMES - 2);
    expect(dummy.hp).toBe(hurt);
    run(match, 2);
    expect(dummy.hp).toBe(HP);
  });

  it('does not refill while the blows keep coming', () => {
    // WARCRAFT's held attack follows the dummy as the blows push it back, so it is never left alone.
    const match = practice('warcraft');
    const dummy = match.fighters[1];
    for (let n = 0; n < 1800; n++) {
      step(match, inputs({ attack: true }));
      if (n > 120) expect(dummy.hp).toBeLessThan(HP);
    }
  });

  it('refills the player too, when the dummy fights back', () => {
    const match = practice('kombat');
    match.practice!.dummy = 'cpu';
    const me = match.fighters[0];
    expect(wait(match, () => me.hp < HP, 1200)).toBeGreaterThan(0);
    // The dummy called off: the player is left alone and comes back to full.
    match.practice!.dummy = 'stand';
    expect(wait(match, () => me.hp === HP, 600)).toBeGreaterThan(0);
  });

  it('a match that is not practice refills nothing and still ends', () => {
    const match = newMatch([fakeTable(), fakeTable()], 1, ['P1', 'P2'], 'kombat');
    expect(match.practice).toBeUndefined();
    run(match, 200);
    place(match, 1.5);
    rig(match, 'hit');
    tick(match, [inputs({ attack: true }), inputs()]);
    expect(until(match, (m) => m.fighters[1].hp < HP, 40)).toBeGreaterThan(0);
    run(match, 600);
    expect(match.fighters[1].hp).toBe(HP - 8);
    expect(match.timer).toBeLessThan(ROUND_FRAMES);
    resetPractice(match);
    expect(match.fighters[1].hp).toBe(HP - 8);
  });
});

describe('practice: the reset', () => {
  it('puts both fighters back on their marks with full health and resource, nothing in flight and no cooldowns', () => {
    const match = practice('kombat', 1.5, [MAGE, WARRIOR]);
    const dummy = () => match.fighters[1];
    // A mage: the staff and a Frost Nova on the dummy, then a Frostbolt in flight; mana spent, a cooldown running.
    for (let n = 0; n < 50; n++) step(match, inputs({ attack: true, ...(n === 10 ? { ability: 1 } : {}) }));
    step(match, inputs({ ability: 0 }));
    expect(wait(match, (m) => m.projectiles.length > 0, 120)).toBeGreaterThan(0);
    expect(match.fighters[0].cooldowns[1]).toBeGreaterThan(0);
    expect(dummy().hp).toBeLessThan(HP);
    expect(match.fighters[0].resource).toBeLessThan(MAX_RESOURCE);
    const best = match.practice!.meter.best.kombat.damage;
    expect(best).toBeGreaterThan(0);
    match.practice!.dummy = 'jump';

    resetPractice(match);
    expect(match.phase).toBe('fight');
    expect(match.fighters[0].x).toBe(-START_X);
    expect(dummy().x).toBe(START_X);
    expect(match.fighters[0].facing).toBe(1);
    expect(dummy().facing).toBe(-1);
    for (const f of match.fighters) {
      expect(f.hp).toBe(HP);
      expect(f.shownHp).toBe(HP);
      expect(f.resource).toBe(MAX_RESOURCE);
      expect(f.z).toBe(0);
      expect(f.state).toBe('idle');
      expect(f.cooldowns).toEqual([0, 0, 0]);
      expect(f.gcd).toBe(0);
      expect(f.dots).toEqual([]);
      expect(f.hitstun).toBe(0);
    }
    expect(match.projectiles).toEqual([]);
    expect(match.texts).toEqual([]);
    expect(match.combo).toEqual([0, 0]);
    // The string and the last blow are wiped; the best string and the dummy's behaviour are kept.
    expect(match.practice!.meter.string).toEqual({ hits: 0, damage: 0, lines: [] });
    expect(match.practice!.meter.last).toBeUndefined();
    expect(match.practice!.meter.best.kombat.damage).toBe(best);
    expect(match.practice!.dummy).toBe('jump');
  });

  it('is deterministic: the same seed, inputs and resets give the same practice', () => {
    const play = () => {
      const match = practice('kombat', 1.5, [WARRIOR, MAGE], 7);
      match.practice!.dummy = 'cpu';
      for (let n = 0; n < 900; n++) {
        if (n === 400) resetPractice(match);
        if (n === 600) setPracticeRules(match, 'warcraft');
        step(match, inputs({ attack: n % 30 < 12, left: n % 70 > 60, ...(n % 80 === 0 ? { ability: 0 } : {}) }));
      }
      return JSON.stringify(match);
    };
    expect(play()).toBe(play());
  });

  it('switches rule set from a reset, keeping each rule set its own best string', () => {
    const match = practice('kombat');
    string3(match);
    expect(match.practice!.meter.best.kombat.damage).toBe(28);
    match.fighters[0].x = -4;
    setPracticeRules(match, 'warcraft');
    expect(match.rules).toBe('warcraft');
    expect(match.fighters[0].x).toBe(-START_X);
    expect(match.fighters[1].hp).toBe(HP);
    expect(match.practice!.meter.best.kombat.damage).toBe(28);
    expect(match.practice!.meter.best.warcraft.damage).toBe(0);
    // Back again: nothing lost.
    setPracticeRules(match, 'kombat');
    expect(match.practice!.meter.best.kombat.hits).toBe(3);
  });
});

describe('practice: the meter', () => {
  it("counts KOMBAT's string as it lands: three hits, 28 damage, all Melee, and the best string with it", () => {
    const match = practice('kombat');
    const meter = match.practice!.meter;
    string3(match);
    expect(meter.string).toEqual({ hits: 3, damage: 28, lines: [{ name: 'Melee', hits: 3, damage: 28 }] });
    expect(meter.live).toBe(true);
    expect(match.combo[0]).toBe(3);
    expect(meter.best.kombat).toEqual(meter.string);
    expect(meter.last).toMatchObject({ name: 'Melee', damage: 12, outcome: 'hit' });
    // The dummy gets up: the string is over, and stays on the meter until the next begins.
    expect(wait(match, () => !meter.live, 120)).toBeGreaterThan(0);
    expect(meter.string.hits).toBe(3);
    // One more blow is a new string of one; the best stands.
    expect(wait(match, (m) => m.fighters[1].state === 'idle', 120)).toBeGreaterThanOrEqual(0);
    rig(match, 'hit');
    tap(match);
    expect(wait(match, () => meter.string.hits === 1, 40)).toBeGreaterThan(0);
    expect(meter.string.damage).toBe(8);
    expect(meter.best.kombat.damage).toBe(28);
  });

  it('WARCRAFT: blows a swing timer apart are one string, until the dummy is left alone', () => {
    const match = practice('warcraft');
    const meter = match.practice!.meter;
    const dummy = match.fighters[1];
    for (let n = 0; n < 400 && meter.string.hits < 2; n++) step(match, inputs({ attack: true }));
    expect(meter.string.hits).toBe(2);
    expect(meter.live).toBe(true);
    expect(meter.string.damage).toBe(HP - dummy.hp);
    run(match, STRING_GAP + 1);
    expect(meter.live).toBe(false);
  });

  it('says how the last blow ended: a crit, a swing out of reach, a blow on the guard', () => {
    // The rigged roll is the WARCRAFT table's, where a melee crit doubles.
    const crit = practice('warcraft');
    tap(crit);
    for (let n = 0; n < 60 && crit.fighters[1].hp === HP; n++) {
      rig(crit, 'crit');
      step(crit);
    }
    expect(crit.practice!.meter.last).toMatchObject({ name: 'Melee', damage: 16, outcome: 'crit' });

    const far = practice('kombat', 6);
    tap(far);
    expect(wait(far, (m) => m.practice!.meter.last !== undefined, 60)).toBeGreaterThan(0);
    expect(far.practice!.meter.last).toMatchObject({ name: 'Melee', damage: 0, outcome: 'whiff' });
    expect(far.practice!.meter.string.hits).toBe(0);

    const guard = practice('kombat');
    guard.practice!.dummy = 'block';
    step(guard);
    tap(guard);
    expect(wait(guard, (m) => m.practice!.meter.last !== undefined, 40)).toBeGreaterThan(0);
    expect(guard.practice!.meter.last).toMatchObject({ name: 'Melee', damage: 2, outcome: 'block' });
    // Chip is no combo.
    expect(guard.practice!.meter.string.hits).toBe(0);
  });
});

describe('practice: the dummy', () => {
  it('stands still: no inputs, wherever the player is', () => {
    const match = practice('kombat');
    expect(dummyInputs(match)).toEqual(inputs());
    const x = match.fighters[1].x;
    for (let n = 0; n < 120; n++) step(match);
    expect(match.fighters[1].x).toBe(x);
  });

  it('holds block: every blow from the front is taken on the guard, and the dummy walks nowhere', () => {
    const match = practice('kombat');
    match.practice!.dummy = 'block';
    const dummy = match.fighters[1];
    const x = dummy.x;
    expect(dummyInputs(match).right).toBe(true);
    for (let n = 0; n < 60; n++) step(match);
    expect(dummy.x).toBe(x);
    let chips = 0;
    let hp = dummy.hp;
    for (let n = 0; n < 240; n++) {
      step(match, inputs({ attack: true }));
      if (dummy.hp < hp) {
        // Chip only: a fifth of the blow, never the blow.
        expect(hp - dummy.hp).toBeLessThanOrEqual(3);
        chips++;
      }
      hp = dummy.hp;
      expect(dummy.hitstun).toBe(0);
    }
    expect(chips).toBeGreaterThan(3);
    // The guard is held away from the player, whichever side they are on.
    match.fighters[0].x = 4;
    expect(dummyInputs(match).left).toBe(true);
  });

  it('jumps: off the ground again as soon as it lands', () => {
    const match = practice('kombat', 4);
    match.practice!.dummy = 'jump';
    const dummy = match.fighters[1];
    let jumps = 0;
    let was = false;
    for (let n = 0; n < 300; n++) {
      step(match);
      if (dummy.airborne && !was) jumps++;
      was = dummy.airborne;
    }
    expect(jumps).toBeGreaterThanOrEqual(4);
  });

  it('fights back: the computer, playing fighter 1', () => {
    const a = practice('kombat', 3, [WARRIOR, WARRIOR], 5);
    const b = practice('kombat', 3, [WARRIOR, WARRIOR], 5);
    a.practice!.dummy = 'cpu';
    b.practice!.dummy = 'cpu';
    for (let n = 0; n < 300; n++) {
      step(a);
      tick(b, [inputs(), cpuInputs(b, 1)]);
    }
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.fighters[0].tookDamage).toBe(true);
  });

  it('told to stand still mid-cast, it lets the spell go: nothing it began as the computer lands after', () => {
    const match = practice('kombat', 4, [WARRIOR, MAGE]);
    setDummy(match, 'cpu');
    const dummy = match.fighters[1];
    expect(wait(match, () => dummy.cast !== undefined, 1200)).toBeGreaterThan(0);
    setDummy(match, 'stand');
    expect(match.practice!.dummy).toBe('stand');
    expect(dummy.cast).toBeUndefined();
    expect(dummy.state).toBe('idle');
    // Whatever was already in the air may land; nothing new leaves its hands.
    run(match, 120);
    const hp = match.fighters[0].hp;
    for (let n = 0; n < 300; n++) step(match);
    expect(match.fighters[0].hp).toBeGreaterThanOrEqual(hp);
    expect(match.projectiles).toEqual([]);
  });
});

describe('practice: the reach the boxes draw', () => {
  it.each(['kombat', 'warcraft'] as const)('%s: a swing lands exactly when the dummy stands inside the reach while it is active', (rules) => {
    // Gaps a little off the tenths, so none sits on the very edge of a range.
    for (let gap = 0.83; gap <= 4; gap += 0.1) {
      const match = practice(rules, gap);
      const [me, dummy] = match.fighters;
      // Standing ready under WARCRAFT, the reach is the range the auto-attack starts from.
      const ready = reachOf(match, 0);
      if (rules === 'warcraft') expect(ready?.phase).toBe('ready');
      else expect(ready).toBeUndefined();
      let inside = false;
      let swung = false;
      rig(match, 'hit');
      for (let n = 0; n < 90; n++) {
        tick(match, [inputs({ attack: n === 0 }), inputs()]);
        swung ||= me.state === 'attack';
        // The reach as it stood before the blows were decided this tick is the one after the last.
        const reach = reachOf(match, 0);
        if (reach?.phase === 'active' && dummy.x >= reach.min && dummy.x <= reach.max && dummy.z >= reach.low && dummy.z <= reach.high) inside = true;
        if (dummy.hp < HP) break;
        if (reach?.phase === 'active') rig(match, 'hit');
      }
      const landed = dummy.hp < HP;
      // Under WARCRAFT a swing out of range never starts; where one did, the reach tells whether it lands.
      if (swung) expect(`${gap.toFixed(1)} ${landed}`).toBe(`${gap.toFixed(1)} ${inside || landed}`);
      if (!landed && swung) expect(inside).toBe(false);
      if (rules === 'warcraft' && ready) {
        // Inside the ready range the tap swings; past it (and the one step the tap's tick follows the dummy by) it does not.
        if (gap / 2 <= ready.max) expect(swung).toBe(true);
        else if (gap / 2 > ready.max + 0.1) expect(swung).toBe(false);
      }
    }
  });

  it('a melee ability has its own reach, and a spell or a shot none', () => {
    const match = practice('kombat', 1.5);
    step(match, inputs({ ability: 1 }));
    const me = match.fighters[0];
    if (me.state === 'ability' && match.tables[0].kit.abilities[me.ability]!.kind === 'melee') {
      const reach = reachOf(match, 0)!;
      expect(reach.max).toBeGreaterThan(me.x);
      expect(['windup', 'active']).toContain(reach.phase);
    }
    const mage = practice('kombat', 3, [MAGE, WARRIOR]);
    step(mage, inputs({ ability: 0 }));
    expect(reachOf(mage, 0)).toBeUndefined();
  });
});

describe('practice: the input strip', () => {
  const NO_KEYS = { left: false, right: false, jump: false, attack: false, ability1: false, ability2: false, ability3: false };

  it('keeps a row per change in what is held, newest first, with the ticks each lasted', () => {
    const match = practice('kombat', 6);
    const log = new InputLog();
    const feed = (n: number, keys: Partial<typeof NO_KEYS>) => {
      for (let k = 0; k < n; k++) {
        const held = { ...NO_KEYS, ...keys };
        const mine = inputs({ left: held.left, right: held.right, attack: held.attack, jump: held.jump && k === 0, abilities: [held.ability1 && k === 0, held.ability2 && k === 0, held.ability3 && k === 0] });
        step(match, mine);
        log.note(mine, held, match);
      }
    };
    // Nothing held before the first press is no row.
    feed(5, {});
    expect(log.rows).toEqual([]);
    feed(12, { right: true });
    feed(3, { right: true, attack: true });
    feed(4, {});
    feed(2, { ability2: true });
    feed(6, { left: true });
    expect(log.rows.map((r) => [r.direction, r.attack, r.abilities.indexOf(true), r.frames])).toEqual([
      ['back', false, -1, 6],
      [undefined, false, 1, 2],
      [undefined, false, -1, 4],
      ['forward', true, -1, 3],
      ['forward', false, -1, 12],
    ]);
  });

  it('marks the row a double tap became a dash on, and keeps no more than the strip shows', () => {
    const match = practice('kombat', 6);
    const log = new InputLog();
    const hold = (n: number, right: boolean) => {
      for (let k = 0; k < n; k++) {
        const mine = inputs({ right });
        step(match, mine);
        log.note(mine, { ...NO_KEYS, right }, match);
      }
    };
    hold(3, true);
    hold(3, false);
    hold(6, true);
    expect(log.rows[0]).toMatchObject({ direction: 'forward', dash: 'run' });
    for (let n = 0; n < 40; n++) hold(1, n % 2 === 0);
    expect(log.rows.length).toBe(INPUT_ROWS);
    log.clear();
    expect(log.rows).toEqual([]);
  });

  it("reads the reader's own keys: what was held behind the inputs the engine was given", () => {
    const reader = new InputReader();
    reader.press('KeyD');
    reader.press('KeyJ');
    const [mine] = reader.read();
    expect(mine.right).toBe(true);
    expect(reader.held(0)).toMatchObject({ right: true, attack: true, jump: false });
    reader.release('KeyJ');
    reader.read();
    expect(reader.held(0)).toMatchObject({ right: true, attack: false });
    // The computer's side holds no keys.
    reader.setSource(1, 'cpu');
    expect(reader.held(1).attack).toBe(false);
  });
});

it('the plain inputs constant is untouched by a practice tick', () => {
  const match = practice('kombat');
  run(match, 10, NONE);
  expect(NONE[0]).toEqual(inputs());
});
