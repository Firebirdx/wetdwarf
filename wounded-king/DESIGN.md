# The Wounded King: design notes

## What the brief asked for
A cooperative, tile-exploring Arthurian quest in the browser, loosely after *Betrayal at House on the Hill*.
4 players, about 45 minutes, one of them a betrayer. Simple stats, special abilities, at most 3 levels.
Random tiles, random events with the consequential ones late, monsters you do not always fight, riddles.
Small rule set. The fun should come from choices made together and the stories that fall out. One scenario. A prototype.

## Goals, in priority order (used to settle arguments)
1. **People talk to each other.** Every rule should give the table something to argue about.
2. **Small enough to teach in three minutes.** A rule that doesn't start a conversation is a candidate for cutting.
3. **The betrayer has fun in every phase**: hidden, suspected and unmasked.
4. **The ending is earned.** The last two rounds should feel like the climax, not a dice roll or a countdown.
5. **It is actually Arthurian.** Mechanics should come from the myths, not be painted with them.
6. 4 players, about 45 minutes, one shared screen passed around. Empty seats can be played by the computer.

## Premise
The Fisher King lies wounded and his land is dying with him. In the legend Percival reaches the Grail castle and
fails because he does not ask the right question. The company must find Corbenic, work out which of five Questions
heals the King, and ask it. One hero is secretly sworn to Klingsor. (He is Wolfram's magician from *Parzival*; making him the Grail's enemy is Wagner's idea.)

## Rules (v2)
**Three signs run everything: Sword, Candle, Cup.** They are a hero's three stats, what a trial tests, what an item adds, and what the Door demands.

**Win.** The company wins by asking the true Question at Corbenic. The betrayer wins when the Waste fills. There is no other clock.

**A day.** Dawn shows an omen with a good side and a bad side. The day's leader (it rotates) names one hero to **rest**, who recovers 2 Vigor.
Each hero takes a turn. The three who are not resting stand watch.

**A turn: 3 actions.** Ride one tile. Discovering a new tile ends your riding for the turn. Attempt a trial. Search a wild tile. Accuse. Ask the Question.
Giving, asking for and using items is free with someone on your tile.

**Trials.** Pick an approach. Each matching item you carry is one success. Then roll dice equal to your stat, plus 1 per companion here; 4+ is a success.
Your own items stack, companions' items do not. They can hand them to you first, if they trust you. You carry at most 3.

**Visions.** Holy tiles show the finder, and only the finder, one false Question. They tell the table what they saw. They may lie.

**The watch.** As each watcher ends their turn they secretly choose: stand watch, or let the dark in. Even a loyal watcher rolls a die
and nods off if it is no higher than the Vigor they are missing. Only they are told. If all three stay awake the omen's good side happens; if not, the bad side.
The table learns only which.

**The Door.** To ask, three heroes at Corbenic each lay down one item: a Sword, a Candle and a Cup. Any of them may refuse. The items are spent.
A wrong Question costs Waste, is known to be false, and **exposes the betrayer**.

**Accusing.** 1 action. The accuser and one of the two others condemns. Right: exposed, beaten back to Camelot, loses a turn. Wrong: Waste +2.

**Exposed.** The betrayer drops everything and hunts: ride, strike, or spend a whole turn blighting the land for 1 Waste. The winner of a bout
deals 2 wounds or takes an item. Nights no longer have a watch: one hero must bleed for 1 Vigor or the bad side happens.

**Renown.** A won trial gives 1 to the hero and to each companion who helped. Each hero has a lasting power and a once-only great deed.
Level 2: choose one. Level 3: gain the other.

## Process
| Phase | Work | Done when |
|---|---|---|
| 1. Frame | Goals, v1 rules, card data, headless rules engine | A full game runs without a screen |
| 2. Challenge | Independent reviewers attack v1 from different angles | Each point is accepted, or refused with a reason, in the log below |
| 3. Balance | Computer players and thousands of simulated games | Win rate, length and pacing hit the targets |
| 4. Play it as people | Sonnet players in a text version, with hidden roles and table talk | No dead mechanics; every phase has a decision |
| 5. Build | The browser table | A whole game can be played by mouse or touch |
| 6. Test | Scripted browser games, phone and desktop, then a fresh reviewer | No crashes or leaked secrets |
| 7. Cut | Remove what nobody used | The rules fit one screen |

## Decision log

### After the v1 reviews (three independent reviewers) and 2,000 simulated games
v1 result: the company won 96%, in 6.5 days, with Corbenic found on day 2.

| Point raised | By | Decision |
|---|---|---|
| Riding in pairs makes every claim certain, which solves the game | Traitor | **Accepted.** Visions are private. Loses "that is not what we saw!", gains "whom do we trust to go?" |
| Guess-and-check is cheap | Traitor, simulation | **Accepted.** The Door needs three heroes and three items per asking |
| The client wants items to matter, and to stack | Client | **Accepted.** Items carry a sign. They win trials, they stack on one hero, and they are the key to the ending |
| Four signs let the table route round a hoarder | Teaching | **Accepted.** Three signs, one of each |
| Might, Wit and Grace are one vocabulary too many beside signs | Teaching, extended here | **Accepted.** The signs are the stats |
| The watch total never says who | Traitor | **Accepted.** Three watchers, chosen by a leader, one public result |
| Sleeping heals, so visible Vigor gives sleepers away | Teaching | **Changed.** Sleep is now a private accident that gets likelier with wounds. The hurt are natural suspects, and being hurt is good cover |
| No climax; "The mask falls" arrives after the game is over | Traitor | **Accepted.** The first wrong Question exposes the betrayer |
| An exposed betrayer just raises a number | Traitor | **Accepted.** They hunt and steal the keys to the Door |
| Corbenic is found on day 2 | Traitor, simulation | **Accepted.** Discovery ends riding |
| Two clocks | Teaching | **Accepted.** Waste only |
| Withering's +1 is invisible | Teaching | **Accepted.** Withering is now only what the Waste looks like, and land already dead cannot be blighted |
| Duplicate and stat-only powers | Teaching | **Accepted.** 32 powers down to 24, all different |
| Cut level 3 | Teaching | **Refused.** The client asked for up to three levels. Merged instead: two powers, choose which comes first |
| Cut most items | Teaching | **Refused** for the client's reason above, but only about half have any text beyond their sign |
| Cut accusations | Considered | **Refused.** Both reviewers named them as moments to protect |
| Myth errors: two "Kings", the Glastonbury thorn, the Morholt's grave, Tristan's letter, Bran's horn | Arthurian | **Accepted**, all corrected in the cards |
| The betrayer has no motive | Arthurian | **Accepted.** One bargain per hero, on the secret oath and again when exposed. No new rule |
| Omens repeat themselves at night, and the King is absent from them | Arthurian | **Accepted.** Rewritten round one idea per act, with a line for each outcome |
| Weak riddles | Arthurian | **Accepted.** Replaced or fixed |
| Keep four signs | Arthurian | **Refused** for the Door's sake. Horns were shared out |
