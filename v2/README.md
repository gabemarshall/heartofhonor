# Heart of Honor (v2)

A rewrite of the 2013 Global Game Jam game in Phaser 4. One player against a bot, or two on one keyboard.

    npm install
    npm run dev      # play at the printed address
    npm test         # combat rule tests
    npm run build:single   # the whole game in one file: dist-single/heart-of-honor.html

The single file plays when double-clicked, with no server or internet, so it is easy to send to someone.

| | Red | Blue |
|---|---|---|
| Move | A / D | Left / Right |
| Sprint | A A / D D | Left Left / Right Right |
| Raise / lower spear | W / S | Up / Down |
| Thrust | C | M |
| Dodge | V or E | N |

Enter starts, P or Esc pauses, 0 mutes. Gamepads: A thrusts, B dodges.

**Players** (left or right on the title screen): one player at easy, medium or hard, or two players. Alone you are Red and
may use either side of the keyboard. Your opponent's temperament is picked at random each match and revealed at the end.

**Modes** (up or down on the title screen): *One hit*, first to five; or *Wounds*, first to three.
In Wounds a high thrust kills but is slow and easy to see coming, and a mid
thrust bleeds (heart rate stays high) and finishes anyone already wounded. A low thrust is quick and goes for the legs: once
is a limp, twice leaves them crippled and winded for the rest of the round, and the third kills. Any hit after a parry kills.

**The sprint:** double-tap a direction for a short run. Your spear height is fixed and you cannot block while you
run, and in plate armour it costs more breath than a thrust: three from fresh leave you nearly winded.

- **Charge:** thrust on the way in and your momentum carries you, but the wind-up is as long as ever, and if it is
  stopped or misses you are off balance for longer. Run onto a spear held at your own height and you lock into a bind, two taps ahead.
- **Give ground:** back off fast to get out of reach. It is slower than a charge, so you cannot run for ever.

**The dodge** is a sway: briefly untouchable, but it gives little ground, so there is a chance to strike back at a thrust that misses.

**The bind:** if both knights walk forward at the same height, the spears lock. Tap thrust to push. First
to nine taps ahead wins (or whoever leads after two seconds). The loser is shoved back with their
spear beaten down low, tires badly and cannot dodge for a second.

- **Leap:** after winning, double-tap thrust to spring at them. You can change height in the air, but it
  costs twice the heart rate of a thrust. The loser must raise their spear to meet it: in time is a parry.
- **Slip:** when you are nearly beaten, your end of the meter flashes. Press dodge then to duck under. They
  stumble past, their heart races, and a thrust kills. Press too early, or while they have paused, and you are caught.

**The last resort:** from well back, hold thrust and dodge together (or a pad's right shoulder) and your spear swings
from straight up to straight down and back. Let go to throw. High angles hang in the air for over a second and need a
raised spear to stop; flatter ones are quicker, drop short, and are stopped by matching the height they come in at.
A hit kills. A miss leaves you unarmed: you can run, dodge and pick up any spear you can reach, and nothing else.
Letting go very early calls it off. Straight up is a bad idea.

**Demo:** on the title screen, 1 plays a scripted showcase and 2 records it to a video file (about a
minute, saved to Downloads when it ends; keep the tab in front). Enter or Esc stops it.
Pressing 3 plays a shorter reel of the newest moves and three full fights, for people who already know the game.

- `src/combat.js`: the rules, with no Phaser. All balance numbers are in `TUNE` at the top.
- `src/scene.js`: screens, HUD, effects. `src/knight.js`: how each move is drawn.
- `src/input.js`, `src/sfx.js`, `src/backdrop.js`, `src/gore.js`: controls, synth sounds, background, blood.
- `src/bots.js`: computer fighters in four styles. `scripts/tournament.js` plays them against each other.
- `src/demo.js`: the showcase script. `src/recorder.js`: saves it as video.
- `scripts/draw_knights.py`: draws every combat animation from the original knight's pixels. Edit a pose, rerun it.
- `scripts/make_assets.py`: rebuilds `public/assets` from the original art.
