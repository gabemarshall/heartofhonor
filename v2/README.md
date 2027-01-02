# Heart of Honor (v2)

A rewrite of the 2013 Global Game Jam game in Phaser 4. One player against a bot, or two on one keyboard, or online with friends.

    npm install
    npm run dev      # play at the printed address
    npm test         # combat rule tests
    npm run build && npm run server   # play online on this machine, at http://localhost:8787
    npm run deploy   # test, build and publish by hand (npx wrangler login first); pushing to main does it for you
    npm run build:single   # the whole game in one file: dist-single/heart-of-honor.html

The single file plays when double-clicked, with no server or internet, so it is easy to send to someone.

| | Red | Blue |
|---|---|---|
| Move | A / D | Left / Right |
| Sprint | A A / D D | Left Left / Right Right |
| Raise / lower spear | W / S | Up / Down |
| Thrust | C | M |
| Dodge | V or E | N |
| Aim a throw | hold W, then C | hold Up, then M |

P or Esc pauses, 0 mutes. Gamepads: A thrusts, B dodges, Start pauses.

**The title** is an arcade cabinet's: it says only *Press Any Key*, *Press Start* or *Tap to Play*, for whatever was used last, with the way to the help
under it (H, Select, or a tap on the words). Left alone for 20 seconds it plays the showcase, silently and once, then waits 45 and plays the shorter reel,
and so on in turn. Any button ends that and opens the main menu. A menu nobody has touched for a minute and a half goes back to the title. This is in
`src/attract.js`. The title shows on arriving; leaving a match goes straight to the main menu.

**Menus:** up and down to move, thrust or Enter to choose, dodge or Esc to go back; or use a gamepad, a mouse or a finger.
*Play Now* is the story. On the title and the main menu 1 goes to it, 2 is a fight between two people here, 3 plays online
and H is the help, which has the controls. Help, saved fights and options are under More.
For a finger the rows are about twice as tall and reach right across the screen. Touching one lights it, sliding lights another, and letting go chooses; a
quick swipe only moves the light, or turns what turns. Beside the menu a tap does nothing. (`Finger` and `bands` in `src/menu.js`.)

**A new challenger:** there is no menu for two players. As on an arcade cabinet, a second one breaks into the first one's story, or practice: J at the keyboard, or
Start on another gamepad, with a quiet line at the foot of the picture saying so. (On a phone it takes a gamepad, and the line only shows if there is one.)
The challenger is announced, and they fight a full match where they stand. A rematch goes to another realm, at random. Afterwards the story carries on
where it was, whoever won. Whoever was there first keeps whatever they were holding, either half of the keyboard or a pad, and the challenger has the
rest: `src/seats.js`. Somebody alone who puts one thing down may pick up another, after four seconds.

**Weather:** none, snow, rain, thunderstorm, fog or random, chosen for practice or a room online. In the story each realm has its own. Random is always
some weather, and picks again for each match. Whoever makes the room chooses for everyone (`forecast` is what they asked for,
`weather` what it turned out to be). It is only to look at and listen to: the rules know nothing of it. Saved fights remember theirs. It is in `src/weather.js`,
and the snow that knights plough through and that settles on them when they stand still is in `src/drift.js`.

**Story mode:** pick a knight, and fight through every other knight's realm to the King's throne room. How far you have got is remembered. The road
is `ORDER` in `src/realms/list.js`; who is how good is `LADDER` in `src/story.js`, from 0, a beginner, through 3, the same as Hard, to the King at 3.6.
Nobody has to conquer their own realm. How they fight is dealt afresh for each journey (`temper`): anything from bold to reckless, wary to stubborn, steady,
or patient, though only late on, and never the same way twice running. It is about taste and not skill, which is still `LADDER`'s. Whoever beats you fights the same way when you try
again.

A knight who loses a match may wager something and fight it again (`src/wager.js`). Winning that keeps them on the road, and winning the next realm as well buys
back what they wagered, which they may then wager again. Losing before it is theirs again ends the run (`pledge` in `src/story.js`). It is always their manor, and the
offer after the loss, the marshal and the street all speak of it. The heart on the map is red while they have it, and grey while they do not. The best run is
remembered, and taking the crown without losing a single match has an ending of its own. There is no way out of a losing fight: quitting to the menu, or a second player
breaking in, keeps it to the instant (`holdFight` in `src/scene.js`), and closing the game in the middle of a round loses that round (`Journey` in `src/story.js`),
not the match, since phones close games by themselves. A fight picked up from its score alone cannot be saved to watch again.

There is only a little story, and the King has no moves of his own.

**The old master on the road** (`src/meeting.js`): once a run, an odd old man with a stick will not let the knight by. It is after the first match they lose, or else one or two realms after the tax cart (`outing` and `masterAfter` in
`src/story.js`). It is a scene to be watched (`opening`, and `act2` after the fight): black bars, no music, and the knight marching a good way down the road, spear
upright, before he is in sight (`COMES`, `eyes`). He is looking for his goat, has heard of them, and bets that they cannot beat him. The two talk in turn (`BEFORE`, `AFTER`; what the knight says begins with `k_`), and a thrust,
or a tap anywhere, skips it (`skip`); nothing on the screen says so. Whoever follows the knight walks behind them (`trail` in `src/village.js`), and nobody else is there. He plays by the rules, but he moves his stick at the last moment and his counters come at once, so an untrained hand hardly ever touches him. Five raps (or sixteen seconds) and the knight is on one knee, the music stops,
and he turns out not to be so odd: he wants the King gone, and offers to teach. It costs nothing, and goes much the same way if they do touch him. From then on he is an opponent in practice (`met` in `Journey`, kept for good) and, until the run is over, can be
visited from the map between fights (`friend`). *Walk away* on the pause menu counts as having met him.

**The introduction:** before the first round of a fight in the story, or online, the marshal says who the two are (`src/crier.js`). In the story what he says of the knight
nearly always has where they are from in it, and its tone follows from the run: a stranger, a neighbour from the west (`bearing`, by the map), somebody who has come a long way, loved, or hardly worth a word. Now and then he gives their record in rounds (`tally` in `Journey`), and the introduction is a little longer for it. Where they have been since is for those who have followed them to tell (`SINCE` in `src/following.js`). Both stand where they are
until the round begins, but may shout or stab at the air (`heralded` and `calling` in `src/combat.js`, `heraldTicks` in `TUNE`). Practice, a challenger at the same machine and later rounds go without.
A saved fight remembers whether it had one.

**A following:** in the story everyone in the street is somebody (`src/following.js`). Each cares about different things: a clean fight, courage, a fine show, somebody who
will not lie down, kindness. Some have a lord to stand by. They think better or worse of the knight for what is done in front of them (`DEEDS`), remember what struck them most,
and take up a little flag in the knight's colour once they are won over. Every honest win sends the knight on with more of them than before, a fine one with more again, until they fill a second row; nobody new follows after a shameful one (`honest`). The other knight always has a handful of their own (`SWORN`), and the King more, who are not to be won over. What people with a flag shout for their knight is in that colour. With enough of them somebody has brought a banner of the knight's realm (`src/arms.js`). It feels the same wind as the torches and the plumes, gathers snow on its bar until a gust or a cheer has it off, and hangs dark and heavy in the rain (`fly` in `src/village.js`). The realm's own hangs in its streets, much larger, whoever is fighting there (`hang`). Some of those come along to the next realm, talk to the people there, bring some of them round, and go home when they are tired.
A good name brings more people out and a bad one keeps them in. The people from the tax cart come too, more of them the more gold there was, and whoever ever came along is there for the King.
The figures behind the flag on the map are those who are walking with them. It all begins again with each run (`folk` and `word` in `Journey`).
**It changes nothing about a fight, and players are never told of it.** `src/gossip.js` tells the street what has happened and lets people talk; `cast` in `src/village.js` dresses them.
A saved fight remembers who was watching.

**The tax cart:** once a run, on the way to the third, fourth or fifth realm (`cartAfter` in `src/story.js`, from the journey's seed), the King's tax cart comes up the
road on the map, and there are 35 seconds (`LIMIT`) to smash it while its guards are away. Nothing is lost by failing, and *Leave it be* on the pause menu goes round it.
Its rules are `src/cart.js`: twelve pieces, each at a height and some way along. A blow lands on the nearest at its own height, or failing that the nearest of
all, so there is no one way to do it; blows are weaker out of breath. Gold is hidden in every piece and spills when it goes. When it is over the people at the fence
come over it for the gold (`src/peasants.js`), and if time ran out two guards come back, scatter them, and think better of a fight (`src/guards.js`; a thrust cuts it short). How many come, how they take it and what the screen says are all there is to tell anyone how well they did (`plenty`,
0 to 4). With most of it recovered they are cheered at the start of the next fight. `src/wagon.js` draws the cart and all that comes off it. Its pictures, from `scripts/draw_cart.py`,
are fetched when it is next on the road, and put away afterwards. The place is `src/realms/road.js`, which is not one of the realms and cannot be chosen.

**Arenas:** the village, eleven realms and the throne room, or random, chosen for practice or a room online beside the weather. Whoever makes the room chooses (`venue` is
what they asked for, `arena` what it turned out to be). They change nothing but the picture. Each realm is a few painters in `src/realms/realms.js`, using
the kit in `brush.js`, and `setArena` in `src/scene.js` takes one down and puts up the next. The map hides the next realm going up, so that
the fight starts at once; anything painted in the middle of play should be on `paper` (`src/paper.js`), which is much quicker than Phaser's canvases. No weather gets into the throne room. The King's crown,
cloak and shine are `src/regalia.js`; nobody can choose to be him.

**Alone:** you may use either side of the keyboard. Each knight of the story has a temperament, told at the end of the fight.

**The rules:** first to three rounds. (`Duel` can still play the old one-hit game, but no menu offers it.)
A high thrust kills but is slow and easy to see coming, and a mid
thrust bleeds (heart rate stays high) and finishes anyone already wounded. A low thrust is quick and goes for the legs: once
is a limp, twice leaves them crippled and winded for the rest of the round, and the third brings them down on one knee. A parry
leaves them helpless for long enough to be hit wherever you like, by the same rules: only a high counter kills outright.

**The old master** gives three lessons and a friendly bout, in practice, with wooden sticks: *Sparring*, *Blocking*, *The Parry* and *The Counter* (`LESSONS` in `src/drills.js`), chosen on the practice menu or whenever one is paused.
Each begins with three lines on what it is and what to do (`introduce` in `src/lesson.js`). A thrust hurries him on to the next.
In *Blocking* and *The Parry* he does the thrusting, and calls each one: half a second before he winds up, then as he does, then not at all, so that whoever is
taught ends up watching his stick and not listening to him. Three missed running and he helps again. A parry counts once it has been followed by a thrust, and at first he says when to move.
*Sparring* (`src/sparring.js`) comes first, and is what whoever has just used the word is offered. It has everything a fight has, breath and binds too, but the throwing and the dying: a touch only stings
and knocks them back a step, and it goes on. He starts as a medium knight and goes by how the pupil does, from an easy one to a little better than a hard one (`SKILL`), which is not explained anywhere in the game.
He teaches as they fight: a word for a move the first time they make it, and now and then, after a touch, what was behind it, a habit they have got into or a move they have not tried (`tip`). None is said
more than twice, and he says nothing of turning a counter aside.
*The Counter* (`src/lesson.js`) is turning a counter aside: every thrust is parried and answered, at one height, then the next,
then any of them, then after a pause (`STAGES`). Whoever turns one has a few seconds in which the master fights like any computer knight and leaves the first thrust unparried, to learn what comes after (`BOUT`). The timing is that of a real fight; only nobody is hurt. It is always in his own garden (`src/realms/yard.js`), by day, with
nobody watching, no music and no helmets: there is no arena or weather to choose. The sparrows on the rail leave when the sticks crack, and come back (`src/garden.js`). He teaches whoever has met him in the story, or opens the game with
the right word on its address (`src/secret.js`, which has its hash, not the word), until that tab is closed.

**Turning a counter aside** is not mentioned anywhere in the game. A knight who has just been parried can thrust into the counter in the
instant before it lands: the last 0.15 seconds of a low one, 0.13 of a mid one, 0.1 of a high one. Each takes a different time to come, so each
has to be learned. Nobody is hurt and both start again, but it costs more breath than a thrust and cannot be done by someone winded. One press
only: too early, or mashing, and the counter lands. Medium computer knights manage it now and then, hard ones more often, easy ones never.

**The last thing left to throw.** With the spear gone, holding up again takes the helmet off, and a thrust throws it; letting go puts it back on. It starts level and the
aim climbs as it does with a spear. It wounds nobody, but stuns: 0.6 seconds on the body, 1.3 on the head, a little longer on a bare one, which is about enough to
fetch the spear. A spear held at the right height bats it away, and it can be dodged. The thrower is bareheaded for the rest of the round, so nothing glances off them, and
any spear to the head kills, a thrown one too. That goes from the moment it leaves their head; hit with it in their hands, they drop it. Not
mentioned anywhere in the game. (`heft`, `hurlHelmet` and `stunned` in `src/combat.js`; the `doff` drawings.)

**On one knee.** Low never kills. (Half of them sit on the ground and scoot along instead: `seat` in the state, the `sit_` drawings, and no difference to
anything else.) Someone on one knee can crawl, block, parry and thrust, but not dodge, run, throw or bind. Any mid or
high hit finishes them, another low one makes them bleed faster, and after 20 seconds they bleed to death. That only runs while the other
knight stays within reach: backing off stops it (without a spear it only slows), and after a moment turns the whole street on them. The
game never says so. The signs are the pool of blood, a pulse that grows faint, and a head that starts to hang. A low thrust into someone
who has been slipped in a bind brings them to one knee at once.

**Glancing off the helmet.** A high thrust that only just reaches, with the last few pixels of the spear, takes the helmet off instead of
killing (`glances` in `src/combat.js`). It is distance alone that decides, never luck, and the game never says so. A lunge always goes in, and so
does anything at someone on one knee. Whoever is hit reels for a second and a half: they cannot move or fight, a mid thrust kills them as well as a
high one, and all they can do is bring their spear up, slowly, and hope to block. Few live. Those who do fight bareheaded until the round
ends, and then any high hit kills. With computer knights about one head hit in seven glances, and about one in twenty of those knights still wins the round.

Everyone has their own hair and face under the helmet, by colour: Red is ginger and bearded, Blue is bald, and so on. Who has what is in
`src/heads.js`, and the shapes are `HEADS` in `scripts/draw_knights.py`.

A wound also tires you. The heart rate you can settle to creeps up by about a beat a second, twice that with two wounds. One
wound alone stops short of robbing you of your breath for good; two do not.

There are several ways to go. A blow to the body gives one of seven, never the same twice running: the original from 2013, run
through with the spear left standing in you, onto your face, off your feet, on one knee holding your own spear, sat down, or on your back
with the spear in you until they walk over, put a boot on you and pull (`boot`). A blow to the head takes the helmet off, but nearly half the time the spear
stays there instead, and more often if it was thrown. Then half of those from a thrust are `pry`: it is jammed, and they have to lever it out of you.
Those two are pairs of drawings, `die_pry` with `pry` and `die_boot` with `boot`, that share their timing; `HAULS` in `src/knight.js` says at which frame it
comes free. They need a killer who is alive and on their feet. Everything is over before the next round begins, so they slow nothing down.
Rarely, a killing thrust to the body takes the arm off with it: 7 times in 100, or 25 for a lunge. They are dead on their feet, and nobody ever fights on
without one. `wayToGo` in `src/combat.js` picks, so that both players online see the same; the drawings are the `die_` moves in
`scripts/draw_knights.py`.

**The sprint:** double-tap a direction for a short run. Your spear height is fixed and you cannot block while you
run, and in plate armour it costs more breath than a thrust: three back, or two in, leave you nearly winded.

- **Charge:** running in costs more breath than backing off. Run onto a spear held at your own height and you lock into a bind,
  two taps ahead.
- **Lunge:** a thrust pressed on the last step of a charge (about a fifth of a second; `surgeFrom` and `surgeLate` in `TUNE`). It
  carries further, goes straight through a block, and whether it wounds or is blocked it beats their spear down to low, so a quick
  follow-up at mid or high catches anyone who does not raise it again. It takes most of a fresh knight's breath, and if it is
  parried or dodged you are open for a long time. Pressed too early, or by someone the run has left
  winded (anyone whose heart was already at about 125), it is a short, clumsy thrust with none of that. The game
  never explains it: there is a heavier footfall and a glint when the moment comes, and a sound and a streak of light
  when it lands. Someone in the crowd marvels at the first two of a match, and after that hardly ever. Finding out how is up to the players.
- **Give ground:** back off fast to get out of reach. It is slower than a charge, so you cannot run for ever.

**The dodge** is a sway: briefly untouchable, but it gives little ground, so there is a chance to strike back at a thrust that misses.
Thrust straight after making one miss and yours comes a little sooner, with a step that makes up the ground (`answer` in `src/combat.js`). It has to be a thrust
that would have got there: hopping back at nothing earns nothing. Blocking is still cheaper and surer, on purpose, or nobody would read a spear's height again. The game never says so.

**The field** is three screens wide, with a castle wall at either end. You can drive someone the whole way, but nobody can back
further than one screen from the other knight.

**The bind:** if both knights walk forward at the same height, the spears lock. Tap thrust to push. First
to nine taps ahead wins (or whoever leads after two seconds). The loser is shoved back with their
spear beaten down low, tires badly and cannot dodge for a second.

- **Leap:** after winning, double-tap thrust to spring at them. You can change height in the air, but it
  costs twice the heart rate of a thrust. The loser must raise their spear to meet it: in time is a parry.
  Nothing on the screen says so: sometimes somebody in the street shouts that this is the moment (`urge` in `src/scene.js`).
- **Slip:** when you are nearly beaten, your end of the meter flashes. Press dodge then to duck under. They
  stumble past, their heart races, and a thrust kills. Press too early, or while they have paused, and you are caught.

**Throwing the spear:** keep holding up and your spear rises into a throw; thrust to let it go, or let go of up to call it off.
Calling it off is a move in itself: they may have raised their spear or backed away by then, and a thrust follows straight out of it.
A quick throw is flat and quick, for someone close. The longer you aim the further it goes, then the higher, up to straight up (a bad
idea). A fresh knight can throw nearly twice as far as a round starts, less when wounded or winded. Nothing stops you trying from too
far: it just drops short. While a thrust is coming at you, holding up is only a raised spear.
Flat throws are stopped by matching the height they come in at, steep ones by a raised spear. In Wounds a throw hits hard, drives them
back and tears loose between you, but it cannot kill a fresh knight outright unless it drops on them from the sky. You cannot block
while aiming, and a throw leaves you unarmed: you can run, dodge and pick up any spear you can reach, and nothing else.
Pressing thrust with no spear only drops you to your knees to beg for mercy, until you move.

**The crowd's favour** is never shown or explained in the game. Each knight has some. It drains from anyone who keeps backing off or
goes seven seconds without trying anything. Three seconds of giving ground cost nothing, stepping forward quickly earns them back, and any
attempt earns them all back. Favour comes back with any honest attempt. When it is low the crowd jeers them by name; when it is
very low a villager throws something rotten, which stuns for a moment. It flies at a spot (where they stand, or where they are walking
to) and does not follow anyone: moving off that spot, changing direction or dodging avoids it, and some throws are just bad. In a stalemate where
neither is worse, both get it. Ordinary fights hardly ever come to that. The numbers are in `TUNE` under `favor`, the lines in `src/banter.js`.

**The battle cry** is in the help only as a way to hype the crowd, with nothing about what that is worth: F for Red, full stop for Blue, a pad's left shoulder, the small button on a phone.
It takes nearly two seconds, during which nothing can be blocked, and a sliver of breath, so it is only for when there is plenty of room.
The first of a round wins real favour, the second some, and after that they have heard it. From someone who has been running away it only
makes things worse. It never causes a throw by itself, but whoever is better liked is spared first.

**A round that drags on:** after 45 seconds the crowd has had enough, however hard both are trying. First they only shout. From 55 they
throw things at one knight at a time. From 70 everybody joins in, at both of them and all over the place, and by 90 there are seven or
eight things in the air at once. All of that is for dull fights: while the spears keep meeting, every few seconds or so, the crowd is thrilled
instead of fed up, nothing more than the odd cabbage is thrown, and a riot that has already begun dies down again (`thrill` in `TUNE`). A shadow marks where each will land. A hit only stuns for a moment by then, and nobody can be stunned
again straight away, so there is always a way through.

**Demo:** *Watch the demo*, under More and then Options, plays a scripted showcase. On the title screen 9 records it to a video file (about a
minute, saved to Downloads when it ends; keep the tab in front). Enter or Esc stops it.
Pressing 8 plays a shorter reel of the newest moves and three full fights, for people who already know the game.

**Saving a fight:** (not offered at the moment: `OFFERED` in `src/saved.js` brings it back) after any match, *Save this fight* is on the menu; online it is K, or the button on a phone. *Saved Fights* then appears on
the *More* menu, to watch one again (Esc stops), make a video of it (a computer saves the file; a phone asks whether to send it or save it, and will do so for part of a fight if it is stopped early; it takes as long as the fight did), or delete it. They stay on that device and in that browser: nothing
is sent anywhere, and clearing the browser's data clears them. Safari may also clear them if the game is not opened for a week, unless it is on the Home Screen.

What is saved is every button both knights pressed, not the picture, so a match is only a few kilobytes and plays out exactly as it did. What
the crowd shouts is chance, and differs. A fight only comes out the same under the rules it was fought with, so a copy of `combat.js` and
`trig.js` is saved once for each version (`src/saved.js`). Those two must keep working on their own, importing nothing else, and `scene.js`
and `knight.js` should go on coping with duels from older rules.

**Online:** *Play Online* on the main menu. *Create room* opens a room for up to ten; send people the link. *Tournament* takes two to four
people, and beginner bots fill the empty places. On phones the left thumb is a joystick, wherever
it comes down: drag to walk, push up or down to move the spear a step, flick to sprint (`src/online/stick.js`). The right has buttons.

- An open room is like the crowd round an arcade cabinet. The first two there fight, and everyone after them stands in the street and
  watches, in their own colours. People can arrive or leave at any time; whoever comes in the middle of a fight is brought up to date.
  Anyone watching can press Enter (or the button on a phone) to put a coin down, like a quarter on the edge of the cabinet. The winner stays
  on and the next in line replaces the loser; if a fighter leaves, or steps down to watch, the next in line takes the place. With nobody in
  line the same two can have a rematch, and an empty place goes to the first to press *Step in*. A fighter who drops out keeps it for 15 seconds.
- *Practice* on the main menu is a straw dummy, or a fight with an easy, medium or hard computer knight, in any arena and weather. The story knows nothing of it,
  and a second player can break into those fights too. The dummy is also there while waiting in a room for somebody to come, with the same reach and timing as a real fight
  (`src/practice.js`, `src/dummy.js`). When a challenger comes a horn sounds, the dummy is dragged off, they walk back to their mark and the challenger walks in.
  That takes the same time on both machines and the fight itself has not begun, so neither gets a head start (`src/online/arrival.js`).
- When somebody drops out or goes quiet, the fight stops and a marshal runs in: "Hold!" The world carries on around it, people can talk, and
  the villagers explain where the missing knight has got to. Everyone gets a moment after "Fight on!" before it resumes. (`src/online/halt.js`)
- The bracket: two first fights, the winners meet, the losers meet. Then whoever lost the winners' fight meets whoever won
  the losers', for a place in the championship against the undefeated knight. Everyone else watches the current fight,
  and their knights stand in the background. Everyone picks a name and one of eleven
  knights, then locks in; no two can wear the same. Names get a Sir whether they like it or not.
- Two bots drawn together settle it with a coin. Leave your own fight for 20 seconds, or 60 when it is called, and you
  forfeit and a bot takes your place.
- T opens a box to type in (a button on a phone): 30 letters at most, one message every three seconds, which the server enforces. It
  shows over your knight, whether you are fighting or watching a tournament from the street, and so do dots while you type, when
  your knight only stands there. Other people's messages can be turned off under Options, or with Esc in a match. Nothing is kept.
- Anyone watching also has a button on each side (or the left and right arrows), to cheer for that knight without typing. Nearly half the time it
  is something rude about the other one instead. It counts as talking, so it has the same three seconds' wait. The lines are in `src/online/cheer.js`.
- **Nothing pops up in an open room.** An invite link goes straight in (whoever has not said what they are called gets a name from `NAMELESS`). With a place free you have it; with two already fighting you watch. With no
  fight on, everybody has the yard and a straw dummy to themselves, the others stand along the street and can be talked to, and the marshal comes over to say so (`practise` and `host` in `src/online/ring.js`).
  The panel with the link and who is here opens only when asked for. A place is never kept for somebody who has gone, unless a fight is on.
- The box for a code also takes a lasting room's name, or a whole link however it was copied, and whatever else can be said on the address (`src/online/entry.js`), as a game on a phone's
  Home Screen has no address bar.
- The room's code is always on the screen, and in the panel for leaving, with its link. An open room is kept for 12 hours after the last of them has gone (`KEEP` in `server/room.js`), and
  *Play online* offers whoever was in it the way back, to their own place if it is still being held (`wayBack` in `src/online/lobby.js`). On Cloudflare only what was asked for is written
  down, not the fight. A tournament is not kept.
- A lasting room (`server/hall.js`) has a name on the address, such as `?room=the-pit-bcdf`, and is kept for 30 days after anybody was last in it. Whoever made it has its key, on that
  device only, and nobody else can delete it. Making one takes a word on the address (`src/secret.js`), which the server checks as well. Run locally, they last as long as the server does.
- There is no slow motion online: it would pull the two machines apart.
- Nobody should be able to see the connection. A fight runs up to 0.3 s ahead of the other's buttons before it has to stop (`LIMIT`), a machine that was busy for a moment makes up
  the time (`LATE`), and the two are brought level without ever running more than 5% fast or slow (`pace`, all in `src/online/rollback.js`). Those watching are 0.3 s behind.
- If a fight does have to stop for half a second or more, the marshal runs in, holds them for about two seconds and sends them back to it, at most once every 15 s. Everything
  stays as it was. The hold is a button (`HOLD`, `waits` in `src/combat.js`), so it begins and ends at the same tick for everybody. Were each machine to wait on its own account, its
  silence would stop the other, and so on for ever.
- What the graphics card has to prepare is prepared on the title screen (`src/warm.js`). Phaser would do it when first wanted, and online everybody waits for whoever is held up.

**Changing the combat without breaking online:** both players' machines run the whole duel and send only button presses, so
they must agree to the last bit. In `combat.js` keep all state in plain data on the duel, and use no `Math.random`, no clocks,
and no `Math.sin`, `cos` or `atan2` (browsers differ; use `trig.js`). A new kind of button needs a bit in `encode` and
`decode` in `src/online/rollback.js`, and `MAX_INPUT` raised there and in `server/room.js`. The tests catch most slips, and
`npm run test:engines` compares Chrome's engine with Safari's. People with different rules loaded are asked to reload.

- `src/combat.js`: the rules, with no Phaser. All balance numbers are in `TUNE` at the top.
- `src/scene.js`: screens, HUD, effects. `src/knight.js`: how each move is drawn.
- `src/livery.js`: the knights' colours. Add a line there for a new knight; no drawing needed. `src/crowd.js`: knights watching from behind,
  each with their own temper.
- `src/banter.js`: what wounded knights cry and what the crowd shouts. Add lines freely; keep them short.
- `src/voices.js`: the knights' own voices, which are real people's, crushed (`scripts/crush.py`). The files are in `public/assets/voices`, as `.ogg` and `.mp3`: `WL_WOUND_1` is the first wound of voice WL, and the other
  kinds are `DEATH` and `THRUST`, which a voice need not have: the cry of one thrust in three that is not low. It comes as the spear goes out, but those in `TURN` have a first part, for while it is drawn back. Capitals matter. Add `WL_WOUND_4` and it is used. `SPEAKS` says who has which voice and how deep. A cry comes when a leg is finished, and again, louder and deeper, when they are brought to their knees.
  `OG_DEATH_1` is the sound from 2013, which is everybody's: half of those struck down die with it, whoever they are, and all who bleed to death. The deaths of the voices in `LENT` are for
  every knight, besides their own. Only what the two who are fighting may say is fetched.
- `src/village.js`: the square behind the fight, with its torches, smoke and villagers. Only for show: nothing in it touches the rules.
- `src/marshal.js`: the marshal who stops an online fight that cannot go on. Drawn in code, like the villagers.
- `src/view.js`: the camera, and the planes that slide past at their own pace. `src/walls.js`: the ends of the field.
- `src/light.js`: dusk, and the torches and windows that push it back. It only paints; it never touches the fight.
  Add `?speed` to the address to see how fast everything runs.
- `src/sky.js`: clouds, and how much moon they leave. It runs off the time of day, so everyone online sees the same sky.
- `src/menu.js`: how the menus work. What is on them is `screens` in `src/scene.js`. `src/help.js`: the How to Play pages. `src/credits.js`: the Credits page, under *More*.
- `src/phone.js`: a bigger picture on phones, the whole screen, and none of a web page's habits. `public/manifest.json` makes it an app
  on the Home Screen.
- `src/input.js`, `src/sfx.js`, `src/backdrop.js`, `src/gore.js`: controls, synth sounds, background, blood.
- `src/bots.js`: computer fighters in four styles. `scripts/tournament.js` plays them against each other.
- `src/look.js`: what page elements share with the game: its lettering as a web font (`src/pixelfont.js`, made from `font.png` by `scripts/make_webfont.py`), the size of a pixel (`--u`),
  corners and the heart. Use `LETTERS` for anything new, at 8 px times a whole number.
- `src/saved.js`: saved fights, and the rules they need. `src/rules.js`: those rules, as text.
- `src/demo.js`: the showcase script. `src/recorder.js`: saves it as video.
- `scripts/draw_knights.py`: draws every combat animation from the original knight's pixels. Edit a pose, rerun it.
  It cuts the empty space off each drawing, keeps identical ones once, and packs them together. `src/sheets.js` finds them again, so the rest of the
  game still asks for a frame by its number. The sheets are about a quarter as tall as the most some phones can take, which leaves room for 100 or more new deaths.
- `scripts/profile.js`: how heavy the game is. `npm run profile` measures it as it is, and `npm run profile -- 2c34de8 .` two versions side by side:
  work per frame, hitches, memory for art and sound, download and loading. It needs Chrome.
  `scripts/report.js` makes a note of it after each push, which GitHub leaves on the commit if something really changed (`.github/workflows/report.yml`).
- `scripts/make_assets.py`: rebuilds `public/assets` from the original art.
- `scripts/crush.py`: makes any recording sound like the death cry of 2013. `python3 v2/scripts/crush.py scream.m4a`; `--help` says what can be changed.
- `scripts/make_music.py`: writes and plays the newer songs. `crowned` is for beating the King. Whoever wins a round with `decider` playing keeps it until their next fight (`glory` in `src/scene.js`). `decider` is Stephen Baker's *Battlefight 2* on the instruments of
  2013. In the story it is the song of every fight, and of the map, from its beginning, for as long as the manor is wagered and not won back (`playStory` in `src/scene.js`), and is never
  heard otherwise. Everywhere else it is for the round that decides a level match (`suspense`). There the battle song dies away with whoever just fell, and after a hush
  this one comes in a bar early, so that its trumpets land on *Fight!*: few rounds last long enough to build up to them. Each is fetched when it may soon be needed, and forgotten afterwards. Change a note,
  rerun it. They are as plain as the battle song on purpose.
- `src/online/`: `rollback.js` hides the lag by guessing and replaying, `fight.js` is a duel, `table.js` lets others watch one, `ring.js` is
  an open room, `cup.js` a tournament, `chat.js` the talking, `cheer.js` the buttons for cheering,
  `lobby.js` the menus and bracket, `touch.js` the phone buttons.
- `server/`: open rooms (`ring.js`) and tournaments (`cup.js`), shared by `worker/index.js` (Cloudflare) and `server/local.js` (this machine).
- `scripts/play_online.js`, `scripts/play_tournament.js`: whole matches between real browser windows.
