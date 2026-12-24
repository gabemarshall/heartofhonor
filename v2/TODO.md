# To do

Ideas we like but have set aside. Nothing here is promised. Take something off when it is built.

## Next

- **Run smoothly on phones.** The game was sluggish in Safari and Chrome on phones, and fine on a desktop. The lighting was over 90% of
  our own work in a frame, and now takes half the time, spread out, with the same picture. Find out whether that was enough: open the
  game with `?speed` on the end of the address and read the numbers off a real phone.
  - If "work" is still high, look at the lighting while sparks fly, then at the replaying that hides lag online (`src/online/rollback.js`).
  - If "work" is low but the frames are not coming, the graphics chip is the trouble, or Phaser. Then the lighting can move into a shader.
  - Last resort: a plain dark tint in place of the lighting, as an option. William Lawrence may have better ideas.

## Later

- **Try online play for real:** phones, weak connections, and a full room. So far it has only been run on one computer.
- **Camera that moves in** as the knights close, and out as they part. It needs the picture drawn at the screen's full resolution, and
  the hearts, names and menus on a layer of their own, so it would cost phones more. Do the phones first. Beware of making it harder
  to judge distance: a push-in for the big moments (a bind, a lunge that lands, a kill) may be the best part of it.
- **Lunge timing that tightens as the heart races.** Keep the right moment where it is and only narrow the room for error around it.
  Leave it until someone lands it every time.
- **Losing the spear by accident, and real unarmed fighting.** Part of the original idea in 2013.
- **More than four in a tournament.** The bracket is written for exactly four, one fight at a time.
- **Apps for iOS and Android.** Once the game itself has settled.
