import { ABILITY_MELEE_RANGE, ABILITY_SLOTS, DOT_TICK_FRAMES, EXECUTE_BELOW, MAX_RESOURCE, RESOURCE_NAMES, type ResolvedAbility, type SlotIndex } from './abilities';
import { BRAND } from './brand';
import { type Beat, clipTime, directionOf, impactFrame, PENALTY_FRAMES, type SequenceToken, STEP_FRAMES } from './fatalities';
import { MELEE_RANGE, type Move, type MoveRef, type MoveTable, type Strike, variationOf } from './moves';
import { type Rules, RULES, type RulesName } from './rules';
import {
  BODY, FINISH_FRAMES, GRAVITY, HALF, HP, INTRO_FRAMES, JUMP_V, KO_SLOWMO, ROUND_END_FRAMES, ROUND_FRAMES,
  ROUNDS_TO_WIN, START_X, TICK_MS, WALK,
} from './stage';

/*
 * The fight, as World of Warcraft fights: an auto-attack on the weapon's swing timer whenever the
 * target is in reach, abilities on a global cooldown and their own cooldowns paid for in rage,
 * energy, mana, focus, runic power or fury, casts with a bar that damage interrupts, and every
 * blow rolled on the hit table: miss, dodge, parry, block, crit or a plain hit. Sixty ticks a
 * second, no DOM, the same seed and inputs always giving the same fight. The KOMBAT rules
 * (rules.ts) fight the same fighters as a fighting game; whatever differs is read from there.
 */

/** What a fighter is doing, coarser than the move it plays. */
export type FighterState =
  | 'idle' | 'walk' | 'back' | 'jump'
  /** The auto-attack swing or shot. */
  | 'attack'
  /** An ability's own animation: a strike, the release of a cast, a blink. */
  | 'ability'
  /** The cast bar is filling. */
  | 'cast'
  /** Charging or rushing at the target. */
  | 'dash'
  /** KOMBAT's double tap: a run at the opponent, a hop back from them. */
  | 'run' | 'backdash'
  | 'dodge' | 'parry'
  /** KOMBAT: a blow taken on the guard. */
  | 'block'
  /** Flinching from a blow; free to act once any hitstun is over. */
  | 'hit'
  | 'knockdown' | 'stun' | 'fear' | 'dazed' | 'death' | 'finisher' | 'intro' | 'win';

export interface ActiveDot {
  name: string;
  damage: number;
  ticksLeft: number;
  /** Frames until the next tick. */
  nextTick: number;
  source: 0 | 1;
}

export interface Cast {
  ability: number;
  /** Frames into the cast and the cast's length. */
  t: number;
  total: number;
  /** Blows that have set the bar back so far. */
  delays: number;
}

export interface Dash {
  ability: number;
  t: number;
  /** Where the dash started, for a rush of fixed length. */
  fromX: number;
}

export interface Fighter {
  x: number;
  /** Height above the ground. */
  z: number;
  vz: number;
  /** Pushback speed along x, decaying every frame. */
  vx: number;
  /** Horizontal speed held through a leap, until landing. */
  airVx: number;
  /** +1 faces +X (screen right), -1 faces -X. */
  facing: 1 | -1;
  hp: number;
  /** Eases towards hp; the HUD's white trail. */
  shownHp: number;
  state: FighterState;
  /** The move being played and how far into it, in ms. */
  move: MoveRef;
  t: number;
  /** The current swing has already connected (or spawned its shot). */
  hitDone: boolean;
  /** Cycles the swing's variations; counts up on every swing. */
  variation: number;
  /** Frames this fighter stands frozen. */
  hitstop: number;
  airborne: boolean;
  /** Rounds won. */
  wins: number;
  /** Took damage this round. */
  tookDamage: boolean;
  /** Hit while airborne: knocked down on landing. */
  knockdownOnLand: boolean;
  /** The class resource: rage, energy, mana... in [0, MAX_RESOURCE]. */
  resource: number;
  /** Frames until the next auto-attack may go; 0 is ready. */
  swingT: number;
  /** The attack key is held: keep swinging. */
  auto: boolean;
  /** One swing queued by a tap. */
  queued: boolean;
  /** The attack input last tick, so a tap can be told from a hold. */
  attackWas: boolean;
  /** This press has already been told it is out of range. */
  attackSaid: boolean;
  /** An ability pressed while the fighter could not act yet, kept for a few frames; -1 for none. */
  buffered: number;
  bufferedT: number;
  /** Frames of global cooldown left. */
  gcd: number;
  /** Frames left on each of the kit's four abilities. */
  cooldowns: [number, number, number];
  /** The ability being used, cast or dashed with. */
  ability: number;
  cast: Cast | undefined;
  dash: Dash | undefined;
  stunT: number;
  slowT: number;
  fearT: number;
  /** Frames of raised dodge chance. */
  evasionT: number;
  /** Frames after a parry in which the next melee ability is a sure crit. */
  riposteT: number;
  /** Frames in which no cast may start, after being interrupted. */
  lockoutT: number;
  /** Damage still absorbed before health is touched. */
  absorb: number;
  absorbT: number;
  dots: ActiveDot[];
  /** The way the movement keys point this tick: -1, 0 or +1 along x. Holding away from a blow blocks it under KOMBAT. */
  held: -1 | 0 | 1;
  /** KOMBAT's string: which of its blows the current swing is, from 0. */
  chain: number;
  /** The last tap came during a swing or just after one, so the next swing continues the string. */
  chainPress: boolean;
  /** Frames left in which a tap still continues the string. */
  chainT: number;
  /** The current swing hit or was blocked: it may run straight into the string's next blow. */
  connected: boolean;
  /** Swings started, so one can be told from the next. */
  swings: number;
  /** Frames this fighter cannot act after a blow landed on them. */
  hitstun: number;
  /** Frames this fighter cannot act after blocking a blow or landing out of a jumping attack. */
  lag: number;
  /** The double tap: frames the current direction has been held, and the direction just tapped and let go with the frames since. */
  holdT: number;
  tapDir: -1 | 0 | 1;
  tapT: number;
  /** A double tap waiting for the fighter to be free, kept a few frames; 0 for none. */
  dashWant: -1 | 0 | 1;
  dashWantT: number;
  /** The run or backdash under way: which way along x and frames into it. */
  dashDir: -1 | 1;
  dashT: number;
  /** This jump's attack has been thrown; the landing costs a few frames. */
  airAttack: boolean;
  /** This auto-attack is a ranged weapon's blow by hand, the target having been inside melee range when it started. */
  close: boolean;
}

export interface Projectile {
  x: number;
  z: number;
  vx: number;
  owner: 0 | 1;
  /** Frames alive. */
  t: number;
  /** The ability that fired it, or -1 for an auto-shot. */
  ability: number;
  damage: number;
}

export type SparkKind = 'hit' | 'block' | 'crit' | 'parry' | 'spell' | 'dot';

export interface Spark {
  x: number;
  z: number;
  kind: SparkKind;
  /** Frames alive; gone at `life`. */
  t: number;
  life: number;
}

/**
 * A moment of a spell for the visuals to draw: when an ability left its caster (an instant's use,
 * a cast's completion, a bolt's launch, a dash's start) and where a blow from one landed. Nothing
 * in the fight reads these; they age out after SPELL_EVENT_LIFE frames.
 */
export interface SpellEvent {
  /** The ability's id ('lightningBolt'), or 'shot' for a ranged auto-attack. */
  spell: string;
  owner: 0 | 1;
  kind: 'release' | 'impact';
  /** The caster's place for a release; where the blow landed for an impact. */
  x: number;
  z: number;
  /** Frames since it happened. */
  t: number;
}

export type TextKind = 'damage' | 'crit' | 'dot' | 'heal' | 'absorb' | 'miss' | 'dodge' | 'parry' | 'block' | 'immune' | 'status' | 'info' | 'combo';

/** Floating combat text: a number or a word that rises over a fighter. */
export interface FloatingText {
  x: number;
  z: number;
  text: string;
  kind: TextKind;
  /** Over whom it floats. */
  side: 0 | 1;
  /** Who caused it: the other fighter for a blow, the fighter itself for a heal, a buff or a note. */
  from: 0 | 1;
  /** The ability whose damage it is, for the HUD to colour by its school; undefined for a swing or a word. */
  spell: string | undefined;
  t: number;
  life: number;
}

export interface Inputs {
  left: boolean;
  right: boolean;
  /** Edge-triggered: true on the tick the button went down. */
  jump: boolean;
  /** Held: keep auto-attacking. A single tick of it queues one swing. */
  attack: boolean;
  /** Edge-triggered: the kit's four abilities. */
  abilities: [boolean, boolean, boolean];
}

export type Phase = 'intro' | 'fight' | 'finish' | 'fatality' | 'ko' | 'roundEnd' | 'matchEnd';

/** The winner's entry of the class fatality's key sequence during the finish window. */
export interface SequenceEntry {
  /** Keys of the sequence landed so far. */
  progress: number;
  /** Frames left to land the next key; 0 before the first. Running out starts the sequence over. */
  windowT: number;
  /** Frames the keys are locked after a wrong one; the HUD flashes red while it runs. */
  penaltyT: number;
  /** Wrong keys so far this finish. */
  fails: number;
  /** The held keys last tick, so a direction or the attack key counts once per press. */
  was: { left: boolean; right: boolean; attack: boolean };
  /** The attack key is still held from a press the sequence took; it swings nothing until released. */
  attackHeld: boolean;
}

/** The class fatality playing out: which beat, how far into it. */
export interface FatalityRun {
  beat: number;
  /** Frames into the beat. */
  t: number;
  /** Frames since the fatality began. */
  total: number;
  /** Where the winner stood when the beat began, for a leap or a hop. */
  fromX: number;
  /** Blows landed so far, for the page's camera shake and the mixer. */
  hits: number;
}

export interface Banner {
  text: string;
  /** A second line, such as HONOR RESTORED. */
  sub?: string;
  /** Frames since it appeared. */
  t: number;
  /** Frames it should stay up. */
  life: number;
}

/** The CPU's last decision, held until it decides again. */
export interface CpuMemory {
  held: Inputs;
  /** Frame of the next decision. */
  next: number;
  /** KOMBAT: the opponent's swings already weighed for a block, and the frame the guard is held until. */
  seen: number;
  guardUntil: number;
  /** The CPU's own swing already followed up with the string's next press. */
  chained: number;
  /** Frames left of a double tap being keyed in. */
  dash: number;
  /** The attack key was down in the last inputs given, so the next press must let go first. */
  pressed: boolean;
}

export function newCpuMemory(): CpuMemory {
  return { held: noInputs(), next: 0, seen: 0, guardUntil: 0, chained: 0, dash: 0, pressed: false };
}

/** What the training dummy does: stands, holds its guard, jumps on the spot, or fights back as the computer does. */
export type DummyMode = 'stand' | 'block' | 'jump' | 'cpu';

export const DUMMY_MODES: readonly DummyMode[] = ['stand', 'block', 'jump', 'cpu'];

/** How a blow ended, for the practice meter: the hit table's outcomes, a blow a shield soaked up whole, one a downed or backdashing target could not be touched by, and a swing that reached nobody. */
export type BlowOutcome = 'hit' | 'crit' | 'block' | 'parry' | 'dodge' | 'miss' | 'absorb' | 'immune' | 'whiff';

/** One line of the meter: a source of damage in the string, as a damage meter breaks a fight down. */
export interface MeterLine {
  /** The ability's name, or Melee or Shoot for the weapon. */
  name: string;
  hits: number;
  damage: number;
}

/** A string of blows: how many landed, what they took off, and what did it. */
export interface Tally {
  hits: number;
  damage: number;
  lines: MeterLine[];
}

/**
 * Practice, on the training grounds: fighter 1 is the dummy. No round clock and no knockout;
 * health stops at 1 and refills a moment after the blows stop. `meter` counts what fighter 0 lands.
 * Present only in a practice match (`newPractice`): every other match has none and plays as ever.
 */
export interface Practice {
  dummy: DummyMode;
  /** Frames since each fighter was last hurt, counted once any hitstun is over; health refills at `refillAfter`. */
  quiet: [number, number];
  meter: {
    /** The string under way, or the last one until the next begins. */
    string: Tally;
    /** The string is still going: the dummy has not recovered since its last blow. */
    live: boolean;
    /** The best string under each rule set, by damage. */
    best: Record<RulesName, Tally>;
    /** The last blow thrown at the dummy and how it ended. */
    last: { name: string; damage: number; outcome: BlowOutcome; frame: number } | undefined;
  };
}

export interface Match {
  /** Which rules the fight is fought under; their numbers are RULES[rules]. */
  rules: RulesName;
  tables: [MoveTable, MoveTable];
  names: [string, string];
  fighters: [Fighter, Fighter];
  projectiles: Projectile[];
  sparks: Spark[];
  texts: FloatingText[];
  spellEvents: SpellEvent[];
  /** 1-based. */
  round: number;
  phase: Phase;
  /** Frames in the current phase. */
  phaseT: number;
  /** Frames left in the round. */
  timer: number;
  /** Time scale: 1 normally, KO_SLOWMO.rate on the knockout. */
  slowmo: number;
  banner: Banner | undefined;
  /** LCG state; `nextRandom` advances it. */
  rng: number;
  frame: number;
  /** Who won the current round once decided, and the match once over. */
  roundWinner: 0 | 1 | undefined;
  winner: 0 | 1 | undefined;
  cpu: [CpuMemory, CpuMemory];
  /** The fatality sequence being entered, during the finish. */
  sequence: SequenceEntry | undefined;
  /** The fatality playing, from its first beat until the round resets. */
  fatality: FatalityRun | undefined;
  /** Blows each side has landed in a row while the other was still in hitstun; KOMBAT's 2 HITS. */
  combo: [number, number];
  /** The training grounds; undefined in every match that counts. */
  practice?: Practice;
}

export function noInputs(): Inputs {
  return { left: false, right: false, jump: false, attack: false, abilities: [false, false, false] };
}

export const NO_INPUTS: Readonly<Inputs> = Object.freeze(noInputs());

const BANNER_LIFE = 90;
const SPARK_LIFE = 14;
/** A spell event is kept 1.5 s, long enough for the longest impact to play. */
export const SPELL_EVENT_LIFE = 90;
/** Floating text lives 1.2 s. */
const TEXT_LIFE = 72;
const INFO_LIFE = 45;
const KNOCKDOWN_FRAMES = 30;
const PROJECTILE_Z = 1.25;
/** A projectile strikes when it is this close to the target's middle. */
export const PROJECTILE_HIT = 0.7;
const HP_EASE = 0.08;
/** How far into the release animation a bolt leaves the hand. */
const BOLT_AT = 0.22;
/** Melee abilities connect early in their animation: a short wind-up, then the blow. */
const ABILITY_HIT = { from: 0.18, to: 0.5 };
/** Past this fraction of an ability's animation the fighter may act again. */
const ABILITY_RECOVER = 0.45;
const DODGE_RECOVER = 0.4;
/** Reach beyond the ability's range once it is already swinging. */
const REACH_SLACK = 0.4;
/** How far behind them a jumping attack still reaches a target passed under. */
const AIR_UNDER = 0.5;
const DASH_SPEED = 0.3;
/** A charge stops this far short of contact. */
/**
 * A charge ends this far short of contact: its end animation (CombatChargeEnd) carries the body
 * on another 1 to 2 yd, and stopping at contact buried Cairne in his target. Still in reach.
 */
const DASH_STOP = 0.9;
const DASH_LIMIT = 60;
const RIPOSTE_FRAMES = 90;
/** A blow sets a cast bar back half a second, twice at most, as in the game; a stun, a fear or an interrupt ends it. */
const CAST_DELAY = 30;
const CAST_DELAYS = 2;
const LOCKOUT_FRAMES = 120;
const ABSORB_FRAMES = 12 * 60;
/** How far Blink carries the caster away from the target, in yards. */
export const BLINK_DISTANCE = 3.5;
const LEAP_V = 0.16;
const LEAP_VX = 0.12;
const SLOW_FACTOR = 0.5;
const BLOCK_FACTOR = 0.6;
/** Speed given to the target by a blow; it decays by 0.82 a frame, so the distance is about 5.5 times this. The game has none; a nudge sells the impact. */
const PUSHBACK = { swing: 0.035, ability: 0.07, spell: 0.03, bolt: 0.05, charge: 0.2 } as const;

/** The game's hit table, as the WARCRAFT rules roll it. */
export const HIT_TABLE = RULES.warcraft.hitTable;

/** Rage and fury earned when a swing lands, and rage when a blow is taken. Runic power comes from abilities alone, as in the game. */
const GAIN_ON_SWING = { oneHand: 10, twoHand: 17 } as const;
const RAGE_ON_HIT = 5;

export const PROJECTILE_SPEED = { bolt: 0.14, shot: 0.22 } as const;

function newFighter(side: 0 | 1, table: MoveTable): Fighter {
  return {
    x: side === 0 ? -START_X : START_X,
    z: 0,
    vz: 0,
    vx: 0,
    airVx: 0,
    facing: side === 0 ? 1 : -1,
    hp: HP,
    shownHp: HP,
    state: 'intro',
    move: 'intro',
    t: 0,
    hitDone: false,
    variation: 0,
    hitstop: 0,
    airborne: false,
    wins: 0,
    tookDamage: false,
    knockdownOnLand: false,
    resource: table.kit.starts,
    swingT: 0,
    auto: false,
    queued: false,
    attackWas: false,
    attackSaid: false,
    buffered: -1,
    bufferedT: 0,
    gcd: 0,
    cooldowns: [0, 0, 0],
    ability: 0,
    cast: undefined,
    dash: undefined,
    stunT: 0,
    slowT: 0,
    fearT: 0,
    evasionT: 0,
    riposteT: 0,
    lockoutT: 0,
    absorb: 0,
    absorbT: 0,
    dots: [],
    held: 0,
    chain: 0,
    chainPress: false,
    chainT: 0,
    connected: false,
    swings: 0,
    hitstun: 0,
    lag: 0,
    holdT: 0,
    tapDir: 0,
    tapT: 0,
    dashWant: 0,
    dashWantT: 0,
    dashDir: 1,
    dashT: 0,
    airAttack: false,
    close: false,
  };
}

/** Puts both fighters back on their marks for a new round, keeping their wins. */
function resetRound(match: Match): void {
  for (let i = 0 as 0 | 1; i < 2; i++) {
    const wins = match.fighters[i].wins;
    const fresh = newFighter(i, match.tables[i]);
    fresh.wins = wins;
    match.fighters[i] = fresh;
  }
  match.projectiles.length = 0;
  match.sparks.length = 0;
  match.texts.length = 0;
  match.timer = ROUND_FRAMES;
  match.slowmo = 1;
  match.roundWinner = undefined;
  match.sequence = undefined;
  match.fatality = undefined;
  match.combo = [0, 0];
  // The fighters' swing counts start again; so does what the CPU remembers of them.
  for (const memory of match.cpu) {
    memory.seen = 0;
    memory.chained = 0;
    memory.guardUntil = 0;
    memory.dash = 0;
  }
  setPhase(match, 'intro');
  showBanner(match, BRAND.round(match.round));
}

export function newMatch(tables: [MoveTable, MoveTable], seed: number, names: [string, string] = ['P1', 'P2'], rules: RulesName = 'warcraft'): Match {
  const match: Match = {
    rules,
    tables,
    names,
    fighters: [newFighter(0, tables[0]), newFighter(1, tables[1])],
    projectiles: [],
    sparks: [],
    texts: [],
    spellEvents: [],
    round: 1,
    phase: 'intro',
    phaseT: 0,
    timer: ROUND_FRAMES,
    slowmo: 1,
    banner: undefined,
    rng: seed >>> 0,
    frame: 0,
    roundWinner: undefined,
    winner: undefined,
    cpu: [newCpuMemory(), newCpuMemory()],
    sequence: undefined,
    fatality: undefined,
    combo: [0, 0],
  };
  showBanner(match, BRAND.round(1));
  return match;
}

/*
 * Practice. A string is the blows landed while the dummy has not recovered: under KOMBAT while it
 * is still in hitstun, a true combo; where the rules have no hitstun, until it has gone
 * STRING_GAP frames untouched, as a fight in the game ends when combat drops. Health refills
 * REFILL_FRAMES after the string is over.
 */
/** WARCRAFT rules: frames untouched that end a string, a little over the slowest weapon's swing. */
export const STRING_GAP = 240;
/** Frames after a string ends before health is full again. */
export const REFILL_FRAMES = 60;

const noTally = (): Tally => ({ hits: 0, damage: 0, lines: [] });

/** Frames a fighter must go unhurt, out of hitstun, before the string against them is over under the match's rules. */
function stringGap(match: Match): number {
  return rulesOf(match).hitstun.light > 0 ? 0 : STRING_GAP;
}

/** Frames unhurt before a practice fighter's health refills, under the match's rules. */
export function refillAfter(match: Match): number {
  return stringGap(match) + REFILL_FRAMES;
}

/**
 * A practice match: the same fighters and rules, fighter 1 the dummy, straight into the fight with
 * no round called. Everything practice does differently hangs off `match.practice`.
 */
export function newPractice(tables: [MoveTable, MoveTable], seed: number, names: [string, string] = ['P1', 'P2'], rules: RulesName = 'warcraft', dummy: DummyMode = 'stand'): Match {
  const match = newMatch(tables, seed, names, rules);
  match.practice = { dummy, quiet: [0, 0], meter: { string: noTally(), live: false, best: { warcraft: noTally(), kombat: noTally() }, last: undefined } };
  resetPractice(match);
  return match;
}

/**
 * Practice's reset: both fighters back on their marks with full health and a full resource bar,
 * nothing in flight, the string and the last blow wiped. The best strings and the dummy's
 * behaviour are kept. Does nothing in a match that is not practice.
 */
export function resetPractice(match: Match): void {
  const practice = match.practice;
  if (!practice) return;
  for (let i = 0 as 0 | 1; i < 2; i++) {
    const fresh = newFighter(i, match.tables[i]);
    fresh.resource = MAX_RESOURCE;
    play(fresh, 'idle', 'idle');
    match.fighters[i] = fresh;
  }
  match.projectiles.length = 0;
  match.sparks.length = 0;
  match.texts.length = 0;
  match.spellEvents.length = 0;
  match.timer = ROUND_FRAMES;
  match.slowmo = 1;
  match.round = 1;
  match.roundWinner = undefined;
  match.winner = undefined;
  match.sequence = undefined;
  match.fatality = undefined;
  match.banner = undefined;
  match.combo = [0, 0];
  match.cpu = [newCpuMemory(), newCpuMemory()];
  practice.quiet = [0, 0];
  practice.meter.string = noTally();
  practice.meter.live = false;
  practice.meter.last = undefined;
  setPhase(match, 'fight');
}

/** Changes what the dummy does. One told to stop fighting back lets go of what it had begun: a cast, a press waiting its turn. */
export function setDummy(match: Match, mode: DummyMode): void {
  const practice = match.practice;
  if (!practice) return;
  practice.dummy = mode;
  if (mode === 'cpu') return;
  const dummy = match.fighters[1];
  cancelCast(dummy);
  dummy.queued = false;
  dummy.buffered = -1;
  dummy.bufferedT = 0;
}

/** Practice under the other rules, from a reset: the fighters, the dummy and each rule set's best string are kept. */
export function setPracticeRules(match: Match, rules: RulesName): void {
  if (!match.practice || match.rules === rules) return;
  match.rules = rules;
  resetPractice(match);
}

/**
 * Notes a blow fighter 0 threw at the dummy on the meter: `rolled` is what it was worth once it
 * landed (0 when it did not), `dealt` what reached the dummy's health, `reeling` whether the dummy
 * was still held by the blow before, which is what carries a combo on under KOMBAT.
 */
function meterBlow(match: Match, ai: 0 | 1, name: string, outcome: BlowOutcome, rolled: number, dealt: number, reeling: boolean): void {
  const practice = match.practice;
  if (!practice || ai !== 0) return;
  const meter = practice.meter;
  meter.last = { name, damage: dealt, outcome, frame: match.frame };
  if (rolled <= 0) return;
  // Under KOMBAT a blow taken on the guard does not combo: it starts no string and carries none on.
  const hitstun = rulesOf(match).hitstun.light > 0;
  if (hitstun && outcome === 'block') return;
  const carries = meter.live && (!hitstun || reeling);
  if (!carries) meter.string = noTally();
  meter.live = true;
  meter.string.hits++;
  meterAdd(match, name, dealt, true);
}

/** Adds damage to the string under its source's line, and keeps the best string up to date. */
function meterAdd(match: Match, name: string, dealt: number, hit: boolean): void {
  const meter = match.practice!.meter;
  const tally = meter.string;
  tally.damage += dealt;
  let line = tally.lines.find((l) => l.name === name);
  if (!line) tally.lines.push((line = { name, hits: 0, damage: 0 }));
  line.damage += dealt;
  if (hit) line.hits++;
  const best = meter.best[match.rules];
  if (tally.damage > best.damage || (tally.damage === best.damage && tally.hits > best.hits)) {
    meter.best[match.rules] = { hits: tally.hits, damage: tally.damage, lines: tally.lines.map((l) => ({ ...l })) };
  }
}

/** What the meter calls a blow: the ability's name, or the weapon's own attack. */
function blowName(a: ResolvedAbility | undefined, roll: Roll): string {
  return a ? a.name : roll === 'ranged' ? 'Auto Shot' : 'Melee';
}

/** One tick of practice, after the blows: the quiet counts run, the string ends, health refills. */
function practiceStep(match: Match): void {
  const practice = match.practice!;
  const gap = stringGap(match);
  const refill = refillAfter(match);
  for (let i = 0 as 0 | 1; i < 2; i++) {
    const f = match.fighters[i];
    if (f.hitstun > 0 || f.knockdownOnLand) continue;
    const quiet = ++practice.quiet[i];
    if (i === 1 && quiet > gap) practice.meter.live = false;
    if (quiet >= refill && f.hp < HP) f.hp = HP;
  }
}

/** The numbers of the rules the match is fought under. */
export function rulesOf(match: Match): Rules {
  return RULES[match.rules];
}

/** Advances the match's LCG and returns a number in [0, 1). */
export function nextRandom(match: Match): number {
  match.rng = (Math.imul(match.rng, 1664525) + 1013904223) >>> 0;
  return match.rng / 4294967296;
}

export function showBanner(match: Match, text: string, sub?: string, life = BANNER_LIFE): void {
  const banner: Banner = { text, t: 0, life };
  if (sub !== undefined) banner.sub = sub;
  match.banner = banner;
}

function setPhase(match: Match, phase: Phase): void {
  match.phase = phase;
  match.phaseT = 0;
}

/** The move a reference names: one of the table's, an ability's own animation or its held one, or a beat of the fatality. */
export function moveOf(match: Match, i: 0 | 1, ref: MoveRef): Move {
  const table = match.tables[i];
  if (ref.startsWith('ability')) return table.kit.abilities[Number(ref.slice(7))]!.move;
  if (ref.startsWith('cast')) return table.kit.abilities[Number(ref.slice(4))]!.hold;
  if (ref.startsWith('fatality')) return table.fatality.winner[Number(ref.slice(8))] ?? table.moves.idle;
  // The loser plays their part of the winner's fatality, on their own model.
  if (ref.startsWith('victim')) return table.fatality.victim[match.tables[other(i)].fatality.spec.id]?.[Number(ref.slice(6))] ?? table.moves.idle;
  return table.moves[ref as keyof typeof table.moves];
}

export function abilityOf(match: Match, i: 0 | 1, n: number): ResolvedAbility {
  return match.tables[i].kit.abilities[n]!;
}

/** Starts a move from its first frame. */
function play(f: Fighter, state: FighterState, move: MoveRef): void {
  f.state = state;
  f.move = move;
  f.t = 0;
  f.hitDone = false;
}

function other(i: 0 | 1): 0 | 1 {
  return i === 0 ? 1 : 0;
}

function durationOf(match: Match, i: 0 | 1): number {
  const f = match.fighters[i];
  return variationOf(moveOf(match, i, f.move), f.variation).duration;
}

/** The strike measured for the variation being played, if any. */
function strikeOf(match: Match, i: 0 | 1): Strike | undefined {
  const f = match.fighters[i];
  return variationOf(moveOf(match, i, f.move), f.variation).strike;
}

/**
 * When the current swing connects, how far it reaches (a range as inReach takes it) and when the
 * fighter may act again: around the blow as the model plays it when measured, the rules' fixed
 * window and the weapon's range otherwise. A measured reach is from the attacker's feet, so it
 * hits a body whose front it gets to: inReach adds both bodies less a human's, and this takes off
 * the attacker's.
 */
function swingOf(match: Match, i: 0 | 1): { from: number; to: number; recover: number; reach: number } {
  const rules = rulesOf(match);
  const s = strikeOf(match, i);
  const table = match.tables[i];
  if (!s) return { ...rules.swingHit, reach: (match.fighters[i].close ? MELEE_RANGE : table.weapon.range) + REACH_SLACK };
  const { lead, follow, recover } = rules.strike;
  return { from: Math.max(0, s.contact - lead), to: Math.min(1, s.contact + follow), recover: Math.min(1, s.contact + recover), reach: s.reach + BODY - table.body };
}

/** The same for an ability's strike; its reach stays the kit's. */
function abilityWindow(match: Match, i: 0 | 1): { from: number; to: number; recover: number } {
  const s = strikeOf(match, i);
  if (!s) return { ...ABILITY_HIT, recover: ABILITY_RECOVER };
  const { lead, follow, recover } = rulesOf(match).strike;
  return { from: Math.max(0, s.contact - lead), to: Math.min(1, s.contact + follow), recover: Math.max(ABILITY_RECOVER, Math.min(1, s.contact + recover)) };
}

/** Where a blow from `ai` shows on `ti`: on the front of their body at the height the weapon came in, or chest height when unmeasured. */
function impactAt(match: Match, ai: 0 | 1, ti: 0 | 1, dir: number): [number, number] {
  const f = match.fighters[ai];
  const target = match.fighters[ti];
  const s = strikeOf(match, ai);
  if (!s) return [target.x - dir * 0.3, 1.3 + target.z];
  const top = match.tables[ti].stature;
  const z = Math.min(Math.max(f.z + s.height - target.z, top * 0.3), top * 0.85);
  return [target.x - dir * match.tables[ti].body * 0.8, target.z + z];
}

/** Can this fighter start a new action this tick? */
export function actionable(match: Match, i: 0 | 1): boolean {
  const f = match.fighters[i];
  if (f.hitstun > 0 || f.lag > 0) return false;
  switch (f.state) {
    case 'idle':
    case 'walk':
    case 'back':
    case 'hit':
    case 'block':
      return true;
    case 'attack':
      // A jumping attack holds the fighter until they land.
      if (f.airAttack) return false;
      return f.t >= swingOf(match, i).recover * durationOf(match, i);
    case 'ability': {
      // A buff or a blink does not hold the fighter; a strike does, until it is half played.
      const kind = abilityOf(match, i, f.ability).kind;
      if (kind === 'self' || kind === 'blink') return true;
      return f.t >= abilityWindow(match, i).recover * durationOf(match, i);
    }
    case 'dodge':
    case 'parry':
      return f.t >= DODGE_RECOVER * durationOf(match, i);
    default:
      return false;
  }
}

/** A target that cannot dodge, parry or block: stunned, down, in the air, fleeing or dazed. */
function helpless(f: Fighter): boolean {
  return f.airborne || f.state === 'stun' || f.state === 'knockdown' || f.state === 'fear' || f.state === 'dazed' || f.state === 'death';
}

function text(match: Match, side: 0 | 1, kind: TextKind, words: string, from: 0 | 1 = side, spell?: string): void {
  const f = match.fighters[side];
  match.texts.push({ x: f.x, z: 2.3 + f.z, text: words, kind, side, from, spell, t: 0, life: kind === 'info' ? INFO_LIFE : TEXT_LIFE });
}

function spark(match: Match, x: number, z: number, kind: SparkKind): void {
  match.sparks.push({ x, z, kind, t: 0, life: SPARK_LIFE });
}

function spellEvent(match: Match, owner: 0 | 1, spell: string, kind: SpellEvent['kind'], x: number, z: number): void {
  match.spellEvents.push({ spell, owner, kind, x, z, t: 0 });
}

function cancelCast(f: Fighter): void {
  if (!f.cast) return;
  f.cast = undefined;
  if (f.state === 'cast') play(f, 'idle', 'idle');
}

/** How close the two bodies may come, feet to feet: two humans' BODY, more for big ones, less for small. */
export function contactOf(match: Match): number {
  return match.tables[0].body + match.tables[1].body;
}

/**
 * Is the target in front of `f` within `range` (or within it on either side when `both`), and near the ground?
 * Ranges are a human's against a human; big bodies reach as much further as they stand apart, as the game's combat reach does.
 */
function inReach(match: Match, f: Fighter, o: Fighter, range: number, both: boolean): boolean {
  if (Math.abs(o.z - f.z) >= 1.2) return false;
  const reach = range + contactOf(match) - BODY;
  const ahead = f.facing * (o.x - f.x);
  return both ? Math.abs(ahead) <= reach : ahead > 0 && ahead <= reach;
}

/**
 * Where `f` ends up stepping `step` along x: up to the other body and no further. A fighter walks
 * into contact and stops there, as players do, instead of shoving the other back across the ring.
 */
function stepTo(match: Match, f: Fighter, o: Fighter, step: number): number {
  const x = f.x + step;
  const toward = Math.sign(o.x - f.x);
  if (Math.sign(step) !== toward || Math.abs(o.z - f.z) >= 1.2) return x;
  const stop = o.x - toward * contactOf(match);
  return toward > 0 ? Math.max(f.x, Math.min(x, stop)) : Math.min(f.x, Math.max(x, stop));
}

/** Why an ability cannot be used right now, or undefined when it can. */
export function abilityBlocked(match: Match, i: 0 | 1, n: number): string | undefined {
  const f = match.fighters[i];
  const o = match.fighters[other(i)];
  const a = abilityOf(match, i, n);
  const kit = match.tables[i].kit;
  if (f.cooldowns[n]! > 0) return 'NOT READY';
  if (f.resource < a.cost) return `NOT ENOUGH ${RESOURCE_NAMES[kit.resource]}`;
  if (a.cast > 0 && f.lockoutT > 0) return 'LOCKED OUT';
  if (a.execute && o.hp > HP * EXECUTE_BELOW && !(match.phase === 'finish' && o.state === 'dazed')) return 'NEEDS 20% HEALTH';
  const dist = Math.abs(o.x - f.x);
  switch (a.kind) {
    case 'melee':
      if (!inReach(match, f, o, a.range, a.both)) return 'OUT OF RANGE';
      return undefined;
    case 'spell':
      if (a.both ? !inReach(match, f, o, a.range, true) : dist > a.range) return 'OUT OF RANGE';
      return undefined;
    case 'bolt':
      if (dist > a.range) return 'OUT OF RANGE';
      return undefined;
    case 'charge':
      if (dist > a.range) return 'OUT OF RANGE';
      if (dist < a.minRange) return 'TOO CLOSE';
      return undefined;
    default:
      return undefined;
  }
}

/** The ability's effects on the caster: a heal, a shield, evasion. */
function applySelf(match: Match, i: 0 | 1, a: ResolvedAbility): void {
  const f = match.fighters[i];
  if (a.heal > 0) heal(match, i, a.heal);
  if (a.absorb > 0) {
    f.absorb = a.absorb;
    f.absorbT = ABSORB_FRAMES;
    text(match, i, 'absorb', 'SHIELDED');
  }
  if (a.evasion > 0) {
    f.evasionT = a.evasion;
    text(match, i, 'status', 'EVASION');
  }
}

function heal(match: Match, i: 0 | 1, amount: number): void {
  const f = match.fighters[i];
  if (f.hp <= 0 || f.state === 'death') return;
  const healed = Math.min(HP - f.hp, amount);
  if (healed <= 0) return;
  f.hp += healed;
  text(match, i, 'heal', `+${healed}`);
}

/** Fires an ability that reaches its target the moment it goes: an instant spell, a bolt's launch, a self buff. */
function fire(match: Match, i: 0 | 1, n: number): void {
  const f = match.fighters[i];
  const ti = other(i);
  const o = match.fighters[ti];
  const a = abilityOf(match, i, n);
  spellEvent(match, i, a.id, 'release', f.x, f.z);
  switch (a.kind) {
    case 'spell':
      // A nova reaches all round as far as a blow, bigger bodies standing further apart.
      if (a.both ? !inReach(match, f, o, a.range + REACH_SLACK, true) : Math.abs(o.x - f.x) > a.range + REACH_SLACK) return;
      strike(match, i, ti, { damage: a.damage, roll: 'spell', ability: a, pushback: PUSHBACK.spell, hitstop: a.damage > 0 ? 4 : 0 }, f.facing, o.x, 1.3 + o.z);
      return;
    case 'self':
      applySelf(match, i, a);
      return;
    default:
      return;
  }
}

function launch(match: Match, i: 0 | 1, ability: number, damage: number): void {
  const f = match.fighters[i];
  const shot = ability < 0;
  spellEvent(match, i, shot ? 'shot' : abilityOf(match, i, ability).id, 'release', f.x, f.z);
  match.projectiles.push({
    x: f.x + f.facing * 0.8,
    z: PROJECTILE_Z,
    vx: f.facing * (shot ? PROJECTILE_SPEED.shot : PROJECTILE_SPEED.bolt),
    owner: i,
    t: 0,
    ability,
    damage,
  });
}

/** Frames the ability's cast bar takes under the match's rules. */
export function castFrames(match: Match, a: ResolvedAbility): number {
  return Math.round(a.cast * rulesOf(match).cast);
}

/** Tries to use ability `n`; true when it started. A refused press says why over the fighter. */
export function useAbility(match: Match, i: 0 | 1, n: number): boolean {
  const f = match.fighters[i];
  const o = match.fighters[other(i)];
  const a = abilityOf(match, i, n);
  if (a.gcd && f.gcd > 0) return false;
  const why = abilityBlocked(match, i, n);
  if (why) {
    text(match, i, 'info', why);
    return false;
  }
  if (a.gcd) f.gcd = rulesOf(match).gcd;
  f.ability = n;
  f.queued = false;
  // A cast pays its cost and starts its cooldown only when it goes off.
  if (a.cast > 0) {
    f.cast = { ability: n, t: 0, total: castFrames(match, a), delays: 0 };
    play(f, 'cast', `cast${n as SlotIndex}`);
    return true;
  }
  f.cooldowns[n] = a.cooldown;
  f.resource -= a.cost;
  const ref: MoveRef = `ability${n as SlotIndex}`;
  switch (a.kind) {
    case 'melee':
      spellEvent(match, i, a.id, 'release', f.x, f.z);
      play(f, 'ability', ref);
      return true;
    case 'bolt':
      play(f, 'ability', ref);
      return true;
    case 'spell':
    case 'self':
      play(f, 'ability', ref);
      f.hitDone = true;
      fire(match, i, n);
      return true;
    case 'charge':
    case 'rush':
      spellEvent(match, i, a.id, 'release', f.x, f.z);
      f.dash = { ability: n, t: 0, fromX: f.x };
      play(f, 'dash', `cast${n as SlotIndex}`);
      return true;
    case 'blink': {
      spellEvent(match, i, a.id, 'release', f.x, f.z);
      const away = o.x >= f.x ? -1 : 1;
      f.x = Math.min(HALF, Math.max(-HALF, f.x + away * BLINK_DISTANCE));
      f.vx = 0;
      play(f, 'ability', ref);
      f.hitDone = true;
      text(match, i, 'status', a.name.toUpperCase());
      return true;
    }
    case 'leap': {
      spellEvent(match, i, a.id, 'release', f.x, f.z);
      const away = o.x >= f.x ? -1 : 1;
      f.airborne = true;
      f.vz = LEAP_V;
      f.airVx = away * LEAP_VX;
      play(f, 'jump', 'jumpStart');
      return true;
    }
  }
}

/** Frames an ability press is kept when the fighter cannot act yet. */
const BUFFER_FRAMES = 8;

/**
 * The keys that must not be lost while the fighter is frozen or mid-move: the attack key, held or
 * tapped, and an ability press, kept for a few frames until the fighter can act.
 */
function readKeys(match: Match, i: 0 | 1, inputs: Inputs): void {
  const f = match.fighters[i];
  const rules = rulesOf(match);
  const dir: -1 | 0 | 1 = inputs.right === inputs.left ? 0 : inputs.right ? 1 : -1;
  // KOMBAT's double tap: a direction tapped, let go and pressed again within the window dashes that way.
  const dash = rules.dash;
  if (dash) {
    if (f.tapDir !== 0 && ++f.tapT > dash.window) f.tapDir = 0;
    if (f.dashWantT > 0 && --f.dashWantT === 0) f.dashWant = 0;
    if (dir !== f.held) {
      if (dir !== 0 && dir === f.tapDir) {
        f.dashWant = dir;
        f.dashWantT = BUFFER_FRAMES;
        f.tapDir = 0;
      } else if (f.held !== 0 && f.holdT <= dash.tap) {
        f.tapDir = f.held;
        f.tapT = 0;
      }
      f.holdT = 0;
    } else if (dir !== 0) {
      f.holdT++;
    }
  }
  f.held = dir;
  // A tap during a swing, or within a few frames of its end, continues KOMBAT's string.
  if (f.state === 'attack' && !f.airAttack) f.chainT = rules.chainGrace;
  else if (f.chainT > 0) f.chainT--;
  // The attack key: held keeps the auto-attack on; a tap queues one swing.
  const tap = inputs.attack && !f.attackWas;
  f.attackWas = inputs.attack;
  f.auto = inputs.attack;
  if (tap) {
    f.queued = true;
    f.attackSaid = false;
    f.chainPress = f.chainT > 0;
  }
  const pressed = inputs.abilities.findIndex(Boolean);
  if (pressed >= 0) {
    f.buffered = pressed;
    // The spell queue: a press inside the global cooldown is kept until it ends, as in the game.
    f.bufferedT = f.gcd + BUFFER_FRAMES;
  } else if (f.bufferedT > 0 && --f.bufferedT === 0) {
    f.buffered = -1;
  }
}

/**
 * Starts a swing. Under the Warcraft rules it cycles the attack's variations and sets the swing
 * timer; under KOMBAT a tap that came in time is the string's next blow, each blow its own variation.
 */
function swingAt(match: Match, i: 0 | 1): void {
  const f = match.fighters[i];
  const rules = rulesOf(match);
  if (rules.chain.length > 1) {
    f.chain = f.queued && f.chainPress && f.chain + 1 < rules.chain.length ? f.chain + 1 : 0;
    f.variation = f.chain;
  } else {
    f.variation++;
  }
  f.chainPress = false;
  f.connected = false;
  f.swings++;
  // A bow does not shoot at a target inside melee range: the fighter strikes by hand instead.
  f.close = match.tables[i].weapon.close !== undefined && inReach(match, f, match.fighters[other(i)], MELEE_RANGE, false);
  play(f, 'attack', f.close ? 'jab' : 'swing');
  if (rules.swingTimer) f.swingT = match.tables[i].weapon.speed;
  f.queued = false;
}

/**
 * KOMBAT's cancels, before a swing has recovered: an ability pressed once the swing is active cuts
 * it short (the hit-confirm cancel), and a swing that connected runs straight into the string's next
 * blow when the press for it came in time. True when one went.
 */
function cancels(match: Match, i: 0 | 1): boolean {
  const f = match.fighters[i];
  const rules = rulesOf(match);
  if (f.state !== 'attack' || f.airAttack || match.phase !== 'fight' || actionable(match, i)) return false;
  if (rules.cancel && f.buffered >= 0 && f.t >= swingOf(match, i).from * durationOf(match, i)) {
    const n = f.buffered;
    if (!(abilityOf(match, i, n).gcd && f.gcd > 0)) {
      f.buffered = -1;
      f.bufferedT = 0;
      return useAbility(match, i, n);
    }
  }
  if (f.connected && f.queued && f.chainPress && f.chain + 1 < rules.chain.length) {
    swingAt(match, i);
    return true;
  }
  return false;
}

/** A frame of a run or a backdash. A run past its first few frames is cut short by a swing. */
function dashStep(match: Match, i: 0 | 1): void {
  const f = match.fighters[i];
  const dash = rulesOf(match).dash!;
  const run = f.state === 'run';
  if (run && f.dashT >= dash.cancel && (f.queued || f.auto)) {
    swingAt(match, i);
    return;
  }
  f.dashT++;
  f.x += f.dashDir * (run ? dash.speed : dash.backSpeed) * (f.slowT > 0 ? SLOW_FACTOR : 1);
  if (f.dashT >= (run ? dash.frames : dash.backFrames)) play(f, 'idle', 'idle');
}

function applyInputs(match: Match, i: 0 | 1, inputs: Inputs): void {
  const f = match.fighters[i];
  const o = match.fighters[other(i)];
  const table = match.tables[i];
  const rules = rulesOf(match);
  const dir = (inputs.right ? 1 : 0) - (inputs.left ? 1 : 0);
  // Moving or jumping cancels a cast.
  if (f.cast && f.state === 'cast' && (dir !== 0 || inputs.jump)) cancelCast(f);
  if ((f.state === 'run' || f.state === 'backdash') && f.hitstun === 0) {
    dashStep(match, i);
    return;
  }
  // KOMBAT: a press in the air is a jumping attack, thrown from the top of the jump.
  if (rules.airAttack && f.state === 'jump' && f.airborne && !f.airAttack && f.queued && match.phase === 'fight') {
    if (f.vz > 0) return;
    f.airAttack = true;
    f.chainPress = false;
    swingAt(match, i);
    return;
  }
  if (cancels(match, i)) return;
  if (!actionable(match, i)) return;

  // The buffered ability press goes first; one waiting on the global cooldown stays queued.
  if (f.buffered >= 0) {
    const n = f.buffered;
    if (!(abilityOf(match, i, n).gcd && f.gcd > 0)) {
      f.buffered = -1;
      f.bufferedT = 0;
      if (useAbility(match, i, n)) return;
    }
  }
  // The auto-attack goes when its timer is up and the target is in reach. In the finish only a fresh tap
  // swings: a key held through the knockdown must not drop the loser before the sequence can be entered.
  // Under KOMBAT there is no swing timer and no reach to wait for: a press swings now, a held key again as soon as the last has recovered.
  const wantsSwing = match.phase === 'finish' ? f.queued : f.auto || f.queued;
  if (wantsSwing && !rules.swingTimer) {
    swingAt(match, i);
    return;
  }
  if (wantsSwing && f.swingT === 0) {
    if (inReach(match, f, o, table.weapon.range, false)) {
      swingAt(match, i);
      return;
    }
    // A press that cannot reach says so, as the game does, the moment it is pressed.
    if (f.queued && inputs.attack && !f.attackSaid) {
      f.attackSaid = true;
      text(match, i, 'info', 'OUT OF RANGE');
    }
  }
  // KOMBAT's double tap: a run at the opponent, or a hop back from them.
  if (f.dashWant !== 0 && rules.dash && !f.airborne && match.phase === 'fight') {
    const forward = f.dashWant === (o.x >= f.x ? 1 : -1);
    f.dashDir = f.dashWant;
    f.dashWant = 0;
    f.dashWantT = 0;
    f.dashT = 0;
    if (forward) play(f, 'run', 'walk');
    else play(f, 'backdash', 'dodge');
    return;
  }
  if (inputs.jump && !f.airborne) {
    play(f, 'jump', 'jumpStart');
    f.airborne = true;
    f.vz = JUMP_V;
    return;
  }
  // The practice dummy holding its guard stands its ground: the key held away from a blow walks it nowhere.
  const rooted = match.practice?.dummy === 'block' && i === 1;
  if (dir !== 0 && !rooted) {
    const forward = dir * f.facing > 0;
    const wanted: MoveRef = forward ? 'walk' : 'back';
    if (f.move !== wanted || f.state !== wanted) play(f, wanted, wanted);
    f.x = stepTo(match, f, o, dir * (forward ? rules.walk : rules.back) * (f.slowT > 0 ? SLOW_FACTOR : 1));
    return;
  }
  // Holding the attack with nowhere else to go follows the target into reach, as the game's follow does.
  if (f.auto && !table.weapon.ranged && !inReach(match, f, o, table.weapon.range, false) && Math.abs(o.z - f.z) < 1.2 && o.state !== 'death') {
    if (f.move !== 'walk' || f.state !== 'walk') play(f, 'walk', 'walk');
    f.x = stepTo(match, f, o, f.facing * rules.walk * (f.slowT > 0 ? SLOW_FACTOR : 1));
    return;
  }
  // A move past its recover point plays out unless something else is asked for.
  if (f.state !== 'idle' && f.state !== 'attack' && f.state !== 'ability' && f.state !== 'hit' && f.state !== 'dodge' && f.state !== 'parry') play(f, 'idle', 'idle');
}

/** Advances the move clock and handles what happens when a move ends. */
function advanceMove(match: Match, i: 0 | 1): void {
  const f = match.fighters[i];
  const move = moveOf(match, i, f.move);
  const duration = variationOf(move, f.variation).duration;
  // Swings and strikes play faster than the model's clip, so a blow reads as a blow.
  const rules = rulesOf(match);
  let rate = f.state === 'attack' ? rules.swingRate : f.state === 'ability' ? rules.abilityRate : 1;
  // Under KOMBAT a measured swing's wind-up is played fast enough to land in `startup` frames, whatever the clip.
  const s = f.state === 'attack' ? variationOf(move, f.variation).strike : undefined;
  if (s && rules.strike.startup > 0 && f.t < s.contact * duration) rate = Math.max(rate, (s.contact * duration) / (rules.strike.startup * TICK_MS));
  f.t += TICK_MS * match.slowmo * rate;
  if (f.t < duration) return;
  // The dead stay down, whatever animation stands in for their death.
  if (f.state === 'death') {
    f.t = duration;
    return;
  }
  if (move.loop) {
    f.t = duration > 0 ? f.t % duration : 0;
    return;
  }
  // A jumping attack played out before the ground: back to the jump until landing.
  if (f.state === 'attack' && f.airAttack && f.airborne) {
    play(f, 'jump', 'jump');
    return;
  }
  switch (f.move) {
    case 'jumpStart':
      play(f, 'jump', 'jump');
      return;
    case 'knockdown':
      // Held on the last frame (poseOf clamps); up again after at least 30 frames down.
      if (f.t >= Math.max(duration, KNOCKDOWN_FRAMES * TICK_MS)) play(f, 'idle', 'idle');
      return;
    case 'death':
    case 'finisher':
    case 'win':
      f.t = duration;
      return;
    default:
      // A stun, a fear and the fatality's last beat hold their last frame (a death is held above).
      if (f.state === 'stun' || f.state === 'fear' || f.state === 'finisher') {
        f.t = duration;
        return;
      }
      play(f, 'idle', 'idle');
  }
}

/** Timers that run whatever the fighter is doing: cooldowns, the swing timer, regeneration, the status effects. */
function timers(match: Match, i: 0 | 1): void {
  const f = match.fighters[i];
  const kit = match.tables[i].kit;
  if (f.gcd > 0) f.gcd--;
  for (let n = 0; n < ABILITY_SLOTS; n++) if (f.cooldowns[n]! > 0) f.cooldowns[n]!--;
  if (f.swingT > 0) f.swingT--;
  if (f.slowT > 0) f.slowT--;
  if (f.evasionT > 0) f.evasionT--;
  if (f.riposteT > 0) f.riposteT--;
  if (f.lockoutT > 0) f.lockoutT--;
  if (f.absorbT > 0 && --f.absorbT === 0) f.absorb = 0;
  if (f.state === 'death' || f.state === 'dazed') return;
  if (kit.regen > 0) f.resource = Math.min(MAX_RESOURCE, f.resource + kit.regen * (kit.resource === 'mana' ? rulesOf(match).manaRegen : 1));
  if (f.stunT > 0 && --f.stunT === 0 && f.state === 'stun') play(f, 'idle', 'idle');
  if (f.fearT > 0 && --f.fearT === 0 && f.state === 'fear') play(f, 'idle', 'idle');
  // A feared fighter runs from the opponent.
  if (f.state === 'fear' && !f.airborne) f.x += f.facing * WALK * 0.9;
  // The cast bar fills; at the end the spell goes.
  if (f.cast && f.state === 'cast') {
    f.cast.t++;
    if (f.cast.t >= f.cast.total) completeCast(match, i);
  }
  // Damage over time ticks.
  for (let k = f.dots.length - 1; k >= 0; k--) {
    const dot = f.dots[k]!;
    if (--dot.nextTick > 0) continue;
    dot.nextTick = DOT_TICK_FRAMES;
    dot.ticksLeft--;
    if (f.hp > 0) {
      damage(match, dot.source, i, dot.damage, 'dot', dot.name);
      spark(match, f.x, 1.4 + f.z, 'dot');
    }
    if (dot.ticksLeft <= 0) f.dots.splice(k, 1);
  }
}

function completeCast(match: Match, i: 0 | 1): void {
  const f = match.fighters[i];
  const cast = f.cast!;
  const n = cast.ability;
  const a = abilityOf(match, i, n);
  f.cast = undefined;
  if (f.resource < a.cost) {
    text(match, i, 'info', `NOT ENOUGH ${RESOURCE_NAMES[match.tables[i].kit.resource]}`);
    play(f, 'idle', 'idle');
    return;
  }
  f.resource -= a.cost;
  f.cooldowns[n] = a.cooldown;
  f.ability = n;
  play(f, 'ability', `ability${n as SlotIndex}`);
  if (a.kind !== 'bolt') {
    f.hitDone = true;
    fire(match, i, n);
  }
}

/** The charge or rush in flight: it runs at the target and lands on arrival. */
function dashes(match: Match, i: 0 | 1): void {
  const f = match.fighters[i];
  if (f.state !== 'dash' || !f.dash) return;
  const ti = other(i);
  const o = match.fighters[ti];
  const a = abilityOf(match, i, f.dash.ability);
  f.dash.t++;
  const toward: 1 | -1 = o.x >= f.x ? 1 : -1;
  f.facing = toward;
  f.x += toward * DASH_SPEED;
  let arrived: boolean;
  if (a.kind === 'rush') arrived = Math.abs(f.x - f.dash.fromX) >= a.range || f.dash.t >= DASH_LIMIT;
  else arrived = Math.abs(o.x - f.x) <= contactOf(match) + DASH_STOP || f.dash.t >= DASH_LIMIT;
  if (Math.abs(f.x) >= HALF) arrived = true;
  if (!arrived) return;
  const n = f.dash.ability;
  f.dash = undefined;
  play(f, 'ability', `ability${n as SlotIndex}`);
  f.hitDone = true;
  if (inReach(match, f, o, ABILITY_MELEE_RANGE, true)) {
    strike(match, i, ti, { damage: a.damage, roll: 'none', ability: a, pushback: PUSHBACK.charge, hitstop: 6, from: sideOf(o, f.x), contact: true, heavy: true }, toward, o.x, 1.3 + o.z);
  }
}

type Roll = 'melee' | 'ranged' | 'spell' | 'none';
type Outcome = 'miss' | 'dodge' | 'parry' | 'block' | 'crit' | 'hit';

interface Blow {
  damage: number;
  roll: Roll;
  /** Undefined for an auto-attack. */
  ability: ResolvedAbility | undefined;
  /** How far the blow strays either way, when not its ability's or its weapon's (a ranged weapon's blow by hand). */
  spread?: number;
  pushback: number;
  hitstop: number;
  /** The side of the target it comes from, -1 or +1 along x, when it can be blocked; a spell cannot. */
  from?: 1 | -1;
  /** Struck by hand: a swing, a melee ability, a charge's arrival. */
  contact?: boolean;
  /** KOMBAT: the longer hitstun, for the string's last blow and an ability's. */
  heavy?: boolean;
  knockdown?: boolean;
}

/** The side of `target` that a blow from `x` comes from. */
function sideOf(target: Fighter, x: number): 1 | -1 {
  return x === target.x ? target.facing : x > target.x ? 1 : -1;
}

/** One draw on the hit table. */
export function rollHit(match: Match, ai: 0 | 1, ti: 0 | 1, roll: Roll): Outcome {
  if (roll === 'none') return 'hit';
  const attacker = match.fighters[ai];
  const target = match.fighters[ti];
  const table = rulesOf(match).hitTable;
  const r = nextRandom(match);
  let edge = 0;
  const step = (chance: number): boolean => {
    edge += chance;
    return r < edge;
  };
  if (roll === 'spell') {
    if (step(table.spellMiss)) return 'miss';
    if (step(table.crit)) return 'crit';
    return 'hit';
  }
  if (step(table.miss)) return 'miss';
  const canAvoid = !helpless(target) && target.state !== 'cast';
  if (canAvoid) {
    if (step(table.dodge + (target.evasionT > 0 ? table.evasion : 0))) return 'dodge';
    const facingAttacker = target.facing * (attacker.x - target.x) >= 0;
    if (roll === 'melee' && facingAttacker) {
      if (step(table.parry)) return 'parry';
      if (match.tables[ti].weapon.shield && step(table.block)) return 'block';
    }
  }
  if (step(table.crit)) return 'crit';
  return 'hit';
}

/**
 * Takes `amount` off `ti`'s health (the shield first), shows the number and flinches them.
 * A blow interrupts a cast and breaks a fear. Returns what reached their health.
 */
function damage(match: Match, ai: 0 | 1, ti: 0 | 1, amount: number, kind: 'damage' | 'crit' | 'dot' | 'block', spell?: string): number {
  const target = match.fighters[ti];
  const attacker = match.fighters[ai];
  if (target.state === 'death') return 0;
  let left = amount;
  if (target.absorb > 0 && left > 0) {
    const absorbed = Math.min(target.absorb, left);
    target.absorb -= absorbed;
    left -= absorbed;
    if (target.absorb === 0) target.absorbT = 0;
    text(match, ti, 'absorb', `ABSORB ${absorbed}`, ai);
  }
  // Practice: any blow that lands puts off the refill, and nobody is knocked out.
  if (match.practice && amount > 0) match.practice.quiet[ti] = 0;
  if (left > 0) {
    target.hp = Math.max(match.practice ? 1 : 0, target.hp - left);
    target.tookDamage = true;
    text(match, ti, kind, kind === 'block' ? `BLOCK ${left}` : String(left), ai, spell);
    if (match.tables[ti].kit.resource === 'rage') target.resource = Math.min(MAX_RESOURCE, target.resource + RAGE_ON_HIT);
  }
  if (kind === 'dot') {
    // A tick of damage over time adds to the string it falls in; it is no hit of its own.
    if (match.practice && ai === 0 && ti === 1 && left > 0 && match.practice.meter.live) {
      meterAdd(match, match.tables[ai].kit.abilities.find((a) => a.id === spell)?.name ?? spell ?? 'Damage over time', left, false);
    }
    return left;
  }
  if (target.cast && target.state === 'cast' && left > 0 && target.cast.delays < CAST_DELAYS) {
    target.cast.t = Math.max(0, target.cast.t - CAST_DELAY);
    target.cast.delays++;
  }
  if (target.state === 'fear') {
    target.fearT = 0;
    play(target, 'idle', 'idle');
  }
  // The wound shows on every blow that lands, unless the target is mid-ability or still has a swing to land.
  const flinches = target.state === 'idle' || target.state === 'walk' || target.state === 'back' || target.state === 'hit' || target.state === 'dodge' || target.state === 'parry'
    || (target.state === 'attack' && target.hitDone);
  if (left > 0 && flinches) play(target, 'hit', kind === 'crit' ? 'crit' : 'hit');
  void attacker;
  return left;
}

function stun(match: Match, ti: 0 | 1, frames: number): void {
  const target = match.fighters[ti];
  if (target.state === 'death') return;
  if (target.state === 'dazed') {
    text(match, ti, 'immune', 'IMMUNE', other(ti));
    return;
  }
  target.stunT = Math.max(target.stunT, frames);
  cancelCast(target);
  target.dash = undefined;
  target.fearT = 0;
  if (target.airborne) {
    target.knockdownOnLand = true;
  } else {
    play(target, 'stun', 'dazed');
  }
  text(match, ti, 'status', 'STUNNED', other(ti));
}

function fear(match: Match, ti: 0 | 1, frames: number): void {
  const target = match.fighters[ti];
  if (target.state === 'death') return;
  if (target.state === 'dazed' || target.state === 'stun') {
    text(match, ti, 'immune', 'IMMUNE', other(ti));
    return;
  }
  target.fearT = frames;
  cancelCast(target);
  target.dash = undefined;
  play(target, 'fear', 'walk');
  text(match, ti, 'status', 'FEARED', other(ti));
}

/**
 * A blow from `ai` reaches `ti`: rolled on the hit table, then its damage and the ability's effects.
 * In the finish phase an ability on the dazed loser is the fatality; an auto-attack just drops them.
 */
function strike(match: Match, ai: 0 | 1, ti: 0 | 1, blow: Blow, dir: number, sparkX: number, sparkZ: number): number {
  const attacker = match.fighters[ai];
  const target = match.fighters[ti];
  if (target.state === 'death') return 0;
  const a = blow.ability;

  if (match.phase === 'finish' && target.state === 'dazed') {
    target.hp = 0;
    target.tookDamage = true;
    target.vx = dir * blow.pushback;
    play(target, 'death', 'death');
    spark(match, sparkX, sparkZ, a ? 'crit' : 'hit');
    if (a) {
      play(attacker, 'finisher', 'finisher');
      showBanner(match, BRAND.fatality, undefined, KO_SLOWMO.frames + BANNER_LIFE);
    } else {
      showBanner(match, BRAND.ko, undefined, KO_SLOWMO.frames + BANNER_LIFE);
    }
    knockout(match, ai);
    return blow.damage;
  }

  // KOMBAT: a fighter who is down cannot be hit again until up; a blow held on the guard is only chip.
  const rules = rulesOf(match);
  if (!rules.hitsDown && target.state === 'knockdown') {
    meterBlow(match, ai, blowName(a, blow.roll), 'immune', 0, 0, false);
    return 0;
  }
  // The first frames of a backdash slip any blow struck by hand.
  if (rules.dash && blow.contact && target.state === 'backdash' && target.dashT <= rules.dash.invulnerable) {
    meterBlow(match, ai, blowName(a, blow.roll), 'immune', 0, 0, false);
    return 0;
  }
  if (guarding(match, ti, blow.from)) return blocked(match, ai, ti, blow, dir, sparkX, sparkZ);
  // Already reeling: this blow carries the combo on.
  const reeling = target.hitstun > 0 || target.knockdownOnLand;

  let outcome = rollHit(match, ai, ti, blow.roll);
  // The riposte: the next melee ability after a parry cannot fail.
  if (a && a.kind === 'melee' && attacker.riposteT > 0) {
    outcome = 'crit';
    attacker.riposteT = 0;
  }
  switch (outcome) {
    case 'miss':
      text(match, ti, 'miss', 'MISS', ai);
      meterBlow(match, ai, blowName(a, blow.roll), 'miss', 0, 0, false);
      return 0;
    case 'dodge':
      text(match, ti, 'dodge', 'DODGE', ai);
      meterBlow(match, ai, blowName(a, blow.roll), 'dodge', 0, 0, false);
      if (target.state !== 'attack' && target.state !== 'ability') play(target, 'dodge', 'dodge');
      return 0;
    case 'parry':
      text(match, ti, 'parry', 'PARRY', ai);
      meterBlow(match, ai, blowName(a, blow.roll), 'parry', 0, 0, false);
      if (target.state !== 'attack' && target.state !== 'ability') play(target, 'parry', 'parry');
      target.riposteT = RIPOSTE_FRAMES;
      attacker.hitstop = Math.max(attacker.hitstop, 4);
      spark(match, sparkX, sparkZ, 'parry');
      return 0;
    default:
      break;
  }
  // It landed: a spell or a shot shows where, damage or none (a damage-over-time spell starts at 0).
  if (a || blow.roll === 'ranged') spellEvent(match, ai, a ? a.id : 'shot', 'impact', sparkX, sparkZ);

  // Every blow is rolled in its range, a weapon's or a spell's: no two land quite alike.
  const spread = a ? a.spread : (blow.spread ?? match.tables[ai].weapon.spread);
  let amount = blow.damage > 0 ? Math.max(1, Math.round(blow.damage * (1 + spread * (2 * nextRandom(match) - 1)))) : 0;
  let kind: 'damage' | 'crit' | 'block' = 'damage';
  if (outcome === 'crit') {
    const crit = rulesOf(match).crit;
    amount = Math.round(amount * (blow.roll === 'spell' ? crit.spell : crit.melee));
    kind = 'crit';
  } else if (outcome === 'block') {
    amount = Math.round(amount * BLOCK_FACTOR);
    kind = 'block';
  }
  const wasCasting = target.cast !== undefined;
  if (amount > 0) {
    target.vx = dir * blow.pushback * (outcome === 'block' ? 0.5 : 1);
    const stop = blow.hitstop + (outcome === 'crit' ? 6 : 0);
    target.hitstop = Math.max(target.hitstop, stop);
    attacker.hitstop = Math.max(attacker.hitstop, stop);
    spark(match, sparkX, sparkZ, outcome === 'block' ? 'block' : outcome === 'crit' ? 'crit' : blow.roll === 'spell' ? 'spell' : 'hit');
    if (target.airborne) target.knockdownOnLand = true;
    const dealt = damage(match, ai, ti, amount, kind, a?.id);
    meterBlow(match, ai, blowName(a, blow.roll), dealt > 0 ? outcome : 'absorb', amount, dealt, reeling);
    if (rules.hitstun.light > 0) stagger(match, ai, ti, blow, outcome === 'crit', reeling);
  }

  // What the hit earns the attacker.
  const kit = match.tables[ai].kit;
  if (kit.resource === 'rage' || kit.resource === 'fury' || kit.resource === 'runic') {
    let gain = a ? a.gain : 0;
    if (!a && blow.roll === 'melee' && kit.resource !== 'runic') {
      const w = match.tables[ai].weapon.wielding;
      gain = w === 'twoHand' || w === 'long' ? GAIN_ON_SWING.twoHand : GAIN_ON_SWING.oneHand;
    }
    if (gain > 0) attacker.resource = Math.min(MAX_RESOURCE, attacker.resource + gain);
  }
  if (!a) return amount;

  // The ability's effects.
  if (a.interrupt && wasCasting) {
    cancelCast(target);
    target.lockoutT = LOCKOUT_FRAMES;
    text(match, ti, 'status', 'INTERRUPTED', ai);
  }
  if (a.stun > 0) stun(match, ti, a.stun);
  if (a.fear > 0) fear(match, ti, a.fear);
  if (a.slow > 0) {
    target.slowT = Math.max(target.slowT, a.slow);
    text(match, ti, 'status', 'SLOWED', ai);
  }
  if (a.dot) {
    const existing = target.dots.find((d) => d.name === a.id);
    if (existing) {
      existing.ticksLeft = a.dot.ticks;
      existing.nextTick = DOT_TICK_FRAMES;
    } else {
      target.dots.push({ name: a.id, damage: a.dot.damage, ticksLeft: a.dot.ticks, nextTick: DOT_TICK_FRAMES, source: ai });
    }
    if (amount === 0) text(match, ti, 'status', a.short, ai);
  }
  if (a.heal > 0 && a.kind !== 'self') heal(match, ai, a.heal);
  return amount;
}

/** Can `ti` take a blow from side `from` on the guard? Under KOMBAT: on the ground, holding away from it, free to act or already blocking. */
function guarding(match: Match, ti: 0 | 1, from: 1 | -1 | undefined): boolean {
  const t = match.fighters[ti];
  if (!rulesOf(match).block || from === undefined || match.phase !== 'fight') return false;
  if (t.airborne || t.hitstun > 0 || t.held !== -from) return false;
  if (t.state === 'block') return true;
  return t.lag === 0 && (t.state === 'idle' || t.state === 'walk' || t.state === 'back' || t.state === 'hit' || t.state === 'dodge' || t.state === 'parry');
}

/** A blow on the guard: a fifth of it gets through, the blocker is held a few frames in the block, and nothing else of it lands. */
function blocked(match: Match, ai: 0 | 1, ti: 0 | 1, blow: Blow, dir: number, sparkX: number, sparkZ: number): number {
  const attacker = match.fighters[ai];
  const target = match.fighters[ti];
  const guard = rulesOf(match).block!;
  const chip = blow.damage > 0 ? Math.max(1, Math.round(blow.damage * guard.chip)) : 0;
  target.vx = dir * blow.pushback * 0.5;
  target.hitstop = Math.max(target.hitstop, blow.hitstop);
  attacker.hitstop = Math.max(attacker.hitstop, blow.hitstop);
  spark(match, sparkX, sparkZ, 'block');
  if (blow.ability || blow.roll === 'ranged') spellEvent(match, ai, blow.ability ? blow.ability.id : 'shot', 'impact', sparkX, sparkZ);
  play(target, 'block', 'parry');
  target.lag = guard.stun;
  const dealt = chip > 0 ? damage(match, ai, ti, chip, 'block') : 0;
  if (chip === 0) text(match, ti, 'block', 'BLOCK', ai);
  meterBlow(match, ai, blowName(blow.ability, blow.roll), 'block', chip, dealt, false);
  return Math.max(chip, 1);
}

/**
 * KOMBAT's hitstun: a blow that lands holds the victim out of action, so the next one combos;
 * the string's last knocks them down. Counts the combo and floats it over the attacker.
 */
function stagger(match: Match, ai: 0 | 1, ti: 0 | 1, blow: Blow, crit: boolean, reeling: boolean): void {
  const target = match.fighters[ti];
  const rules = rulesOf(match);
  if (target.state === 'death' || target.state === 'dazed') return;
  target.hitstun = blow.heavy ? rules.hitstun.heavy : rules.hitstun.light;
  target.chainPress = false;
  target.chainT = 0;
  target.queued = false;
  if (blow.knockdown) {
    if (target.airborne) target.knockdownOnLand = true;
    else play(target, 'knockdown', 'knockdown');
  } else if (!target.airborne && target.state !== 'knockdown' && target.state !== 'stun' && target.state !== 'fear' && target.state !== 'dash' && target.state !== 'finisher') {
    play(target, 'hit', crit ? 'crit' : 'hit');
  }
  const count = reeling ? match.combo[ai] + 1 : 1;
  match.combo[ai] = count;
  if (count < 2) return;
  match.texts = match.texts.filter((t) => !(t.kind === 'combo' && t.side === ai));
  text(match, ai, 'combo', `${count} HITS`, ai);
}

/** The knockout: slow motion, the round goes to `winner`. */
function knockout(match: Match, winner: 0 | 1): void {
  match.roundWinner = winner;
  match.fighters[winner].wins++;
  match.slowmo = KO_SLOWMO.rate;
  match.projectiles.length = 0;
  match.sequence = undefined;
  setPhase(match, 'ko');
}

/*
 * The fatality. During the finish the winner's keys are read as the class sequence: a key that
 * matches the next step lights it (an attack or ability key is taken, so it swings nothing), a
 * wrong key starts over and locks the keys for half a second, a step more than 1.5 s after the
 * last starts over too. The whole sequence starts the scene: beats off the tick clock, the
 * winner's and loser's poses, motions and blows scripted in fatalities.ts, then DISHONOR! with
 * the fatality's name and the usual knockout.
 */

/** Reads the winner's inputs for the sequence and returns what is left for the fight. */
function readSequence(match: Match, i: 0 | 1, inputs: Inputs): Inputs {
  const s = match.sequence!;
  const f = match.fighters[i];
  const sequence = match.tables[i].fatality.spec.sequence;
  if (s.penaltyT > 0) s.penaltyT--;
  if (s.windowT > 0 && --s.windowT === 0) s.progress = 0;

  // This tick's presses, as tokens: a direction relative to the way the winner faces, the attack key, an ability.
  const pressed: SequenceToken[] = [];
  const towards = (key: 'left' | 'right'): SequenceToken => (directionOf('back', f.facing) === key ? 'back' : 'forward');
  if (inputs.left && !s.was.left) pressed.push(towards('left'));
  if (inputs.right && !s.was.right) pressed.push(towards('right'));
  if (inputs.attack && !s.was.attack) pressed.push('attack');
  inputs.abilities.forEach((on, n) => {
    if (on) pressed.push(`ability${(n + 1) as 1 | 2 | 3}`);
  });
  s.was = { left: inputs.left, right: inputs.right, attack: inputs.attack };
  if (!inputs.attack) s.attackHeld = false;

  let out = inputs;
  const copy = (): Inputs => {
    if (out === inputs) out = { ...inputs, abilities: [...inputs.abilities] };
    return out;
  };
  if (s.attackHeld) copy().attack = false;

  for (const token of pressed) {
    if (s.penaltyT > 0) continue;
    if (token === sequence[s.progress]) {
      s.progress++;
      s.windowT = STEP_FRAMES;
      if (token === 'attack') {
        copy().attack = false;
        s.attackHeld = true;
      } else if (token.startsWith('ability')) {
        copy().abilities[Number(token.slice(7)) - 1] = false;
      }
      if (s.progress >= sequence.length) {
        startFatality(match, i);
        break;
      }
    } else if (s.progress > 0 || directionOf(token, f.facing) === undefined) {
      // A wrong key, once the sequence has begun; a step before it has is just walking.
      s.progress = 0;
      s.windowT = 0;
      s.penaltyT = PENALTY_FRAMES;
      s.fails++;
    }
  }
  return out;
}

/** How far into a pulling beat the loser is dragged in. */
const PULL_AT = 0.35;
/** A fatality's spark sits on the loser's chest: this much of their height up. */
const CHEST = 0.62;

function fatalityBeat(match: Match): Beat {
  const winner = match.roundWinner ?? 0;
  return match.tables[winner].fatality.spec.beats[match.fatality!.beat]!;
}

function startFatality(match: Match, winner: 0 | 1): void {
  const w = match.fighters[winner];
  const l = match.fighters[other(winner)];
  match.sequence = undefined;
  match.banner = undefined;
  match.projectiles.length = 0;
  w.z = 0;
  w.vz = 0;
  w.vx = 0;
  w.airVx = 0;
  w.airborne = false;
  w.knockdownOnLand = false;
  w.airAttack = false;
  w.hitstop = 0;
  w.cast = undefined;
  w.dash = undefined;
  w.queued = false;
  w.auto = false;
  w.buffered = -1;
  w.bufferedT = 0;
  l.vx = 0;
  l.hitstop = 0;
  match.fatality = { beat: 0, t: 0, total: 0, fromX: w.x, hits: 0 };
  setPhase(match, 'fatality');
  beginBeat(match, 0);
}

/** The loser takes the beat's part: a flinch, a knockdown, the death. */
function victim(match: Match, k: number, beat: Beat): void {
  if (!beat.loser) return;
  const l = match.fighters[other(match.roundWinner ?? 0)];
  l.state = beat.loser.state;
  l.move = `victim${k}`;
  l.t = 0;
}

function beginBeat(match: Match, k: number): void {
  const winner = match.roundWinner ?? 0;
  const w = match.fighters[winner];
  const l = match.fighters[other(winner)];
  const run = match.fatality!;
  const beat = match.tables[winner].fatality.spec.beats[k]!;
  run.beat = k;
  run.t = 0;
  run.fromX = w.x;
  w.state = 'finisher';
  w.move = `fatality${k}`;
  w.t = 0;
  match.slowmo = beat.slowmo ?? 1;
  if (beat.motion === 'behind') {
    // A step behind the target, or in front of them when the wall is at their back.
    const toward: 1 | -1 = l.x >= w.x ? 1 : -1;
    const behind = l.x + toward * (contactOf(match) + 0.3);
    w.x = Math.abs(behind) <= HALF ? behind : l.x - toward * (contactOf(match) + 0.3);
    w.facing = w.x < l.x ? 1 : -1;
  }
  if (!beat.impact) victim(match, k, beat);
}

/** One tick of the scene: clocks, the winner's motion, the beat's blows, the next beat or the end. */
function fatalityStep(match: Match): void {
  const run = match.fatality!;
  const winner = match.roundWinner ?? 0;
  const w = match.fighters[winner];
  const l = match.fighters[other(winner)];
  const beat = fatalityBeat(match);
  const toward: 1 | -1 = l.x >= w.x ? 1 : -1;

  // The winner's clip is fitted to the beat, its blow on the beat's impact tick (fatalities.ts);
  // the loser's runs at the beat's time scale, round again if it loops, else held at its end.
  w.t = clipTime(beat, run.t + 1, durationOf(match, winner), match.tables[winner].fatality.blow[run.beat] ?? 0.5, match.slowmo);
  l.t += TICK_MS * match.slowmo;
  const losing = durationOf(match, other(winner));
  if (moveOf(match, other(winner), l.move).loop && losing > 0 && l.t >= losing) l.t %= losing;

  const s = run.t / beat.frames;
  switch (beat.motion) {
    case 'dash': {
      // The run covers the ground over the whole beat, arriving as it ends, so the feet are never running on the spot.
      const target = l.x - toward * contactOf(match);
      if (Math.abs(l.x - run.fromX) > contactOf(match)) w.x = run.fromX + (target - run.fromX) * Math.min(1, (run.t + 1) / beat.frames);
      break;
    }
    case 'leap': {
      const target = l.x - toward * contactOf(match);
      w.x = run.fromX + (target - run.fromX) * s;
      w.z = 1.4 * 4 * s * (1 - s);
      break;
    }
    case 'retreat': {
      const target = Math.max(-HALF, Math.min(HALF, l.x - toward * 3.8));
      w.x = run.fromX + (target - run.fromX) * s;
      w.z = 0.7 * 4 * s * (1 - s);
      break;
    }
    case 'pull':
      // The grip takes hold a third of the way into the cast, then yanks.
      if (s >= PULL_AT && Math.abs(l.x - w.x) > contactOf(match)) l.x -= toward * 0.3;
      break;
    default:
      break;
  }
  if (beat.motion !== 'leap' && beat.motion !== 'retreat') w.z = 0;

  // The blow lands, and lands again for a volley or a channel: each one jolts a flinching loser afresh.
  if (beat.impact) {
    const at = impactFrame(beat);
    const again = beat.repeat !== undefined && run.t > at && (run.t - at) % beat.repeat === 0;
    if (run.t === at || again) {
      spark(match, l.x, CHEST * match.tables[other(winner)].stature + l.z, beat.impact);
      run.hits++;
      if (run.t === at || beat.loser?.state === 'hit') victim(match, run.beat, beat);
      if (run.t === at && beat.recoil) l.vx = toward * beat.recoil;
    }
  }

  run.t++;
  run.total++;
  if (run.t < beat.frames) return;
  const beats = match.tables[winner].fatality.spec.beats;
  if (run.beat + 1 < beats.length) beginBeat(match, run.beat + 1);
  else endFatality(match);
}

/** The scene is over: the loser is dead, DISHONOR! names the fatality, the round is won. */
function endFatality(match: Match): void {
  const winner = match.roundWinner ?? 0;
  const l = match.fighters[other(winner)];
  l.hp = 0;
  if (l.state !== 'death') play(l, 'death', 'death');
  showBanner(match, BRAND.fatality, match.tables[winner].fatality.spec.name.toUpperCase(), KO_SLOWMO.frames + BANNER_LIFE);
  knockout(match, winner);
}

/** Swings and ability animations reaching their window. */
function attacks(match: Match, i: 0 | 1): void {
  const f = match.fighters[i];
  if (f.hitDone || f.hitstop > 0) return;
  if (f.state !== 'attack' && f.state !== 'ability') return;
  const ti = other(i);
  const target = match.fighters[ti];
  const table = match.tables[i];
  const at = f.t / durationOf(match, i);

  if (f.state === 'attack') {
    const hit = swingOf(match, i);
    if (at < hit.from) return;
    if (table.weapon.ranged && !f.close) {
      f.hitDone = true;
      launch(match, i, -1, table.weapon.damage);
      return;
    }
    if (at > hit.to) {
      f.hitDone = true;
      meterBlow(match, i, 'Melee', 'whiff', 0, 0, false);
      return;
    }
    // A jumping attack reaches down: a target ahead, or just under, no higher than the attacker.
    if (f.airAttack) {
      const ahead = f.facing * (target.x - f.x);
      if (ahead < -AIR_UNDER || ahead > hit.reach + contactOf(match) - BODY || target.z > f.z + 0.5) return;
    } else if (!inReach(match, f, target, hit.reach, false)) {
      return;
    }
    f.hitDone = true;
    // The string's blows hit as hard as their share of the weapon; the last pushes twice as far and knocks down.
    const rules = rulesOf(match);
    const last = rules.chain.length > 1 && f.chain === rules.chain.length - 1;
    const blow: Blow = {
      // Unrounded: the blow is rolled in its range and rounded once, as every other blow is.
      damage: (f.close ? table.weapon.close!.damage : table.weapon.damage) * rules.chain[f.chain]!,
      roll: 'melee',
      ability: undefined,
      spread: f.close ? table.weapon.close!.spread : undefined,
      pushback: PUSHBACK.swing * (last ? rules.chainEnd.pushback : 1),
      hitstop: rules.swingHitstop,
      from: sideOf(target, f.x),
      contact: true,
      heavy: last,
      knockdown: last && rules.chainEnd.knockdown,
    };
    const [sx, sz] = impactAt(match, i, ti, f.facing);
    f.connected = strike(match, i, ti, blow, f.facing, sx, sz) > 0;
    return;
  }

  const a = abilityOf(match, i, f.ability);
  if (a.kind === 'bolt') {
    if (at < BOLT_AT) return;
    f.hitDone = true;
    launch(match, i, f.ability, a.damage);
    return;
  }
  if (a.kind !== 'melee') {
    f.hitDone = true;
    return;
  }
  const window = abilityWindow(match, i);
  if (at < window.from) return;
  if (at > window.to) {
    f.hitDone = true;
    meterBlow(match, i, a.name, 'whiff', 0, 0, false);
    return;
  }
  if (!inReach(match, f, target, a.range + REACH_SLACK, a.both)) return;
  f.hitDone = true;
  const dir = target.x >= f.x ? 1 : -1;
  const [sx, sz] = impactAt(match, i, ti, dir);
  strike(match, i, ti, { damage: a.damage, roll: 'melee', ability: a, pushback: PUSHBACK.ability, hitstop: 12, from: sideOf(target, f.x), contact: true, heavy: true }, dir, sx, sz);
}

function projectiles(match: Match): void {
  const alive: Projectile[] = [];
  for (const p of match.projectiles) {
    p.x += p.vx * match.slowmo;
    p.t++;
    const ti = other(p.owner);
    const target = match.fighters[ti];
    let gone = Math.abs(p.x) > HALF + 1;
    if (!gone && target.state !== 'death' && Math.abs(target.x - p.x) < PROJECTILE_HIT && target.z < 1.0) {
      const a = p.ability >= 0 ? abilityOf(match, p.owner, p.ability) : undefined;
      const dir = Math.sign(p.vx) || 1;
      strike(match, p.owner, ti, { damage: p.damage, roll: a ? 'spell' : 'ranged', ability: a, pushback: a ? PUSHBACK.bolt : PUSHBACK.spell, hitstop: 5, from: dir > 0 ? -1 : 1 }, dir, p.x, p.z);
      gone = true;
    }
    if (!gone) alive.push(p);
  }
  match.projectiles = alive;
}

function physics(match: Match): void {
  const [a, b] = match.fighters;
  for (let i = 0 as 0 | 1; i < 2; i++) {
    const f = match.fighters[i];
    if (f.hitstop > 0) continue;
    // Pushback.
    f.x += f.vx * match.slowmo;
    f.vx *= 0.82;
    if (Math.abs(f.vx) < 0.001) f.vx = 0;
    // Gravity, and the leap's carry.
    if (f.airborne) {
      f.x += f.airVx * match.slowmo;
      f.z += f.vz * match.slowmo;
      f.vz -= GRAVITY * match.slowmo;
      if (f.z <= 0) {
        f.z = 0;
        f.vz = 0;
        f.airVx = 0;
        f.airborne = false;
        const attacked = f.airAttack;
        f.airAttack = false;
        if (f.state === 'death') {
          // Killed in the air: they land dead, not knocked down to get up again.
          f.knockdownOnLand = false;
        } else if (f.knockdownOnLand) {
          f.knockdownOnLand = false;
          if (f.stunT > 0) play(f, 'stun', 'dazed');
          else play(f, 'knockdown', 'knockdown');
        } else if (attacked) {
          // Out of a jumping attack the landing takes a moment to recover from.
          play(f, 'idle', 'jumpEnd');
          f.lag = rulesOf(match).airAttack?.recover ?? 0;
        } else if (f.state === 'jump') {
          play(f, 'idle', 'jumpEnd');
        }
      }
    }
  }
  // Walls.
  for (const f of match.fighters) f.x = Math.min(HALF, Math.max(-HALF, f.x));
  // Bodies do not overlap: the one in the corner stays, the other gives way.
  const gap = Math.abs(a.x - b.x);
  const contact = contactOf(match);
  if (gap < contact) {
    const push = (contact - gap) / 2;
    const left = a.x <= b.x ? a : b;
    const right = left === a ? b : a;
    const leftWall = left.x - push < -HALF;
    const rightWall = right.x + push > HALF;
    if (leftWall && !rightWall) right.x = left.x + contact;
    else if (rightWall && !leftWall) left.x = right.x - contact;
    else {
      left.x -= push;
      right.x += push;
    }
    for (const f of match.fighters) f.x = Math.min(HALF, Math.max(-HALF, f.x));
  }
  // Grounded fighters face each other; a feared one faces away.
  for (let i = 0 as 0 | 1; i < 2; i++) {
    const f = match.fighters[i];
    const o = match.fighters[other(i)];
    if (f.airborne || f.hitstop > 0) continue;
    if (f.state === 'death' || f.state === 'dazed' || f.state === 'knockdown' || f.state === 'stun' || f.state === 'dash') continue;
    // The fatality's victim keeps the way they faced: a rogue steps behind them.
    if (match.phase === 'fatality' && i !== match.roundWinner) continue;
    const toward: 1 | -1 = o.x > f.x ? 1 : o.x < f.x ? -1 : f.facing;
    f.facing = f.state === 'fear' ? (toward === 1 ? -1 : 1) : toward;
  }
}

/** hp 0 in the fight phase: the loser is dazed, the winner has FINISH_FRAMES to finish them. */
function checkFinish(match: Match): void {
  // Practice has no knockout: health stops at 1 (damage) and nobody is finished.
  if (match.phase !== 'fight' || match.practice) return;
  const [a, b] = match.fighters;
  if (a.hp > 0 && b.hp > 0) return;
  const loser: 0 | 1 = a.hp <= 0 && b.hp <= 0 ? (a.hp < b.hp ? 0 : 1) : a.hp <= 0 ? 0 : 1;
  const winner = other(loser);
  const l = match.fighters[loser];
  l.hp = 0;
  l.z = 0;
  l.vz = 0;
  l.airVx = 0;
  l.airborne = false;
  l.knockdownOnLand = false;
  l.airAttack = false;
  l.hitstop = 0;
  l.cast = undefined;
  l.dash = undefined;
  l.dots.length = 0;
  l.stunT = 0;
  l.fearT = 0;
  play(l, 'dazed', 'dazed');
  const w = match.fighters[winner];
  w.hitstop = 0;
  w.dots.length = 0;
  w.stunT = 0;
  w.fearT = 0;
  // Nothing the winner had in flight lands by itself: a cast about to go off, a dash, a swing or
  // bolt mid-animation, or a queued press would be the plain finisher before the sequence could
  // be entered. The window is theirs to use.
  w.cast = undefined;
  w.dash = undefined;
  w.hitDone = true;
  w.buffered = -1;
  w.bufferedT = 0;
  w.queued = false;
  w.hitstun = 0;
  w.lag = 0;
  w.dashWant = 0;
  if (w.state === 'stun' || w.state === 'fear' || w.state === 'cast' || w.state === 'dash' || w.state === 'run' || w.state === 'backdash') play(w, 'idle', 'idle');
  match.projectiles.length = 0;
  match.roundWinner = winner;
  // The sequence starts clean: a key held through the knockdown is not a press.
  match.sequence = { progress: 0, windowT: 0, penaltyT: 0, fails: 0, was: { left: false, right: false, attack: w.attackWas }, attackHeld: false };
  setPhase(match, 'finish');
  showBanner(match, BRAND.finish, undefined, FINISH_FRAMES);
}

/** The timer ran out: the higher hp wins; a tie goes to nobody and the round is fought again. */
function timeout(match: Match): void {
  const [a, b] = match.fighters;
  if (a.hp === b.hp) {
    match.roundWinner = undefined;
    setPhase(match, 'roundEnd');
    return;
  }
  const winner: 0 | 1 = a.hp > b.hp ? 0 : 1;
  const l = match.fighters[other(winner)];
  l.knockdownOnLand = false;
  l.stunT = 0;
  l.fearT = 0;
  l.cast = undefined;
  l.dash = undefined;
  play(l, 'death', 'death');
  match.projectiles.length = 0;
  knockout(match, winner);
}

function endRound(match: Match): void {
  const winner = match.roundWinner;
  match.slowmo = 1;
  setPhase(match, 'roundEnd');
  if (winner === undefined) return;
  const w = match.fighters[winner];
  w.hitstop = 0;
  w.cast = undefined;
  w.dash = undefined;
  play(w, 'win', 'win');
  const flawless = !w.tookDamage;
  showBanner(match, BRAND.roundWin(match.names[winner]), flawless ? BRAND.flawless : undefined, ROUND_END_FRAMES);
}

function nextRoundOrMatch(match: Match): void {
  const winner = match.roundWinner;
  if (winner !== undefined && match.fighters[winner].wins >= ROUNDS_TO_WIN) {
    match.winner = winner;
    setPhase(match, 'matchEnd');
    // The mak'gora won: the winner turns to the crowd (drawn in Fight) and dances until the rematch.
    play(match.fighters[winner], 'win', 'dance');
    showBanner(match, BRAND.matchWin(match.names[winner]), undefined, Number.POSITIVE_INFINITY);
    return;
  }
  match.round++;
  resetRound(match);
}

function phases(match: Match): void {
  switch (match.phase) {
    case 'intro':
      if (match.phaseT === INTRO_FRAMES - 60) showBanner(match, BRAND.fight, undefined, 60);
      if (match.phaseT >= INTRO_FRAMES) {
        setPhase(match, 'fight');
        for (const f of match.fighters) if (f.state === 'intro') play(f, 'idle', 'idle');
      }
      return;
    case 'fight':
      // Practice has no round clock.
      if (match.practice) return;
      if (match.timer > 0) match.timer--;
      if (match.timer === 0) timeout(match);
      return;
    case 'finish':
      if (match.phaseT >= FINISH_FRAMES) {
        const winner = match.roundWinner ?? 0;
        const loser = match.fighters[other(winner)];
        play(loser, 'death', 'death');
        showBanner(match, BRAND.ko, undefined, KO_SLOWMO.frames + BANNER_LIFE);
        knockout(match, winner);
      }
      return;
    case 'fatality':
      fatalityStep(match);
      return;
    case 'ko':
      if (match.phaseT >= KO_SLOWMO.frames) endRound(match);
      return;
    case 'roundEnd':
      if (match.phaseT >= ROUND_END_FRAMES) nextRoundOrMatch(match);
      return;
    case 'matchEnd':
      return;
  }
}

/** One 60 Hz step. Mutates `match` deterministically from its state and the two players' inputs. */
export function tick(match: Match, inputs: [Inputs, Inputs]): void {
  // (1) Phases.
  phases(match);
  const acting = match.phase === 'fight' || match.phase === 'finish';

  for (let i = 0 as 0 | 1; i < 2; i++) {
    const f = match.fighters[i];
    // (2) Cooldowns, the swing timer, regeneration, casts and the status effects run on.
    if (acting) timers(match, i);
    // In the finish the winner's keys go to the fatality sequence first; what it takes, the fight never sees.
    let given = acting ? inputs[i] : NO_INPUTS;
    if (match.phase === 'finish' && match.sequence && i === match.roundWinner) given = readSequence(match, i, given);
    // (3) The attack key and ability presses are read even when frozen, so a tap is never lost.
    readKeys(match, i, given);
    // Hitstop freezes the fighter.
    if (f.hitstop > 0) {
      f.hitstop--;
      continue;
    }
    // The fatality poses both fighters itself.
    if (match.phase === 'fatality') continue;
    // Hitstun and block stun run out; with the hitstun goes the combo against this fighter.
    if (f.hitstun > 0 && --f.hitstun === 0) match.combo[other(i)] = 0;
    if (f.lag > 0) f.lag--;
    // (4) Inputs only while fighting.
    applyInputs(match, i, given);
    // (5) Move clock and transitions.
    advanceMove(match, i);
  }

  // (6) Physics.
  physics(match);

  if (acting) {
    // (7) Dashes arrive, swings and abilities connect, bolts leave the hand.
    for (let i = 0 as 0 | 1; i < 2; i++) {
      dashes(match, i);
      attacks(match, i);
    }
    // (8) Projectiles fly.
    projectiles(match);
  } else {
    match.projectiles.length = 0;
  }

  // (9) hp 0 opens the finish.
  checkFinish(match);
  if (match.practice) practiceStep(match);

  // (10) Bookkeeping.
  for (let k = match.sparks.length - 1; k >= 0; k--) {
    const s = match.sparks[k]!;
    s.t++;
    if (s.t >= s.life) match.sparks.splice(k, 1);
  }
  for (let k = match.texts.length - 1; k >= 0; k--) {
    const s = match.texts[k]!;
    s.t++;
    if (s.t >= s.life) match.texts.splice(k, 1);
  }
  for (let k = match.spellEvents.length - 1; k >= 0; k--) {
    const e = match.spellEvents[k]!;
    e.t++;
    if (e.t >= SPELL_EVENT_LIFE) match.spellEvents.splice(k, 1);
  }
  for (const f of match.fighters) {
    f.shownHp += (f.hp - f.shownHp) * HP_EASE;
    if (Math.abs(f.shownHp - f.hp) < 0.05) f.shownHp = f.hp;
  }
  if (match.banner) {
    match.banner.t++;
    if (match.banner.t >= match.banner.life) match.banner = undefined;
  }
  match.phaseT++;
  match.frame++;
}

/**
 * Where a blow reaches, in the numbers `attacks` decides a hit by: the target is struck when its
 * feet are between `min` and `max` along x and between `low` and `high` in height while the blow is
 * `active`. `windup` is the same blow before its window opens; `ready` is no blow at all, only the
 * range the WARCRAFT auto-attack starts from. Feet to feet: take the target's body (`MoveTable.body`)
 * off the far end to draw where the weapon itself gets to.
 */
export interface Reach {
  min: number;
  max: number;
  low: number;
  high: number;
  phase: 'ready' | 'windup' | 'active';
}

/** The reach of what fighter `i` is doing: a swing, a melee ability, or standing ready. Undefined for anything else, a shot or a spell among them. */
export function reachOf(match: Match, i: 0 | 1): Reach | undefined {
  const f = match.fighters[i];
  const table = match.tables[i];
  const extra = contactOf(match) - BODY;
  // As inReach measures: ahead of the fighter up to the range, or as far behind too for a blow that strikes all round.
  const span = (range: number, both: boolean, behind = 0) => {
    const far = f.x + f.facing * (range + extra);
    const near = f.x - f.facing * (both ? range + extra : behind);
    return { min: Math.min(near, far), max: Math.max(near, far) };
  };
  const level = { low: f.z - 1.2, high: f.z + 1.2 };
  if (f.state === 'attack') {
    if (f.hitDone || (table.weapon.ranged && !f.close)) return undefined;
    const hit = swingOf(match, i);
    const at = f.t / durationOf(match, i);
    if (at > hit.to) return undefined;
    const phase = at < hit.from ? 'windup' : 'active';
    // A jumping attack reaches down: ahead or just under, to anyone no higher than the attacker.
    if (f.airAttack) return { ...span(hit.reach, false, AIR_UNDER), low: 0, high: f.z + 0.5, phase };
    return { ...span(hit.reach, false), ...level, phase };
  }
  if (f.state === 'ability') {
    const a = abilityOf(match, i, f.ability);
    if (f.hitDone || a.kind !== 'melee') return undefined;
    const window = abilityWindow(match, i);
    const at = f.t / durationOf(match, i);
    if (at > window.to) return undefined;
    return { ...span(a.range + REACH_SLACK, a.both), ...level, phase: at < window.from ? 'windup' : 'active' };
  }
  if (rulesOf(match).swingTimer && !table.weapon.ranged && (f.state === 'idle' || f.state === 'walk' || f.state === 'back')) {
    return { ...span(table.weapon.range, false), ...level, phase: 'ready' };
  }
  return undefined;
}

/** Seconds left on the round clock, for the HUD. */
export function secondsLeft(match: Match): number {
  return Math.ceil(match.timer / 60);
}

/** The move and time to pose fighter `i` with. */
export function poseOf(match: Match, i: 0 | 1): { sequence: number; time: number } {
  const f = match.fighters[i];
  const v = variationOf(moveOf(match, i, f.move), f.variation);
  return { sequence: v.sequence, time: Math.min(f.t, v.duration) };
}
