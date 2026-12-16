# Mini gameS 🎮

Cozy little games to play with friends, in English and 中文. **Play:** https://sanila274.github.io/Mini-gameS/

| Game | Folder | Players |
|---|---|---|
| Moonpot Kitchens | `cooking/` | 1–4, co-op or 2v2, online |
| Guess My Character | `guess/` | 1v1 online, or vs Computer |

## Guess My Character
Both players see the same board of 24 characters and each secretly gets one of them. On your turn ask one yes/no question: tap a quick question (answered automatically and truthfully) or type your own (your friend answers). Tap cards to flip down who it can't be, then end your turn. Make a guess whenever you're ready: right wins, wrong loses. One player hosts and shares a 5-letter room code, the other joins.

---

# Moonpot Kitchens 🌙🍲

A cozy co-op cooking adventure for 1–4 players. Play at https://sanila274.github.io/Mini-gameS/cooking/

## Modes
- **Co-op adventure**: cook together through 6 kitchens and explore 5 magical areas on the world map.
- **Versus 2v2**: two teams of two cook in matching kitchens. Highest score wins.
- **Secret Spoiler** (3–4 players, online): everyone gets a job. Chefs cook and serve, assistants bring ingredients and wash plates. One player is secretly the Spoiler and quietly causes trouble (jams a crate, turns up a stove, hides a plate). After each round everyone votes on who did it. 3 rounds, then final scores.
- **Solo** (arrow keys) and **two on one keyboard** (P1 WASD, P2 arrows) for quick play and testing.
- **Online**: one person chooses *Host online game* and shares the 5-letter room code. Friends on other devices choose *Join with code*. Up to 4 players.

## Controls
| | Solo / online | P1 (shared keyboard) | P2 (shared keyboard) |
|---|---|---|---|
| Move | Arrow keys | WASD | Arrow keys |
| Grab / drop / talk | Space | F | K or Enter |
| Chop / wash / spray | X | G | L or Shift |
| Trick (Spoiler only) | C or Q | | |
| Pause | Esc | Esc | Esc |

Gamepads work too: plug in one or two to play with 3 or 4 people on the same computer (A grab, X/B chop, Y trick, Start pause).

## 3D
The whole game is drawn in 3D with three.js (bundled in `cooking/js/vendor`). If a device can't run WebGL it falls back to the old 2D drawing. Add `?flat` to the address to force 2D.

## Phones and tablets
The title screen has a PC / Mobile switch (it picks one automatically). In Mobile mode, turn the phone sideways: the joystick on the left moves you, and action buttons pop up on the right only when you are next to something, labelled with what they do (Take Tomato, Chop, Serve, Talk…). Tap places on the world map to pick them, and tap again to go in. The ⏸ button pauses and ⛶ goes full screen.

## Kitchens
1. **Cozy Cottage**: learn the basics.
2. **Lantern Boats**: two boats, bridges that swap every few seconds.
3. **Frostglass Cave**: slippery ice floor.
4. **Glowshroom Grove**: dark kitchen lit by lanterns, with teleport rings.
5. **Cloud Castle**: wind gusts push everyone.
6. **Dragon's Den**: lava vents bounce you around.

Burnt food catches fire and spreads. Grab the red extinguisher and hold the use key.

## Explore areas
Whispering Meadow, Lantern Riverside, Crystal Caves, Glowshroom Woods and Cloud Peaks. Each has four characters with a trial: riddles, gathering races, lost-item hunts, memory dances and critter chases. Two pressure plates open a secret gate to a chest with a cosmetic prize (solo players get a few seconds to run between plates). Three stars in a kitchen also unlock a cosmetic.

## Character creator
22 species (cat, puppy, bunny, fox, panda, axolotl, dragon, ghost, slime and more), 28 colours for fur, accents and apron, plus hats, face items, wings, capes and eyes.

## How online play works
The game is a static site. Online play uses WebRTC through PeerJS (bundled in `cooking/js/vendor`) and the free public PeerJS server to swap room codes. The host's browser runs the game; guests send key presses and receive the world 20 times a second. Most home networks work. Some strict school, office or mobile networks block peer-to-peer connections; if joining fails, try another network or a phone hotspot.

Progress (stars, finished areas, unlocked items) is saved in your browser. `?all` in the URL unlocks everything for testing.
