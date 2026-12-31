# To do

Ideas we like but have set aside. Nothing here is promised. Take something off when it is built.

## Next

- **Try online play for real:** phones, weak connections, and a full room. So far it has only been run on one computer.

## Later

- **Camera that moves in** as the knights close, and out as they part. It needs the picture drawn at the screen's full resolution, and
  the hearts, names and menus on a layer of their own, so it would cost phones more. Do the phones first. Beware of making it harder
  to judge distance: a push-in for the big moments (a bind, a lunge that lands, a kill) may be the best part of it.
- **Lunge timing that tightens as the heart races.** Keep the right moment where it is and only narrow the room for error around it.
  Leave it until someone lands it every time.
- **Losing the spear by accident, and real unarmed fighting.** Part of the original idea in 2013.
- **Choosing your own hair and face,** for show only. The heads are a layer of their own already (`src/heads.js`).
- **Recolouring knights as they are drawn,** only if speed or memory ever becomes a problem. Now each colour somebody is fighting in gets its own
  copy of the drawings (about 3 MB). Instead there could be one set, with the graphics chip swapping the colours as it draws. Worth it for
  a great many colours or outfits on screen at once. It is more work, and needs testing on a range of phones.
- **More music,** once we know what we want. Tried and set aside: a song for the final blow, five low beats and a blip (`1-2-3-4-5-blip`, about 8 to
  10 a second), and one for the map between fights. Whatever it is must be as plain as the 2013 songs. `scripts/make_music.py` has the sounds.
- **The 2013 songs in mono,** optional. They take 25 MB of memory once unpacked, the most of anything in the game, and would take half that. Left and right are
  all but the same already, so nobody should hear it; listen first all the same. Convert from the best copy there is. Do not stream it
  instead: it could leave a gap each time it loops.
- **More than four in a tournament.** The bracket is written for exactly four, one fight at a time.
- **Notifications, matching, then an app,** in that order. Each step is of use without the next, and nearly all of it carries over.
  1. *Tell me when someone joins my room.* iPhones allow this for a web app on the Home Screen (iOS 16.4 on), once the player has tapped to
     allow it. No accounts: the server keeps that phone's push address with the room.
     Lasting rooms (`server/hall.js`) are what it is for. Still to come for those: moving the key to another device, putting somebody out, and talking while nobody is fighting.
  2. *Play a stranger.* A queue on the server. The hard part is enough people being there at once, which is what step 1 is for.
  3. *Apps for iOS and Android,* once the rules have settled: the same game wrapped with Capacitor, with its files built in, plus push,
     haptics and invite links that open it. Apple turns away bare websites, so those extras matter; check its rules at the time.
     Beware: online players need identical rules, and an app will lag behind the website. Either it fetches new game code itself,
     or the server keeps older versions playable for a while.
- **A supporter pack, and a small shop.** The game stays free everywhere, with no ads. What is sold is only looks, and never makes a knight
  harder to read or a thrust harder to see.
  - *The pack:* one payment, kept for good: colours, a plume or crest, a victory pose, and a second pack to give to a friend.
  - *The shop:* single things for about a dollar: a ribbon on the plate, a suit of armour nobody else has.
  - *Metals:* the same armour in blackened steel, with gilded trim, or battle-worn and rusty. Mostly a change of colours, so far less work
    than a new shape, which means redrawing most of a knight's 280 or so frames. A new shape should be the rare, dearer thing.
  - *Earned, never sold:* a ribbon for winning a tournament, and the like. Then a fine knight does not always mean somebody paid.
  - Never interrupt play to sell, always show what you get, no random boxes, no made-up currency.
  - *The server:* a Rails API for accounts, purchases and who owns what. Fights stay where they are, on Cloudflare, and never wait for
    it: at sign-in it hands out a signed list of what a player owns, which the game server can check for itself.
  - *First:* agree in writing with everyone whose art, music and code is in the game. Check Apple's cut and rules at the time.
- **A reputation that follows you.** Needs accounts, so it comes after them. The crowd remembers how each knight fights.
  - *Shown, never numbered:* you see it in the street before the fight. A favourite has a bigger crowd, and fans wearing a ribbon of their
    colour. A disliked one gets a crowd that came to throw fruit. The most hated get nobody at all: an empty, silent street. (A mob
    is a sort of reward for whoever likes playing the villain. Silence is not.)
  - *What counts:* how they fight, not whether they win. Up for finishing cleanly, stepping in, and long close fights. Down for letting
    people bleed to death and for always running away. Old deeds fade, so anyone can win the crowd back.
  - *Bleeding out:* once this exists, stop pausing it when the other knight backs off. Be as cruel as you like; it will be remembered.
    Not before: without a reputation to lose, waiting is simply the safest way to win.
  - *In the fight:* almost all for show. At most a favourite starts a little fired up, with a touch more breath. It must never be enough to
    decide a fight between equals, or good players only pull further ahead.
  - *Nerves:* when everyone is cheering for the other knight, a faint tremble in your hands, and in your phone. It never spoils
    anyone's aim, and it can be turned off. iPhones probably need the app for it; Android can do it from the website.
  - *Dropped connections* are not cowardice, unless it happens every time someone is losing.
  - *In the story* there is now a first taste of this, with no accounts needed: `src/following.js`.
- **Fame, which is not the same as favour.** Favour is how well they like you; fame is how many have heard of you. Someone can be famous and
  hated. A perfect run at the crown, without losing a match, ought to be worth a good deal of it (`Journey.perfect` remembers). Fame changes who turns up and what they say, and nothing about the fight.
  - *Earned against people,* and more for beating someone well known. Beating the same person again and again soon counts for nothing.
    Fights on your own device never count: nobody can check them. Hard computer knights might count a little, if they can be checked.
  - *Checking:* the rules play out the same every time from the same buttons, so the server can replay a fight and see who really won.
    That stops made-up results, though not two friends taking turns to lose, or a program playing for someone.
  - *Gossip:* the street talks about what really happened. "Did you see who's here?" "Beat @ yesterday!" "@ still hasn't recovered!" It
    needs a short history of each knight's fights. Keep it kind to whoever lost, and let anyone keep their name out of it.
    Often it need not name a loser at all: "Did you hear? @ won five in a row last week!"
    A first taste needs no accounts: what happened earlier in the same room or tournament.
- **Hired cheers,** perhaps, for the shop. Pay a few villagers to turn up and shout for you. Only ever for show: no breath, no
  reputation, and no fans' ribbons, which can only be earned. They could be plainly paid, and bad at it: "Is this the one we cheer for?"
  - *A banner with your name on it,* held up in the street. Now and then they spell it wrong: "GO GABE" one fight, "GO GAEB" the next.
    The misspelling is the joke, so say so in the shop. Names on banners are seen by everyone, so rude ones have to be kept out.
    Some hold it upside down.
  - *A banner in other people's fights,* maybe $10 for so many online fights: ten plain letters, like GO BEARS, for no reason anyone can
    see. Every one approved by us first, or picked from a list. No businesses, links, politics or digs at other players, so that it
    stays a joke and never becomes an ad. Rare enough to be a surprise. Check the use of team names before selling any.
- **Send in a fight, and a fight of the week.** Saving one on your own device is built (`src/saved.js`). This is what comes with a server.
  - *Asking:* saving stays a quiet line after every match. After a really good one there is something more noticeable: "That looked like a good
    one. Send it in as a highlight?" Rarely, only once the match is over, and never in the way of a rematch.
  - *Knowing a good one:* the crowd already half knows (`thrill`). Also a long exchange, both badly hurt, a comeback from one knee, a
    counter turned aside, the last round of a close match.
  - *Either one can send it in.* Each is asked separately. The other does not have to agree, and is not told.
  - *Names:* only of whoever sent it in. If both did it is "Gabe against Will"; if only Gabe did, "Gabe against the Blue Knight", as if
    against anyone. Someone can also send one in and leave their own name out. What was typed in chat is never included.
  - *Looks can name someone too:* once people have bought or earned their own armour, ribbons and banners, whoever did not send it in is
    shown as a plain knight.
  - *Then:* a link that opens a fight, and a few of the best each week, on the website and wherever else we post, picked by a person.
  - *Beware:* a saved fight carries its own copy of the rules, which is code. Never run a copy that came from somebody else: the server
    must keep each version of the rules itself, and a fight sent in only says which one it needs.

**More rounds like the tax cart** (Will's idea. They could be met on the map as the cart is: `OUTINGS` in `src/story.js`)

- *Rotten fruit, before the knights start throwing spears:* a mob of children facing you and throwing it, not people at the rail. Dodge, walk or sprint clear of it.
- *Rings:* hung at different heights, some swinging, to throw spears through. The further off you stand, the more each is worth.

**The tax cart without a clock** (an idea, not decided)

- Instead of counting down from 35, let the guards be heard and seen coming: a horn far off, then torches among the houses that grow nearer, people in the
  street looking round and shouting, hoofbeats getting louder, and at the end the guards themselves. The bar for what is left of the cart could stay.

**A guard who blocks the road** (an idea, not decided)

- Met on the map like the tax cart: one of the King's guards, and one quick round against him. He should not fight like the knights: a shield, perhaps.

**Striking before the introduction is over** (Gabe's idea, set aside)

- The marshal announces both knights, and they stand still while he does (`src/crier.js`). Perhaps they could move, and strike. Only a blow landed before he has finished
  should count as dishonourable, not a step forward, and the other must be able to defend himself. Nobody says so: the street gasps, and remembers (a deed in `DEEDS`).

**Somewhere better for saving a fight**

- It is hidden for now (`OFFERED` in `src/saved.js`). On a phone the button only said "Save", and people took it for saving how far they had got.

**Who gets the old master** (undecided)

- Lessons with wooden sticks are built and hidden (`src/lesson.js`, `src/drills.js`, `src/secret.js`). Ideas for who has them: whoever has won the crown, or supporters. It teaches, and does not
  make a knight any stronger. Other lessons could follow: slipping out of a bind, the lunge, dodging and striking back.
