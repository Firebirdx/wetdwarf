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

## Rules (v5)
The numbers live in `CFG` at the top of `data.js`.

**Three signs run everything: Sword, Candle, Cup.** They are a hero's three stats, what a trial tests, what an item adds, and what the Door demands.

**Win.** The company wins by asking the true Question at Corbenic. The betrayer wins when the Waste fills. There is no other clock.

**A day.** Dawn shows an omen with a good side and a bad side. The day's leader (it rotates) names one hero to **rest**, who recovers 2 Vigor.
Each hero takes a turn. The three who are not resting stand watch.

**A turn: 3 actions.** Ride up to 2 tiles over known land, or 1 tile into the unknown. Discovering a new tile ends your riding for the turn. Attempt a trial. Search a wild tile (once a day, unless it has withered). Accuse. Ask the Question.
Giving, asking for and using items is free with someone on your tile. Cursed items cannot be given away.
A hero with no Vigor left falls: back to Camelot, and the Waste rises by 1.

**Trials.** Pick an approach. Each matching item you carry is one success. Then roll dice equal to your stat, plus 1 per companion here; 4+ is a success.
Your own items stack, companions' items do not. They can hand them to you first, if they trust you. You carry at most 3.

**Visions.** Holy tiles show the finder, and only the finder, one false Question. They tell the table what they saw. They may lie.
There are four false Questions and only three visions, so perfect information still leaves two candidates.

**The watch.** As each watcher ends their turn they secretly choose: stand watch, or let the dark in. Even a loyal watcher rolls a die
and nods off if it is no higher than the Vigor they are missing. Only they are told. If all three stay awake the omen's good side happens; if not, the bad side.
The table learns only which.

**The Door.** To ask, three heroes at Corbenic each lay down one item: a Sword, a Candle and a Cup. Each picks which item to leave, and any of them may refuse. The items are spent, and the Door opens once a day.
A wrong Question costs Waste, is known to be false, and **exposes the betrayer**.

**Accusing.** 1 action. The accuser and one of the two others condemns. Right: exposed and driven back to Camelot. Wrong: Waste +2.

**Exposed.** The betrayer drops everything and acts as soon as the current turn ends. From then on they ride, fight, or spend 2 actions
blighting the land for 1 Waste. **While they stand at Corbenic nobody can ask.** They cannot be killed, and roll 8 dice in every bout whoever they are.
Anyone can start one bout a turn. A hero fights with their strongest sign, items and companions included. A tie changes nothing. If the betrayer wins it they deal 2 wounds or take an item. If a loyal hero wins it they drive the betrayer back to Camelot,
take an item, or make them confess whether one vision was a lie, which costs 1 Waste. Nights no longer have a watch: the leader names one hero to lose 1 Vigor, or the bad side happens.

**Renown.** A won trial gives 1 to the hero and to each companion who helped. Each hero has a lasting power and a once-only great deed.
Level 2 (3 Renown): choose one. Level 3 (7 Renown): gain the other.

**The map.** 22 tiles. All are in every game, but where they land is up to the players, and the order is shuffled within four bands so that Corbenic turns up in the third.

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

### Balance of v2 (1,000 to 2,000 simulated games a step)
| Problem seen | Change |
|---|---|
| Company 70%, 10.4 days: too long | Tiles come in bands, wild land can be searched, one bout a turn |
| Company 81 to 94% after that | Three visions, not four |
| An exposed betrayer could only stall | Blighting costs 2 actions, not a whole turn |
| Two thirds of right verdicts came from a power that detects lies | Those powers replaced. Only one item and one omen can test a claim |

### After the first table of four separate players (v2)
The players could not see each other's secrets and talked in character. The betrayer won on day 7, on the company's second wrong Question. All four scored it 8 out of 10.
All four said to keep the secret watch with its honest nod-offs: it caused the accusations, the confessions and the deduction that caught the betrayer.

| Point raised | Decision |
|---|---|
| The betrayer was caught, but the last Question was still a coin flip | **Accepted.** Beat the betrayer in a bout and you can make them confess |
| The exposed betrayer sat out the ending | **Accepted.** No lost turn |
| Two Questions could be asked in one turn | **Accepted.** The Door opens once a day |
| The Door chose which item you spent | **Accepted.** Each hero chooses |
| "Ruled out by Palamedes" still looked trustworthy after they were exposed | **Accepted.** Marked on the list |
| Turns with nothing left but "End turn" | **Accepted.** They end by themselves. Throwing off the mask now needs an action in hand, so a pause gives nothing away |
| Items came so fast that the Door stopped costing anything | **Kept.** In the second table spare items were what made a second asking possible, and all four named them as driving their plans |

### After the rules check, the usability review and the second table (v3)
The rules check found eight places where the code did not do what a card said. All are fixed. The worst: Dindrane's vigil forgave deliberate sabotage, and computer players could see something their seat could not.
The usability review led to: whose turn it is announced, names always visible on a phone, "Not now" on trials, a second question before unmasking, an account of what filled the Waste, and an outline of a day in the rules.

In the second table the company won on day 8, with the Waste at 6. Fun: 8, 7, 7 and 7. The betrayer scored the hidden half about 8 and the exposed half 3.

| Point raised | Decision |
|---|---|
| One omen publicly judged a claim. The best lie is to rule out the true Question, so a proven lie gives away the betrayer and the answer together | **Accepted.** The Siege Perilous now says how many lies it has heard, not whose |
| The exposed betrayer had nothing to do and no way to touch the Door | **Accepted.** They act at once, and can bar the Door in person. The ending is now a fight for the threshold |
| Two or three turns spent only riding to Corbenic (both tables) | **Accepted.** 2 tiles an action over known land |
| "Vigor 3/5" on the betrayer made no sense to anyone | **Cut.** In 244 simulated exposures the betrayer's Vigor ran out once. They no longer have any, and never lose a turn |
| Gawain won 44% as the betrayer and the others 22 to 32% | **Accepted.** The betrayer rolls 6 dice whoever they are. Now 24 to 38% |
| "The night vote is never a real choice for the loyal" | **Refused.** It has to be asked, or being asked would give the betrayer away |

### After the third table (v4)
The company won on day 8, with the Waste at 7. Fun: 7.5, 7, 8 and 7. The betrayer scored the exposed half 8, up from 3, and called holding the Door the best part. The others gave that half 8, 6 and 5.

| Point raised | Decision |
|---|---|
| A confession "turned a coin flip into certainty", so the last Question was flat. The first table had disliked the coin flip | **Accepted, halfway.** A confession now costs 1 Waste. Certainty can be bought with time |
| Heroes with a low Sword could not fight the betrayer (raised at two tables) | **Accepted.** A hero fights with their strongest sign. The betrayer rolls 8 dice to match: even odds against a company that stands together, poor odds for anyone alone |
| Nobody could tell a good fight from a bad one | **Accepted.** The button gives the chance of winning and of losing |
| Ties, scattered items, who names the night's volunteer, where land can be blighted | **Accepted.** All now stated |
| "The night's 1 Vigor is a formality" | **Kept** for now. It drains heroes the betrayer is also wounding. A candidate for the next cut |

## Where it stands
Over 2,000 simulated games: the company wins 71%, in 8.0 days, with about 200 decisions a game. Each hero wins 23 to 34% of games as the betrayer.
The betrayer is exposed in about 80% of games, on day 5 or 6 as a rule, bars the Door 1.8 times a game and is driven off it 1.4 times.
Computer players weigh evidence better than people do, so expect a real table to be closer to even.
At the three tables of separate players, the betrayer won one game and the company two. All three ended on day 7 or 8.

**Not tested:** real people. The tables were language models playing by text, and they are patient, polite and good at arithmetic.
The things to watch with people are the length, whether the watch is understood the first time, and whether anyone enjoys lying on day 1.

**If it feels wrong, turn these first** (`CFG` in `data.js`): `betrayerDice` for the final fight, `wasteMax` for length and pressure, `wrongQuestion` for how much a guess costs.
