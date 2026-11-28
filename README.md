# MAK'GORA

*Duel to the Death*

BLOOD. HONOR. EXECUTION.

A one-on-one fighting game played with World of Warcraft characters, in your browser, drawn from the game files already on your computer. No account, no server: drop your World of Warcraft folder on the page and the fighters, their gear and their animations are read from your own install and never leave your machine.

Play: https://realworldbuilder.github.io/makgorakombat/play/

The site's own address, https://realworldbuilder.github.io/makgorakombat/, is the front door (`index.html`, `demo/`): a reel of the game playing itself, the fights alone, looping full screen, with Play under it. Old links to that address with `?all` or `?demo` on them go on into the game.

The welcome page, for sharing: https://realworldbuilder.github.io/makgorakombat/welcome/ (`welcome/`, built to the landing-page-design skill).

The reel on the front door is `public/demo/reel.mp4`, recorded from `?demo` on the game's address (`src/game/demo.ts`): once a folder is open, both players are the computer, picking on the roster, drawing a stage and fighting to the execution, round and round. To record a new reel without stutter, do not capture the screen in real time: it drops frames unevenly. Step the page's clock instead: an init script replaces `performance.now`, `Date.now`, `requestAnimationFrame` and the timers with a virtual clock, then for each frame advance it one tick (1000/60 ms) and take a `Page.captureScreenshot` over the DevTools protocol, piping the pictures into ffmpeg. However slow the capture, every frame is exactly one tick apart (the current reel: three matches of `/play/?demo` at 1080p60, brought down to 960x540 at 30 fps, H.264 with no sound, about 15 MB for four minutes: `ffmpeg -i in.mp4 -an -vf fps=30,scale=960:540 -c:v libx264 -crf 35 -preset veryslow -pix_fmt yuv420p -movflags +faststart reel.mp4`). `/demo/`, where the page was first, sends its links on to the front door.

## How it plays

1. Drag your `World of Warcraft` folder onto the page (it is in `Applications` on a Mac). Chrome on a Mac is what it is made for. A folder that holds more than one game (retail beside WoW Forever, say) asks **which world** to fight in; **E** on the champion screen switches to the other.
2. **CHOOSE YOUR LEGEND.** Every race the game lets you create is on the grid, in the game's own portraits; your own characters, as captured by the [Mogshot addon](https://github.com/realworldbuilder/mogshot/tree/main/addon/Mogshot), are in the row above with their real gear; above those, the **LEGENDS**: Tyrande, Thrall, Sylvanas, Malfurion, Illidan, Varian, Cairne and Vol'jin, drawn exactly as the game draws them (the NPC's own gear, face and painted body), as far as your install has them. For now the ring is the legends' alone; add `?all` to the address (https://realworldbuilder.github.io/makgorakombat/play/?all) for every race and your own characters. Both players' cursors are on the grid at once. Resting on a tile summons that champion full size on your side; choosing makes them roar.
3. The **VS** screen: pick the ground. The stages are real places in the game world, read from the open folder's map files and raised around the fighters while they wait: Gurubashi Arena's pit, the Crossroads, the Valley of Heroes, Goldshire's lawn, the gardens of Darnassus and Thunder Bluff's rise, and the legendary stages, WoW's own answers to the stages every fighting game has: the Maul, the ogres' walled pit outside Dire Maul; the Obsidian Sanctum, Sartharion's lava island with the volcano smoking behind; Zangarmarsh, among Outland's giant glowing mushrooms; and the Frozen Throne, the top of Icecrown Citadel with the stair to the Lich King's throne behind (`src/game/stages.ts`, [docs/legendary-stages.jpg](docs/legendary-stages.jpg)). The strip shows the stages the open install has maps for, and an online match draws from the ones both installs have; the Valley of Heroes is only on a classic world, since Cataclysm rebuilt it, Zangarmarsh needs Outland, and the Obsidian Sanctum and the Frozen Throne Wrath's raids. An install with none of those maps fights in front of the game's loading screens instead, flat pictures behind the ring.
4. Best of three rounds, sixty seconds each. Take the other champion's health to nothing and they are dazed: **FINISH THE MAK'GORA!** You have four seconds. Enter your class's **execution** sequence (it is shown on your side of the screen) and the execution plays; an ability that lands without it is the plain finisher; either is **DISHONOR!** A swing, or the clock, is a mere **K.O.** A round won untouched is **HONOR RESTORED**.

### Editions

Each game in the folder is its own edition of the ring, because each one's files hold different champions and different ground. CHOOSE YOUR LEGEND is dressed as that game's login screen: the edition's name under our logo, one of its loading screens behind the champions, its title music, its colours (`src/game/edition.ts`, every picture and track read from the install by file id). The games' official logos are not used.

| | Midnight Edition (retail, `wow` 12.x) | Forever Edition (WoW Forever, `wowf` 1.60, and its beta) | Classic Edition (`wow_classic_era` and the other classic clients) |
|---|---|---|---|
| Legends | Tyrande, Thrall, Malfurion, Illidan, Varian, Cairne, Vol'jin, in their newest looks with their artifacts | Tyrande, Thrall, Sylvanas, Cairne, Vol'jin, in their first looks with the weapons the old files name | as Forever, as far as the files have them |
| Races and classes | 31 races (every allied race, the Dracthyr, Earthen and Haranir), 13 classes | the eight 2004 races and the two Skyborne, the nine 2004 classes | the 2004 races and classes |
| Stages | the nine on the rebuilt world | all seven on its two continents, the Valley of Heroes too (Cataclysm rebuilt it on retail), but not Zangarmarsh, the Obsidian Sanctum or the Frozen Throne | the 2004 ground up to Wrath Classic, with Zangarmarsh from Burning Crusade Classic and the two raids in Wrath Classic; the rebuilt world from Cataclysm Classic on |
| Login screen | the Assault on Quel'Danas screen, Midnight's main title, void violet | its inked Kalimdor screen, *Legends of Azeroth*, bronze and teal | the 2004 continent screens, *Legends of Azeroth* |
| Spells | newer visuals, mostly particles the renderer leaves to `fx2d.ts` | the old spell models (Lightning Bolt's ball, Wrath's orb) | the old spell models |

![The two editions of one folder](docs/edition-choose.png)
![Midnight Edition](docs/edition-midnight.png)
![Forever Edition](docs/edition-forever.png)

### The fight is World of Warcraft's

Hold the attack key and your champion **auto-attacks on the weapon's swing timer** whenever the other is in reach: every 1.5 s with a one-hander or bare hands, 2.4 s with a two-hander, and a bow, gun or crossbow shoots every 2.0 s from anywhere on the stage (three quarters of the game's timers, so the ring keeps moving). A tap queues one swing. Every blow is rolled twice, as the game rolls it. First on the hit table: **miss**, **dodge** (the Dodge animation), **parry** (only from the front, and the parrier's next ability is a sure crit), **block** (a shield takes 40 % off), **crit** (double for a blow, half again for a spell) or a plain hit. Then in its damage range, like a weapon's 70 to 131: a two-hander strays 30 % either side of its average, a one-hander 25 %, a melee ability 15 %, a spell 8 %. No two swings need land alike, and the tooltips give the range ("Strikes the target for 14 to 19 damage"). Spells cannot be dodged or parried; a bolt in flight can still be jumped over.

The fighters stand as far apart as their bodies need, read from each model: a gnome can stand closer than a human, and Cairne, hunched forward over his hooves, stands well off. Walking into the other fighter stops at their body rather than shoving them across the ring, and reach grows with size as the game's combat reach does, so a big fighter and whoever faces him still hit from where they stand.

Each class has **three abilities** on the action bar beside the auto-attack, on a 1.0 s global cooldown and their own cooldowns, paid for in the class's resource, shown under the health bar in its colour: rage (builds on swings and on being hit), energy and focus (regenerate fast), mana (regenerates slowly), fury (builds on swings) and runic power (from Icy Touch and Death Strike alone, as in the game). Casts fill a bar over the caster's head and are cancelled by moving; a blow sets the bar back half a second, twice at most, as in the game, and a stun, a fear or an interrupt ends it (the interrupt also locks the caster out for two seconds). Stuns (stars over the head), slows, fears, damage over time (a tick every 3 s), heals and absorb shields all float off the fighters as numbers and words, in the game's own damage font (Skurri, read from the install): they appear in the air beside the fighter who took them, on the far side from the other, and arc up and away, a flurry fanning out down the body. White for a blow you deal, a spell in its school's colour (frost blue, fire orange, shadow violet, nature green, holy gold, arcane pink), red for what you take, large for a crit and a little larger the harder the hit. A legend without a class fights as a **champion** with a warrior's kit, or a hunter's behind a bow.

The kits are deliberately unalike: a warrior's slow heavy swings and Mortal Strike, a rogue's quick light strikes and stuns, a mage's slow big bolts, a warlock's damage over time, a priest's Holy Nova and shield. They hold to the same rules, though (`test/game/kits.test.ts`): every class has something for up close, so none is only ranged (the hunter's Raptor Strike, the mage's Frost Nova, the priest's Holy Nova, the warlock's Howl of Terror, the evoker's Fire Breath; a nova bursts out on both sides as far as a blow reaches and cannot be dodged), no two classes share an ability, and every ability shows its own spell's icon, pinned by file so it is the same picture in classic and retail and never another slot's. What evens them out is what the game uses in PvP, a **damage modifier per class** (`PVP_DAMAGE` in `src/engine/abilities.ts`) that scales everything a class deals without changing what its spells do, and a **weapon skill** (`WEAPON_SKILL`): a caster's swing lands a little over half its weapon's damage, its strength is in its spells. The modifiers come from playing every class against every other, the computer on both sides, hundreds of rounds; over them every class wins between 47 % and 54 % of its rounds, while each still has the matchups it is good and bad at (a rogue beats a monk three times in four and loses to a paladin or a priest more than four times in five). `BALANCE=1 pnpm test` prints the whole table; the tests fail if a class drifts outside 38 to 62 %.

| Class | 1 | 2 | 3 |
|---|---|---|---|
| Warrior (rage) | Charge: closes from afar, 4–5 damage, stuns 1 s, gives 20 rage, 15 s cooldown | Mortal Strike: 30 rage, 14–19 damage, 6 s cooldown | Execute: 20 rage, 23–31 damage, only under 20 % health, 6 s cooldown |
| Paladin (mana) | Crusader Strike: 15 mana, 11–14 damage, 4.5 s cooldown | Hammer of Justice: 15 mana, 3–4 damage, stuns 2 s, 20 s cooldown | Holy Light: 30 mana, 2 s cast, heals 35 |
| Hunter (focus) | Aimed Shot: 35 focus, 1.5 s cast, 22–26 damage | Disengage: leaps back, 15 s cooldown, no global cooldown | Raptor Strike: 15 focus, 14–18 damage, 6 s cooldown |
| Rogue (energy) | Sinister Strike: 40 energy, 8–11 damage | Kidney Shot: 25 energy, 4–6 damage, stuns 2 s, 20 s cooldown | Evasion: dodge up for 8 s, 30 s cooldown, no global cooldown |
| Priest (mana) | Mind Blast: 25 mana, 1 s cast, 17–20 damage, 4 s cooldown | Holy Nova: 20 mana, bursts out up close on both sides, 9–11 damage, heals 8, 6 s cooldown | Power Word: Shield: 25 mana, absorbs 20, 10 s cooldown |
| Death Knight (runic power) | Icy Touch: 9–10 damage, slows 3 s, gives 15 runic power, 6 s cooldown | Death Strike: 13–17 damage, heals 10, gives 15 runic power, 6 s cooldown | Death Coil: 40 runic power, 14–16 damage |
| Shaman (mana) | Lightning Bolt: 15 mana, 1.5 s cast, 19–23 damage | Earth Shock: 20 mana, 10–12 damage, interrupts, 6 s cooldown | Stormstrike: 20 mana, 15–20 damage, 8 s cooldown |
| Mage (mana) | Frostbolt: 20 mana, 1.5 s cast, 23–27 damage, slows 4 s | Frost Nova: 20 mana, bursts out up close on both sides, 8–10 damage, stuns 1 s, 12 s cooldown | Blink: 15 mana, 3.5 yards away, 15 s cooldown |
| Warlock (mana) | Shadow Bolt: 20 mana, 1.5 s cast, 31–36 damage | Corruption: 20 mana, 10 damage every 3 s, five times | Howl of Terror: 20 mana, bursts out up close on both sides, the target flees 2.5 s, 20 s cooldown |
| Monk (energy) | Tiger Palm: 35 energy, 7–9 damage | Rising Sun Kick: 30 energy, 12–17 damage, 8 s cooldown | Leg Sweep: 25 energy, 4–6 damage, stuns 2 s, 20 s cooldown |
| Druid (mana) | Wrath: 15 mana, 1.5 s cast, 18–21 damage | Moonfire: 20 mana, 8–10 damage, then 5 damage every 3 s, four times | Rake: 25 mana, 8–11 damage, then 5 damage every 3 s, three times |
| Demon Hunter (fury) | Chaos Strike: 30 fury, 19–25 damage | Fel Rush: dashes 4 yards, 9–13 damage, gives 20 fury, 10 s cooldown | Blade Dance: 30 fury, 15–20 damage on both sides, 9 s cooldown |
| Evoker (mana) | Living Flame: 15 mana, 1.5 s cast, 22–26 damage | Fire Breath: 25 mana, 18–22 damage, then 4 damage every 3 s, three times, 12 s cooldown | Hover: leaps back, 15 s cooldown, no global cooldown |

Every move is one of the character's own animations: Ready stances by weapon, Attack swings with all their variations, the class's own casts (MagSpellCastBothFront, PriSpellCastBothUp, ShaSpellCastBothFront...), CombatChargeLoop and CombatChargeEnd, CombatExecute, Stormstrike, DeathStrike, FelRush, DHBladeDance, RisingSunKick, Dodge and Parry, battle roars, cheers, combat wounds, stuns, knockdowns and deaths, as the game plays them, with a plain strike or cast standing in where a model lacks one.

### Executions

Under FINISH THE MAK'GORA! the winner's keys are read as a sequence. The prompt on the winner's side shows the execution's name and a slot per key: a lit slot is a key landed, the ring around the next counts its 1.5 s down, and the bar under them is the four-second window. A wrong key empties the slots and locks them for half a second (a direction before the first key is just walking). The attack and ability keys the sequence takes fire nothing; one it refuses fires as usual. The computer enters its own sequence too, and fumbles a key now and then. **Back** and **forward** are relative to the way your champion faces: for player 1 facing right, back is A and forward is D; for player 2 facing left, back is → and forward is ←. The ability keys are K L U for player 1, . / Right Shift for player 2, A B X on a pad; attack is J, , or the right trigger.

| Class | Execution | Sequence | The scene |
|---|---|---|---|
| Warrior | Bladestorm | back, forward, back, ability 2 | charges in, spins through them (CombatBladeStorm), they kneel, the execute |
| Paladin | Hammer of Wrath | forward, forward, ability 2, attack | a pillar of light, a hammer blow that floors them, the execute |
| Hunter | Rapid Fire | back, back, ability 1, attack | leaps back, a volley of arrows, the kill shot |
| Rogue | Eviscerate | back, forward, ability 1, ability 1, attack | steps behind them, two strikes, the eviscerate |
| Priest | Shadow Word: Death | back, back, ability 2, ability 1 | shadow gathers, a channel that wracks them, the word |
| Death Knight | Soul Reaper | forward, back, ability 2, attack | a death grip drags them in, a frost strike, the reap |
| Shaman | Thunderstorm | back, forward, ability 1, ability 2 | lightning from the sky twice, a charge, Stormstrike |
| Mage | Deep Freeze | back, back, forward, ability 1 | frost grows over them, a frozen beat, the shatter |
| Warlock | Drain Soul | forward, back, ability 2, ability 1 | shadow, a long drain, the burst |
| Monk | Touch of Death | forward, forward, attack, ability 1 | a flying kick, a roundhouse, the touch |
| Druid | Starfall | back, forward, ability 2, ability 1 | moonlight, stars that fall on them, the last star |
| Demon Hunter | Eye Beam | back, forward, forward, ability 3 | Fel Rush, Blade Dance, a hop back and the beam |
| Evoker | Deep Breath | back, back, ability 2, attack | takes to the air, a breath of fire, the last breath |

Each beat is one of the winner's own animations (CombatBladeStorm, CombatExecute, CombatEviscerate, DeathStrike, Stormstrike, PalmStrike, DHBladeDance1, BreathOfFire, the class casts and channels...) with a plain strike or cast standing in where the model lacks one, and the loser's Stun, Cower, CombatCritical, Knockdown and Death. The scene runs in slow motion with the camera pushed in, letterboxed, with the class's effect drawn over the pair, and ends under **DISHONOR!** with the execution's name. A legend without a class plays the warrior's, or the hunter's behind a bow.

The effects are particles on the HUD's canvas (`src/game/particles.ts`, the script in `src/game/fatalityFx.ts`): steel sparks and dust round the Bladestorm, a pillar of gold motes that comes down in a ring of light, arrows trailing sparks into a burst of feathers, arcs of blood off each strike, shadow winding into the loser, ice shards, sparks shed by the bolts, falling stars, fel embers along the beam, a cone of fire and black smoke. The pool is stepped once a tick from a seed made of the frame the execution began on and the beat, and its particles hang off the fighters' hands, chests and feet rather than the screen, so both players of an online match see the same sparks, and a pool rebuilt after a stall or a rematch is the same as one that was there all along. `tools/fatality-fx/` drives the engine into each execution on stand-in figures without a game folder; one sheet per class in [docs/execution-fx-&lt;class&gt;.png](docs/).

### Controls

| | Player 1 | Player 2 |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Attack (hold to auto-attack, tap for one swing) | J | , or Numpad 0 |
| Ability 1 | K | . or Numpad 1 |
| Ability 2 | L | / or Numpad 2 |
| Ability 3 | U | Right Shift or Numpad 3 |

There is no block key: a shield blocks and a weapon parries on their own, as in the game. On a gamepad the abilities are A B X, the right trigger attacks, Y, a bumper or up jumps.

Press **C** on the roster for the game's own keys: player 1 moves and jumps with the arrows, **1** attacks and **2 3 4** are the action bar, as in World of Warcraft; player 2 then takes WASD and J K L U. The choice is remembered in the browser.

On the roster: WASD / arrows move the cursor, J or , choose, H or M go back, U or Right Shift switch sex, K L or . / cycle the class (on the game's own keys: arrows, 1 or Enter, Backspace, 4, 2 and 3). **Tab** switches player 2 between the keyboard, the computer, the training dummy (practice, below) and a gamepad. **Enter** rematches, **Esc** goes back, **F3** shows frame times. **M** mutes in a fight or in SETTINGS, and **P** turns the music off and on from any screen (outside a text field).

The fight's sound is read from the game folder like everything else: weapon swings and impacts by the weapon's subclass, the race's own grunts, wounds, death cry and battle roar, a spell for the class (Fireball for a mage, Shadow Bolt for a warlock, Lightning Bolt for a shaman...), and a gong for each round. The music is the game's too: the login screen's theme under CHOOSE YOUR LEGEND, and on the VS screen the zone music of the stage under the cursor (Stranglethorn's jungle for Gurubashi, Stormwind's for the Valley of Heroes...), which plays on, quieter, through the fight and drops away under a execution. The music has its own switch, apart from the mute: **P**, the note tab beside the bug tab at the top of the roster, the VS screen and the fight, or MUSIC in SETTINGS (remembered in the browser) turns only the music off, and the fight's sounds and the call when a match is found keep playing. Browsers keep audio off until a key is pressed, so the first screen may start quiet.

### The training grounds (practice)

To practise, press **Tab** on the roster until the line at the bottom reads **player 2: training dummy**. Choose your champion as usual; the same keys (or a click) then choose who stands in as the dummy, and the VS screen picks the ground. The fight that follows is the **TRAINING GROUNDS**: no round clock (the plate reads ∞), no rounds, no K.O. and no execution. The dummy's health stops at 1 and is full again a moment after you leave it alone, and yours does the same.

![The training grounds: the input strip, the damage meter and the reach boxes](docs/practice-mode.jpg)

| Key | Switch | What it does |
|---|---|---|
| **R** (or Enter, Start on a pad) | Reset | Both fighters back on their starting marks with full health and a **full** resource bar (a warrior has 100 rage to open with), cooldowns cleared, nothing in flight. The best string is kept. |
| **T** | Dummy | What the dummy does: **stands still**, **holds block** (it guards every blow from the front and does not walk off), **jumps** (again as soon as it lands), or **fights back** (the computer, as in a match against it). |
| **H** | Reach boxes | Draws the numbers the engine decides a hit by, over the stage. Blue is each body: as wide as the room it takes, its feet the heavier line, since every blow is measured to the feet. A blow's own box runs from the attacker to where the weapon gets to: amber while it winds up, **red while it can land**. A red box that stops short of the blue one is a swing that whiffs. Under WARCRAFT rules a faint gold box shows the range the auto-attack starts from, and a bolt in flight carries a small red box of its own. |
| **G** | Rules | Switches between the two rule sets without leaving, from a reset. **WARCRAFT** is the game's: the auto-attack on its swing timer, every blow rolled on the hit table. **ARENA** is a fighting game's: a press swings at once, three presses in rhythm are a string whose last blow knocks down, a blow that lands holds the dummy in hitstun so the next one combos, and nothing is rolled but a crit. |

Each switch is also a button on the meter, for the mouse. **Esc** goes back to the roster.

On the right is a **damage meter**, as the game's add-ons draw one. Its bars are what the string under way is made of (Melee, Mortal Strike, a damage-over-time spell's ticks), biggest first, in your class's colour. Under them: the **string** (hits and total damage), the **best** string since you came in (by damage, kept apart for each rule set) and the **last blow** with how it ended: Hit, Critical, Blocked, Parried, Dodged, Missed, Absorbed, Immune (the dummy was down or mid-hop) or Out of reach. Under ARENA rules a string is a true combo: it ends the moment the dummy can act again, and its health refills a second later. WARCRAFT rules have no hitstun, so a string there is the fight until combat drops: it ends when the dummy has gone four seconds untouched, and health refills a second after that.

Down the left is the **input strip**: your last dozen inputs, newest on top, each with the number of ticks (sixtieths of a second) it was held. A row is a direction (gold towards the dummy, blue away, which is the guard), jump, the attack (your weapon's icon) and the abilities (their icons), and it is marked DASH or HOP BACK where a double tap became one. It is read from the same keys the engine is, so a tap shorter than a tick still shows.

Practice changes nothing about a real match: all of it hangs off `match.practice` in `src/engine/engine.ts` (`newPractice`, `resetPractice`, `reachOf`), the dummy and the strip's record are `src/engine/practice.ts`, the panels `src/game/ui/PracticeUi.tsx`, and `test/engine/practice.test.ts` holds the refill, the reset, the meter and the reach to what the engine does. For scripts, `window.mk.practice()` has the switches and `window.mk.reach(0)` the reach.

### Online

**PLAY ONLINE** (6 on the title, **O** on the roster) fights a friend on another computer. Each of you opens the game with your own World of Warcraft folder and gives a name once; WHO'S HERE then lists everyone else with the game open, and FIGHT beside a name challenges them (they ACCEPT or DECLINE within thirty seconds, over whatever screen they are on), or QUICK MATCH waits for whoever asks next. Whoever challenges, or waited longer, is player 1 and picks the ground; two players on different relays can still use a room code, under "join with a code". The game is at [realworldbuilder.github.io/makgorakombat/play](https://realworldbuilder.github.io/makgorakombat/play/), so a friend needs only the link; both play on player 1's keys. Nothing of the game files is sent: both machines run the fight themselves in lockstep and only the key presses cross, through a small relay ([`relay/`](relay/README.md), a Cloudflare Worker) that passes them on and keeps nothing. Each press is played a few ticks after it is made, on both machines alike: the host sets how many for each match from how long the two pages' echoes take through the room while they choose (4 ticks, 67 ms, for two players near each other; up to 12, 200 ms, for players an ocean apart), so presses arrive in time instead of the fight stopping for them. If the other's presses are late anyway the fight holds and says WAITING FOR OPPONENT, and the side that has run ahead eases its clock a little so the two meet again. The host's move tables run both engines, so a retail and a classic install stay in step while each draws its own animations. SETTINGS names the relay; anyone can deploy their own.

**TOURNAMENT** (T in PLAY ONLINE) is for whoever runs a night: tick the players here (or type the names of those still coming; they are linked when they arrive), set the seeds or SHUFFLE, choose whether a pairing goes to the first to 1, 2 or 3 match wins, and START THE BRACKET. It is single elimination, seed 1 meeting seed 2 only in the final and byes to the top seeds. UP NEXT lists the pairings to be fought now and where each stands: who has not come yet, who challenges whom once both are here (a FIGHT button when it is you), and WATCH while they are at it. Each pairing is an ordinary online match from WHO'S HERE. Results come in by themselves from the lobby's records tonight (one side's new win that is the other's new loss), where the relay keeps them; clicking a name in a pairing gives that side a match by hand, and UNDO takes a result back. COPY THE BRACKET gives it as text for the chat. The bracket is kept in the organizer's browser and nothing about it goes to the relay (`src/game/cup.ts`, `src/game/Tournament.tsx`).

![Setting up a tournament](docs/tournament-setup.png)
![The bracket, with UP NEXT](docs/tournament-bracket.png)

### Feedback

At the end of every match, under the rematch hint, **SEND FEEDBACK · F** opens a small box for a few lines and, if you like, a rating out of five. It is optional and stays out of the way: Enter still means rematch and Escape the roster while it is closed; while it is open it has the keyboard, Escape closes it and Enter sends it. What you write goes to the relay with the fight it followed (the two champions, the ground, who won, how it was played, the build) and the name you gave the lobby, if any; nothing else about you. How it is kept and read back: [relay/README.md](relay/README.md#feedback).

## Running it yourself

```
git clone --recurse-submodules https://github.com/realworldbuilder/makgorakombat.git
cd makgorakombat
pnpm install
pnpm dev
```

The engine (CASC reader, model and animation parsers, skinning, WebGL renderer, the worker that reads the folder) is [Mogshot](https://github.com/realworldbuilder/mogshot), brought in as the submodule `vendor/mogshot`. To work on both at once, point the game at a checkout of Mogshot: `MOGSHOT_SRC=../mogshot/src pnpm dev`.

`pnpm test` runs the engine's tests (the fight itself is deterministic and runs without a browser), the lockstep's over a wire in memory, and the handshake's; `MAKGORA_LIVE=1 pnpm vitest run test/game/online.live.test.ts` plays twenty seconds through the deployed relay. The relay has its own tests: `cd relay && pnpm test`. `pnpm build` makes the static site in `dist/`; every merge to `main` deploys it to GitHub Pages, the one place the game is served, so everyone who plays meets in the same lobby. The relay is never redeployed by a merge: redeploying it closes every room, so a match in progress would end; relay changes go up at a quiet hour. Working on it together: [CONTRIBUTING.md](CONTRIBUTING.md); every change goes through a pull request.

To put up a relay of your own on a Cloudflare account (the free plan is enough), with wrangler logged in (`cd relay && pnpm install && pnpm exec wrangler login`), run `cd relay && pnpm run deploy`. It prints `https://makgora-relay.<your-subdomain>.workers.dev`; set `RELAY_URL` in `src/game/net/relay.ts` to it (or name it in SETTINGS). A relay of your own is a lobby of its own: players on it do not see the players on the game's relay.

### Stages

A stage is a spot in the world in `src/game/stages.ts`: the map, the coordinates the game's `/mogshot spot` prints (x north, y west, in yards), a `facing` in degrees anticlockwise from north, and the `reach` in yards the world is drawn to. The fighters stand along the line through the spot that runs the way `facing` points, and the camera looks across it, toward `facing` + 90°, so the backdrop is whatever lies that way: pick the facing so the best view is across the line, not along it. The fight itself is flat; the floor along the line is read from the place once (`src/game/ground.ts`) and each fighter and their shadow is drawn that much higher or lower, so a leaning lawn still works, but a staircase does not. A `z` picks a storey where the highest surface is the wrong one (a city's streets over its sewers, say).

To try a spot before adding it, render it through Mogshot's command line with the game's camera and look at the PNG:

```bash
pnpm mogshot render spot.json --wow "/Applications/World of Warcraft" --product wow
# spot.json: [{"out": "spot.png", "race": "Human", "sex": "male", "pose": "Ready", "size": {"width": 960, "height": 540, "tight": false},
#             "place": {"map": 0, "x": -13215, "y": 250, "facing": 0}, "camera": {"yaw": -90, "pitch": 7, "fov": 32, "zoom": 2.6}}]
```

A camera `pitch` of 80 and a `zoom` of 40 gives a map of the hundred yards around a spot, for finding the open ground. The thumbnails in `public/stages/<slug>.jpg` are the same render of the empty place (`"empty": true`), shrunk to 320 × 180.

### Legends

A legend is a creature display id in `src/game/roster.ts` (`LEGENDS`), built through the worker's `fighter` request with `npc` set, with a `classId` for the kit it fights with (Tyrande a priest, Thrall and Vol'jin shamans, Sylvanas a hunter, Malfurion a druid, Illidan a demon hunter, Varian and Cairne warriors) and its weapons as kits in order of preference: retail's artifact first (the Doomhammer, G'Hanir, the Warglaives of Azzinoth, Felscorned Shalamayne), then the NPC weapon the classic files name (Monster - Mace, Thrall's Hammer; the Moonglaive; Cairne's Totem; Vol'jin's glaive). The first kit the open install has is worn; with none, the legend takes its class set's weapon rather than fight bare-handed. The move table follows the weapon, so a two-hander stands and swings as one and a bow shoots ([docs/legends-armed.png](docs/legends-armed.png)). Only a display drawn on a player model works: the newer looks of most of these characters (Jaina since Mists, retail's Sylvanas and Anduin, the Lich King, Garrosh, Velen, Grommash) are unique models, which is why they are listed with a note and get no tile. Each legend lists its retail look first and its classic one after it; the game uses the first one the open folder has, so the row is shorter on the classic beta.

To check or add one, with Mogshot's command line pointed at an install (`--wow`, `--product`):

```bash
pnpm mogshot npcs Thrall          # the display ids the files name for a character
pnpm mogshot render spec.json     # {"npc": 19015} draws it; a look with a model of its own still draws, but cannot fight
```

The portraits in `public/legends/<slug>.png` are face crops rendered once with the same command (`"camera": {"zoom": 0.3, "panY": -2}` or so, tuned by eye for each model's height), since the browser has no portrait atlas for NPCs.

After the legends stands a champion built into the game, **Cassidy Darkstar**, Chris's night elf druid: a made champion like the player's own (`BUILTIN_CHAMPIONS` in `src/game/saved.ts`, the appearance choices and item ids by number), shown ahead of the CREATE tile, never written to the browser's storage, and not editable or deletable in the creator. [docs/cassidy.json](docs/cassidy.json) draws the same look through the command line ([docs/cassidy.png](docs/cassidy.png)): Crimson Silk Robe, the white Moonlit Amice and the Staff of Jordan, white hair and beard on the grey-lavender skin of her portrait.

**Your own character, exactly as they are in the game.** CREATE YOUR CHAMPION brings one in from WoW Forever, the classic beta or retail: with the [Mogshot addon](https://github.com/realworldbuilder/mogshot/tree/main/addon/Mogshot) in the game's `Interface/AddOns`, sit in a barber's chair once (the game tells addons the face and hair only while it is open), type `/mogshot`, and paste the code it shows (`MOG2;Name-Realm;…`) into the creator's **Code** row; or pick the character from the **Import** row, which lists those the addon wrote into the folder you dropped. Race, sex, class, every appearance choice and the worn items come across by the game's own ids (`src/game/importing.ts`), the creator says what did not (an item this install has no look for, a code without the face), and SAVE makes them a champion of your own like any other. A retail transmog comes across as the item it shows, in that item's usual colours.

### Spells

Each ability's look is read from the game too. The worker's `spellVisuals` request walks SpellXSpellVisual, SpellVisualMissile, SpellVisualEvent, SpellVisualKitEffect and SpellVisualKitModelAttach to the models a spell draws: the missile, what glows in the hands while the bar fills, the release, the impact and the aura. `spellModels` builds them as small scenes, merged into the ring beside the fighters and posed each frame on the projectile, the hands or the target (`src/game/fx.ts`). The renderer draws meshes but not particles or ribbons, so a spell made only of particles has no model; over the models, `src/game/fx2d.ts` draws every legend's spell in light, timed off the engine's spell events: forked lightning by midpoint displacement, a moonbeam, a gold bubble, arrows with streaks, fel fire, slash crescents, dust and smoke. On the classic beta Lightning Bolt (its ball and the crackle in the hands), Earth Shock, Stormstrike, Power Word: Shield's ring, Wrath, Moonfire's column, Rake and the hunter's arrow have models; retail's newer visuals are mostly particles. One sheet per legend in [docs/legend-fx-&lt;legend&gt;.png](docs/).

## A fan game

Mak'gora is an unofficial fan game, free, and not made, endorsed or supported by Blizzard Entertainment. World of Warcraft, Warcraft, and their characters, places, art, sounds and music are Blizzard's. The same words are on the title screen, the front door and the welcome page's [fan game section](https://realworldbuilder.github.io/makgorakombat/welcome/#fan-game); keep the three true when what the site carries changes.

- **Our code** is the fight engine, the renderer and the screens, written from scratch; the rules are modelled on how the game fights. The repository holds no World of Warcraft files.
- **Your install** is read in the browser, read-only, when you drop the folder: models, textures, animations, gear, maps, sounds and music. Nothing from it is uploaded, copied to a server or changed.
- **The site carries** our code, our logo and icons, the fan-made LifeCraft font, and a few screenshots and one video recorded from the game (`public/legends`, `public/stages`, `public/title`, `public/welcome`, `public/demo`) to show what it looks like. No game files.
- **We stay away from** money (no price, ads or purchases), Blizzard's logos (even those in the install), Blizzard's accounts and servers (no login, nothing talks to Battle.net), and the running game (the Mogshot addon only uses the addon interface to show a code).

Mortal Kombat is NetherRealm's and Warner Bros.'; this borrows the shape of its fights and none of its art, sound, characters or code. Not affiliated with either. A rights holder who wants something changed or taken down can open an issue, and we act on it.
