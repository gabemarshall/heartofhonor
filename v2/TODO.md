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
- **More than four in a tournament.** The bracket is written for exactly four, one fight at a time.
- **Notifications, matching, then an app,** in that order. Each step is of use without the next, and nearly all of it carries over.
  1. *Tell me when someone joins my room.* iPhones allow this for a web app on the Home Screen (iOS 16.4 on), once the player has tapped to
     allow it. No accounts: the server keeps that phone's push address with the room.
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
