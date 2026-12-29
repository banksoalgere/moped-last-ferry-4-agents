# The Last Ferry · Game D

[Play Game D](https://moped.dev/lab/the-last-ferry/play/d/) · [Try all four games and vote](https://moped.dev/lab/the-last-ferry/#play) · [Read the Moped Lab report](https://moped.dev/lab/the-last-ferry/)

[![Game D from The Last Ferry](preview.jpg)](https://moped.dev/lab/the-last-ferry/play/d/)

Steal a prize in an Italian seaside town, shake the police and catch the departing ferry. Rewind and your previous ride becomes part of your crew.

Approach the pier with a crew while the police are after you. Your earlier rider can open the gate to the ferry.

## The experiment

Moped gave teams of 1, 2, 4 and 8 coding agents the [same game brief](game/GAME.md), Three.js and the same artwork. Each team decided when to stop. **4 agents** built Game D in **27 minutes and 53 seconds** using GPT-6.3 Astra in T3 Code. Each team size ran once.

The [comparison](https://moped.dev/lab/the-last-ferry/#rules) covers the four sets of game rules, original code excerpts and team timelines. You can vote on which game you would play again before you see the other votes.

## Play locally

From the repository root, run the following command and open [the game](http://127.0.0.1:8000/) in a browser with WebGL 2.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory game
```

Use WASD or the arrow keys to drive and R to rewind. See the [original controls and game notes](game/README.md) for the routes and details specific to this build.

## Original files

The [game directory](game/) contains the unmodified submission. [SHA-256 hashes](files.json) are relative to that directory. The preview and this guide were added for publication.

Three.js is bundled under its [MIT licence](game/vendor/LICENSE). Fonts are provided under the SIL Open Font License for [DM Sans](dm-sans-LICENSE.txt) and [Newsreader](newsreader-LICENSE.txt).
