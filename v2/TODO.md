# To do

Ideas we like but have set aside. Nothing here is promised. Take something off when it is built.

## Next

- **Run smoothly on phones.** The game is sluggish in Safari and Chrome on phones, and fine on a desktop. Make the fancy lighting
  optional, under Options, and off by default on a phone (`pointer: coarse`, as the touch buttons already check).
  - Measure first, on a real phone. The main suspect is `src/light.js`: it works out every pixel of the dusk and the lamplight in
    JavaScript and uploads two whole layers each time, more often still while sparks fly. Not yet measured.
  - Something plain has to stand in for it, or the night will look like noon: a fixed dark tint, and a soft glow image at each torch.
  - Online, the machine also replays the fight to hide lag (`src/online/rollback.js`). Check that cost separately.
  - Perhaps also turn it off by itself when the frame rate stays low, whatever the device.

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
