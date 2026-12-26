# The Wounded King

A co-operative Arthurian quest for four, on one screen, in about 45 minutes. One of you is sworn to the enemy.
The computer plays any seat without a person.

**To play:** open `index.html` in a browser. There is nothing to install. The game saves itself in that browser after every choice.

## What is where
| File | What it holds |
|---|---|
| `data.js` | Every hero, tile, item, encounter, omen, riddle and ending, and the numbers (`CFG`, at the top) |
| `engine.js` | The rules. No screen: it asks for decisions and announces results |
| `bots.js` | The computer players. They use only what their seat is allowed to know |
| `ui.js`, `style.css`, `art.js`, `text.js` | The table you see |
| `DESIGN.md` | Goals, rules, and why each thing was kept, changed or cut |
| `tools/` | For testing. These need Node |

## Changing the balance
Edit `CFG` in `data.js`, or try a change first without editing anything:

    node tools/sim.js 1000
    node tools/sim.js 1000 wasteMax=11 wrongQuestion=4

Each run plays that many games with computer players and reports who won, how long they took and how the betrayer was found.

A saved game is replayed from its choices, so changing the rules or cards breaks games in progress. Raise `CFG.version` when you do, and old saves are ignored.

## Testing
    node tools/browser-test.js 3 4 1280    3 games, 4 people, 1280 pixels wide: random clicks through the real page (needs Playwright)
    SENSIBLE=1 node tools/browser-test.js  the same, but making sensible choices, so it reaches the Door, fights and wins
    node tools/table.js                    a text table where separate players each see only their own secrets
