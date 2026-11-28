import { cpuInputs } from './cpu';
import { type DummyMode, type Inputs, type Match, noInputs } from './engine';
import type { InputAction } from './input';

/*
 * The training grounds, outside the tick: what the dummy presses, and the record of what the
 * player pressed. The match's own part of practice (no clock, no knockout, the refill, the meter)
 * is in engine.ts behind `match.practice`.
 */

/** What each of the dummy's behaviours is called on the panel. */
export const DUMMY_WORDS: Readonly<Record<DummyMode, string>> = {
  stand: 'Stands still',
  block: 'Holds block',
  jump: 'Jumps',
  cpu: 'Fights back',
};

/**
 * The dummy's inputs for this tick, as its behaviour has it: nothing, the direction away from the
 * player held (which is the guard; the engine keeps a blocking dummy from walking off), a jump
 * whenever it is on the ground, or the computer's own play. Deterministic in the match, as the
 * computer is. Call it once per tick, before `tick`.
 */
export function dummyInputs(match: Match): Inputs {
  const mode = match.practice?.dummy ?? 'stand';
  if (mode === 'cpu') return cpuInputs(match, 1);
  const out = noInputs();
  const [player, dummy] = match.fighters;
  if (mode === 'block') {
    if (player.x <= dummy.x) out.right = true;
    else out.left = true;
  } else if (mode === 'jump') {
    out.jump = !dummy.airborne;
  }
  return out;
}

/** What is held on one row of the input strip: a direction as the fighter faced it, and the buttons. */
export interface InputRow {
  /** Towards the opponent, away from them, or neither. */
  direction: 'forward' | 'back' | undefined;
  jump: boolean;
  attack: boolean;
  abilities: [boolean, boolean, boolean];
  /** A double tap the engine took for a dash began on this row: a run in, or a hop back. */
  dash: 'run' | 'backdash' | undefined;
  /** Ticks this was held without change. */
  frames: number;
  /** The direction on screen: -1 left, +1 right, 0 none. */
  x: -1 | 0 | 1;
}

/** What the player's keys hold this tick, before the reader turns a press into an edge (`InputReader.held`): the same keys the engine's inputs are read from. */
export type HeldKeys = Readonly<Record<InputAction, boolean>>;

/** The strip keeps this many rows. */
export const INPUT_ROWS = 12;
/** A row's count stops here, as a strip's does: held longer says nothing more. */
export const FRAMES_SHOWN = 999;

/**
 * The input strip's record: one row per change in what the player holds, newest first, each with
 * the ticks it lasted. Fed once a tick with the inputs the engine was given and the keys behind
 * them, so a press shorter than a tick still shows, as it still counts.
 */
export class InputLog {
  readonly rows: InputRow[] = [];
  private wasDashing = false;

  /** One tick: the inputs the engine took for fighter 0, the keys held behind them, and the match after the tick. */
  note(inputs: Inputs, held: HeldKeys, match: Match): void {
    const f = match.fighters[0];
    const left = inputs.left || held.left;
    const right = inputs.right || held.right;
    const x: -1 | 0 | 1 = left === right ? 0 : right ? 1 : -1;
    const direction = x === 0 ? undefined : x === f.facing ? 'forward' : 'back';
    const jump = inputs.jump || held.jump;
    const attack = inputs.attack || held.attack;
    const abilities: [boolean, boolean, boolean] = [inputs.abilities[0] || held.ability1, inputs.abilities[1] || held.ability2, inputs.abilities[2] || held.ability3];
    const dashing = f.state === 'run' || f.state === 'backdash';
    const dash = dashing && !this.wasDashing ? (f.state as 'run' | 'backdash') : undefined;
    this.wasDashing = dashing;

    const top = this.rows[0];
    const nothing = direction === undefined && !jump && !attack && !abilities.some(Boolean);
    const same = top !== undefined && top.direction === direction && top.jump === jump && top.attack === attack && top.abilities.every((on, n) => on === abilities[n]);
    if (same) {
      if (top.frames < FRAMES_SHOWN) top.frames++;
      if (dash) top.dash = dash;
      return;
    }
    // Hands off the keys is a row of its own only between two presses, so the strip shows the gap between them.
    if (nothing && top === undefined) return;
    this.rows.unshift({ direction, jump, attack, abilities, dash, frames: 1, x });
    if (this.rows.length > INPUT_ROWS) this.rows.length = INPUT_ROWS;
  }

  clear(): void {
    this.rows.length = 0;
    this.wasDashing = false;
  }
}
