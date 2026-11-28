import { BRAND } from '../../engine/brand';
import type { BlowOutcome, Practice, Tally } from '../../engine/engine';
import { DUMMY_WORDS, type InputRow } from '../../engine/practice';
import { KEY_LABELS } from '../../engine/input';
import { RULES, type RulesName } from '../../engine/rules';
import { PRACTICE_KEYS, type PracticeHandle } from '../Fight';

/*
 * The TRAINING GROUNDS' own interface over the fight: down the left edge the input strip, the
 * player's last presses with the ticks each was held; on the right a damage meter as the game's
 * add-ons draw one, bars for what the string under way is made of, then the string, the best
 * string and the last blow; under it the mode's switches, each a button and a key. Drawn by
 * FightUi from the frame it reads off the match, so it needs no loop of its own.
 */

export interface PracticeUiProps {
  practice: Practice;
  handle: PracticeHandle;
  rules: RulesName;
  /** The player's class colour, for the meter's bars. */
  colour: string;
  /** The player's icons by ability id, with the weapon's under 'attack'. */
  icons: ReadonlyMap<string, string>;
  /** The player's ability ids in slot order, and their names. */
  kit: readonly { id: string; name: string }[];
  /** The labels of the player's attack, ability and jump keys, for the strip where a picture is missing. */
  keys: { attack: string; abilities: readonly string[]; jump: string };
}

/** How the meter words each outcome, and the game's colour for it. */
const OUTCOMES: Readonly<Record<BlowOutcome, { word: string; hue: string }>> = {
  hit: { word: 'Hit', hue: 'white' },
  crit: { word: 'Critical', hue: 'gold' },
  block: { word: 'Blocked', hue: 'grey' },
  parry: { word: 'Parried', hue: 'grey' },
  dodge: { word: 'Dodged', hue: 'grey' },
  miss: { word: 'Missed', hue: 'grey' },
  absorb: { word: 'Absorbed', hue: 'blue' },
  immune: { word: 'Immune', hue: 'grey' },
  whiff: { word: 'Out of reach', hue: 'red' },
};

const hits = (n: number) => `${n} ${n === 1 ? 'hit' : 'hits'}`;
const keyOf = (code: string) => KEY_LABELS[code] ?? code.replace(/^Key/, '');

/** The string as a damage meter lists it: a bar per source, the biggest first, as wide as its share of the biggest. */
function Bars({ tally, colour }: { tally: Tally; colour: string }) {
  const lines = [...tally.lines].sort((a, b) => b.damage - a.damage).slice(0, 4);
  const most = lines[0]?.damage ?? 0;
  if (lines.length === 0) return <div class="meter-empty">Strike the dummy.</div>;
  return (
    <div class="meter-bars">
      {lines.map((line, n) => (
        <div class="meter-bar" key={line.name}>
          <span class="fill" style={{ width: `${most > 0 ? Math.max(4, (line.damage / most) * 100) : 4}%`, background: colour }} />
          <span class="l">
            {n + 1}. {line.name}
          </span>
          <span class="r">
            {line.damage} ({tally.damage > 0 ? Math.round((line.damage / tally.damage) * 100) : 0}%)
          </span>
        </div>
      ))}
    </div>
  );
}

/** One switch: its key, what it is, and what it is set to. A click does what the key does. */
function Switch({ code, label, value, on, onClick }: { code: string; label: string; value?: string; on?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      class={`practice-switch ${on ? 'on' : ''}`}
      // A click must not take the keyboard off the stage, or the fight keys go dead.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      <b>{keyOf(code)}</b>
      <span>{label}</span>
      {value !== undefined && <em>{value}</em>}
    </button>
  );
}

/** One row of the strip: the ticks held, the direction, then what was pressed with it. */
function StripRow({ row, icons, kit, keys }: { row: InputRow; icons: ReadonlyMap<string, string>; kit: PracticeUiProps['kit']; keys: PracticeUiProps['keys'] }) {
  const idle = row.x === 0 && !row.jump && !row.attack && !row.abilities.some(Boolean);
  const button = (key: string, id: string, label: string, title: string) => {
    const url = icons.get(id);
    return url ? <img class="press" key={key} src={url} alt={title} title={title} draggable={false} /> : <span class="press key" key={key} title={title}>{label}</span>;
  };
  return (
    <div class={`strip-row ${idle ? 'idle' : ''}`}>
      <span class="frames">{row.frames}</span>
      <span class={`dir ${row.direction ?? ''}`} title={row.direction === 'back' ? 'Back: the guard' : row.direction === 'forward' ? 'Forward' : undefined}>
        {row.x < 0 ? '←' : row.x > 0 ? '→' : '·'}
      </span>
      {row.jump && <span class="press key" title="Jump">↑</span>}
      {row.attack && button('attack', 'attack', keys.attack, 'Attack')}
      {row.abilities.map((held, n) => held && button(`a${n}`, kit[n]?.id ?? '', keys.abilities[n] ?? String(n + 1), kit[n]?.name ?? `Ability ${n + 1}`))}
      {row.dash && <span class="dash">{row.dash === 'run' ? 'DASH' : 'HOP BACK'}</span>}
    </div>
  );
}

export function PracticeUi({ practice, handle, rules, colour, icons, kit, keys }: PracticeUiProps) {
  const { meter } = practice;
  const best = meter.best[rules];
  const last = meter.last;
  const outcome = last && OUTCOMES[last.outcome];
  return (
    <div class="practice">
      <div class="input-strip" aria-label="Your inputs">
        <div class="strip-head">INPUTS</div>
        {handle.rows.map((row, n) => (
          <StripRow row={row} icons={icons} kit={kit} keys={keys} key={handle.rows.length - n} />
        ))}
        {handle.rows.length === 0 && <div class="strip-row idle"><span class="frames" /><span class="dir">·</span></div>}
      </div>
      <div class="meter" aria-label="Damage meter">
        <div class="meter-title">
          <span>Damage Done</span>
          <span class="who">{BRAND.dummy}</span>
        </div>
        <Bars tally={meter.string} colour={colour} />
        <div class="meter-rows">
          <div class={`meter-row ${meter.live ? 'live' : ''}`}>
            <span class="l">{meter.live ? 'String' : 'Last string'}</span>
            <span class="m">{hits(meter.string.hits)}</span>
            <span class="r">{meter.string.damage}</span>
          </div>
          <div class="meter-row best">
            <span class="l" title={`The best string under ${RULES[rules].word} rules`}>Best</span>
            <span class="m">{hits(best.hits)}</span>
            <span class="r">{best.damage}</span>
          </div>
          <div class="meter-row">
            <span class="l">Last blow</span>
            <span class="m">{last ? last.name : 'none yet'}</span>
            <span class={`r h-${outcome?.hue ?? 'grey'}`}>{last && outcome ? (last.damage > 0 ? `${last.damage} ${outcome.word}` : outcome.word) : ''}</span>
          </div>
        </div>
        <div class="practice-switches">
          <Switch code={PRACTICE_KEYS.reset} label="Reset" onClick={handle.reset} />
          <Switch code={PRACTICE_KEYS.dummy} label="Dummy" value={DUMMY_WORDS[practice.dummy]} on={practice.dummy !== 'stand'} onClick={handle.nextDummy} />
          <Switch code={PRACTICE_KEYS.boxes} label="Reach boxes" value={handle.boxes ? 'Shown' : 'Hidden'} on={handle.boxes} onClick={handle.toggleBoxes} />
          <Switch code={PRACTICE_KEYS.rules} label="Rules" value={RULES[rules].word} onClick={handle.switchRules} />
        </div>
      </div>
    </div>
  );
}
