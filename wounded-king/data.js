// The Wounded King: every card, tile, hero and tuning number lives in this file.
// Effects are short strings, e.g. 'wound:1'. engine.js `fx` lists them all.
(function (root) {
  const CFG = {
    version: 3,
    wasteMax: 12,        // the betrayer wins when the Waste reaches this
    nightWaste: 1,       // the land withers this much every night
    actions: 3,
    ride: 2,             // known tiles covered by one ride
    vigor: 4,
    carry: 3,
    visions: 3,          // of the 4 false Questions, how many can be learned from holy tiles
    levels: [3, 7],      // Renown needed for level 2 and level 3
    wrongQuestion: 3,    // Waste for asking a false Question
    verdict: 2,          // voices needed to condemn, the accuser's included
    falseAccusation: 2,  // Waste for condemning a loyal hero
    rest: 2,             // Vigor recovered by the hero who rests
    blightCost: 2,       // actions the exposed betrayer spends to add 1 Waste, once a turn
    confession: 1,       // Waste added when a beaten betrayer is made to confess
    betrayerDice: 8,     // an exposed betrayer rolls this many in a bout, whoever they are
    tileBands: [         // the tile pile, top to bottom; each band is shuffled
      { holy: 1, other: 4 }, { holy: 2, other: 4 }, { holy: 1, other: 3, corbenic: true }, { holy: 1, other: 4 }],
    perAct: [3, 3, 7],   // omens dealt from each act
    cols: 7, rows: 5,
  };

  const STATS = {
    sword: { name: 'Sword' }, candle: { name: 'Candle' }, cup: { name: 'Cup' },
  };

  const QUESTIONS = [
    { id: 'serve', text: 'Whom does the Grail serve?', short: 'The Grail' },
    { id: 'lance', text: 'Why does the lance bleed?', short: 'The lance' },
    { id: 'ails', text: 'Sire, what ails you?', short: 'The wound' },
    { id: 'stroke', text: 'Who struck the Dolorous Stroke?', short: 'The stroke' },
    { id: 'sword', text: 'Who can mend the broken sword?', short: 'The sword' },
  ];

  // Three powers each: a trait from the start, then a lasting power and a once-only deed. Level 2 gives one, level 3 the other.
  const HEROES = [
    { id: 'percival', name: 'Percival', epithet: 'the Innocent', sword: 3, candle: 1, cup: 4,
      bio: 'Raised in the forest and told never to ask too many questions. He saw the Grail once, and said nothing.',
      trait: { flag: 'rerollCup', name: 'Guileless', text: 'Once per turn, roll a failed Cup trial again.' },
      power: { flag: 'armour', name: 'Red Knight’s armour', text: 'Ignore the first wound you take each day.' },
      deed: { id: 'sure', name: 'The Grail Knight', text: 'Win your next trial this turn without rolling.' } },
    { id: 'gawain', name: 'Gawain', epithet: 'of Orkney', sword: 4, candle: 2, cup: 2,
      bio: 'Arthur’s nephew, whose strength rises with the morning sun. Courteous, proud, and once very nearly short of a head.',
      trait: { flag: 'noon', name: 'Strength of the sun', text: 'Roll 1 more die in the first trial or bout of your turn.' },
      power: { flag: 'undying', name: 'The green girdle', text: 'The first time you would fall, stand back up with 2 Vigor instead.' },
      deed: { id: 'surge', name: 'Ride, Gringolet!', text: 'Take 3 more actions this turn, and you may fight again.' } },
    { id: 'morgan', name: 'Morgan le Fay', epithet: 'of Avalon', sword: 1, candle: 4, cup: 3,
      bio: 'Healer, enchantress, half-sister to Arthur. Half the stories call her an enemy.',
      trait: { flag: 'bloodprice', name: 'Blood price', text: 'When a trial fails by one success, you may lose 1 Vigor to win it.' },
      power: { flag: 'tend', name: 'Healer of Avalon', text: 'Action: you or a hero here recovers 2 Vigor.' },
      deed: { id: 'healall', name: 'The barge to Avalon', text: 'Every hero of the company recovers all Vigor.' } },
    { id: 'merlin', name: 'Merlin', epithet: 'the Prophet', sword: 1, candle: 4, cup: 3,
      bio: 'He remembers tomorrow better than yesterday, which makes him hard to follow and harder to trust.',
      trait: { flag: 'freeRide', name: 'Unseen ways', text: 'Your first ride each turn costs no action.' },
      power: { flag: 'double', name: 'Old magic', text: 'Each Candle you carry is worth 1 more success.' },
      deed: { id: 'foreseen', name: 'Already foreseen', text: 'Tonight’s omen ends well, whatever the watch does.' } },
    { id: 'dindrane', name: 'Dindrane', epithet: 'the Maiden of the Ship', sword: 2, candle: 2, cup: 4,
      bio: 'Percival’s sister, who gave a dish of her own blood to heal a stranger. The better knight, some say.',
      trait: { flag: 'bloodgift', name: 'Gift of blood', text: 'Action: lose 1 Vigor; another hero here recovers 3.' },
      power: { flag: 'vigil', name: 'Keeper of the vigil', text: 'While you stand watch awake, one sleeper does not break it.' },
      deed: { id: 'sacrifice', name: 'The dish of blood', text: 'Drop from 3 or more Vigor to 1. The Waste falls by 2.' } },
    { id: 'palamedes', name: 'Palamedes', epithet: 'the Hunter', sword: 3, candle: 3, cup: 2,
      bio: 'A Saracen prince who has chased the Questing Beast for half his life, and rather likes the chase.',
      trait: { flag: 'seer', name: 'Tracker', text: 'When you explore, draw two tiles and choose one.' },
      power: { flag: 'outrider', name: 'Hard rider', text: 'Discovering a tile does not end your riding.' },
      deed: { id: 'corbenic', name: 'The beast at bay', text: 'If Corbenic is found, ride there at once. If not, it is the next tile drawn.' } },
    { id: 'dagonet', name: 'Dagonet', epithet: 'Arthur’s Fool', sword: 2, candle: 3, cup: 3,
      bio: 'Knighted as a joke, he took it seriously. Nobody guards their tongue around a fool.',
      trait: { flag: 'lend', name: 'Good company', text: 'You add 2 dice, not 1, to a companion’s trial or bout.' },
      power: { flag: 'research', name: 'Fool’s errand', text: 'You can search withered land.' },
      deed: { id: 'licence', name: 'A fool’s licence', text: 'Take one item from any hero here. Nobody can object to a joke.' } },
    { id: 'ragnelle', name: 'Ragnelle', epithet: 'the Loathly Lady', sword: 2, candle: 4, cup: 2,
      bio: 'She saved Arthur’s neck with the answer to a riddle. Her price was Gawain, and a very large dinner.',
      trait: { flag: 'witfor', name: 'What I will', text: 'Once per turn, use Candle in place of a trial’s sign.' },
      power: { flag: 'bargain', name: 'Hard bargain', text: 'When you gain an item, draw two and keep one.' },
      deed: { id: 'strike', name: 'The lady’s answer', text: 'One false Question is struck out for all to see.' } },
  ];

  // kind: holy = its trial grants a vision; trial = its trial grants `win`; wild = search for a Fortune card, once a day, unless withered.
  // opts: s = sign (or 'riddle'), n = successes needed, t = what you do. Default penalty is one wound.
  // Every won trial also gives 1 Renown to the hero and to each companion who helped.
  const TILES = [
    { id: 'camelot', name: 'Camelot', kind: 'home', art: 'castle', text: 'Start your turn here and recover 1 Vigor. The fallen are carried here.' },
    { id: 'corbenic', name: 'Corbenic', kind: 'grail', art: 'grail', text: 'A candle to find the King by, a cup to offer him, and a sword to leave at the door.' },

    { id: 'perilous', name: 'Chapel Perilous', kind: 'holy', art: 'chapel', text: 'One candle burns. A hand with no arm reaches in at the window to snuff it.',
      opts: [{ s: 'candle', n: 3, t: 'Keep the flame alight' }, { s: 'sword', n: 3, t: 'Seize the hand' }] },
    { id: 'hermitage', name: 'Trevrizent’s Hermitage', kind: 'holy', art: 'hut', text: 'The hermit was a knight once. He will talk, if you will first confess.',
      opts: [{ s: 'cup', n: 3, t: 'Confess your failings' }, { s: 'candle', n: 3, t: 'Debate him through the night' }] },
    { id: 'ship', name: 'The Ship of Solomon', kind: 'holy', art: 'ship', text: 'No crew, white sails, and a warning on the hull: let none board who lack faith.',
      opts: [{ s: 'cup', n: 3, t: 'Step aboard' }, { s: 'candle', n: 3, t: 'Read the warning again, slowly' }] },
    { id: 'barenton', name: 'Fountain of Barenton', kind: 'holy', art: 'fountain', text: 'Pour water on the stone and a storm breaks. After it, a knight in black comes to ask why.',
      opts: [{ s: 'sword', n: 3, t: 'Joust the storm knight' }, { s: 'cup', n: 3, t: 'Apologise, very well' }] },
    { id: 'ladylake', name: 'The Lady’s Lake', kind: 'holy', art: 'lake', text: 'An arm clothed in white samite. She will trade a vision for the answer to a riddle.',
      opts: [{ s: 'riddle', n: 0, t: 'Answer her riddle' }, { s: 'sword', n: 3, t: 'Return a sword to the water' }] },

    { id: 'greenchapel', name: 'The Green Chapel', kind: 'trial', art: 'mound', text: 'The Green Knight hones his axe. It is your turn to receive the blow.',
      opts: [{ s: 'cup', n: 2, t: 'Bare your neck' }, { s: 'sword', n: 4, t: 'Strike first' }], win: ['renown:1', 'item'], lose: ['wound:2'] },
    { id: 'vortigern', name: 'Vortigern’s Tower', kind: 'trial', art: 'tower', text: 'It falls down every night. Under the footings, two dragons fight in their sleep.',
      opts: [{ s: 'candle', n: 2, t: 'Dig where the walls crack' }, { s: 'sword', n: 3, t: 'Wake the dragons' }], win: ['item'] },
    { id: 'swordbridge', name: 'The Sword Bridge', kind: 'trial', art: 'bridge', text: 'One blade, as long as two lances, over black water. Lancelot crossed it on bare hands.',
      opts: [{ s: 'sword', n: 2, t: 'Cross on hands and knees' }, { s: 'cup', n: 3, t: 'Walk it with eyes shut' }], win: ['item'], lose: ['wound:2'] },
    { id: 'stone', name: 'The Floating Stone', kind: 'trial', art: 'sword', text: 'A red marble block drifts downriver with a sword through it. None but the best shall draw me.',
      opts: [{ s: 'sword', n: 3, t: 'Heave' }, { s: 'cup', n: 2, t: 'Ask it nicely' }], win: ['item'] },
    { id: 'avalon', name: 'Avalon Shore', kind: 'trial', art: 'apple', text: 'Apple blossom out of season. The nine sisters know how to mend a land, for a price.',
      opts: [{ s: 'candle', n: 3, t: 'Bargain with the sisters' }, { s: 'cup', n: 3, t: 'Tend the orchard' }], win: ['waste:-1', 'heal:2', 'item'] },
    { id: 'glaston', name: 'Glastonbury', kind: 'trial', art: 'tor', text: 'Joseph’s staff took root here. It flowers at midwinter, if anyone keeps vigil.',
      opts: [{ s: 'candle', n: 3, t: 'Keep vigil by the thorn' }, { s: 'sword', n: 3, t: 'Drive the grave-robbers off' }], win: ['waste:-1', 'renown:1', 'item'] },
    { id: 'marvels', name: 'The Castle of Marvels', kind: 'trial', art: 'castle', text: 'Klingsor built it. The bed is on wheels, the floor is glass, and there is a lion.',
      opts: [{ s: 'sword', n: 3, t: 'Fight the lion' }, { s: 'riddle', n: 0, t: 'Answer the ferryman first' }], win: ['item', 'item'], lose: ['wound:2'] },

    { id: 'broceliande', name: 'Broceliande', kind: 'wild', art: 'forest', text: 'The trees lean in to listen.', find: ['renown:1'] },
    { id: 'gastemoor', name: 'The Gaste Moor', kind: 'wild', art: 'moor', text: 'No bird, no beast, no bread.', find: ['wound:1'] },
    { id: 'joyous', name: 'Joyous Gard', kind: 'wild', art: 'castle', text: 'Lancelot’s hall. The fire is lit and the gate is open.', find: ['heal:2'] },
    { id: 'badon', name: 'Badon Field', kind: 'wild', art: 'stones', text: 'Old spears still stand in the barrows, points down.', find: [] },
    { id: 'tintagel', name: 'Tintagel', kind: 'wild', art: 'tor', text: 'The sea has nearly finished with the causeway.', find: [] },
    { id: 'northgales', name: 'The Vale of Northgales', kind: 'wild', art: 'hills', text: 'A shepherd points three ways at once.', find: ['heal:1'] },
    { id: 'morholt', name: 'The Morholt’s Isle', kind: 'wild', art: 'ship', text: 'He sailed home from here with a piece of Tristan’s sword in his skull.', find: [] },
    { id: 'astolat', name: 'Astolat', kind: 'wild', art: 'lake', text: 'A barge sets off for Camelot with one passenger, and a letter.', find: ['renown:1'] },
  ];

  // Items. s = sign, n = successes it is worth (default 1). About half do something more than that.
  const ITEMS = [
    { id: 'excalibur', name: 'Excalibur', s: 'sword', n: 2, flavour: 'Drawn, it gives the light of thirty torches. Please sheathe it indoors.' },
    { id: 'broken', name: 'The broken sword', s: 'sword', flavour: 'Nobody can mend it. Everybody has a theory.' },
    { id: 'axe', name: 'The Green Knight’s axe', s: 'sword', flavour: 'One careful owner, who will want it back in a year.' },
    { id: 'shield', name: 'Evelake’s shield', s: 'sword', flag: 'armour', text: 'Ignore the first wound you take each day.', flavour: 'The cross was painted with a saint’s nosebleed. It has never dried.' },
    { id: 'lance', name: 'The bleeding lance', s: 'sword', use: 'bout', text: 'Use once: win your next bout this turn without rolling.', flavour: 'It has never stopped. Everyone is too polite to mention it.' },
    { id: 'joyhorn', name: 'The horn of the Joy', s: 'sword', use: 'summon', text: 'Use once: every other hero may ride to your tile at once.', flavour: 'When Erec blew it, the whole country came.' },
    { id: 'balin', name: 'Balin’s sword', s: 'sword', n: 2, flag: 'balin', cursed: true, text: 'Cursed: when you fail a trial, every companion here is wounded.', flavour: 'It will kill his dearest friend, she said. He kept it.' },

    { id: 'chapel', name: 'Candle of the Chapel', s: 'candle', use: 'truth', text: 'Use once: secretly see the vision behind one hero’s claim.', flavour: 'Something reached in to snuff it. It is still lit.' },
    { id: 'ring', name: 'Luned’s ring', s: 'candle', use: 'teleport', text: 'Use once: ride unseen to any tile on the map.', flavour: 'Turn the stone inward and you are nobody. Do not linger.' },
    { id: 'chess', name: 'Gwenddoleu’s chessboard', s: 'candle', use: 'scry', text: 'Use once: see the next three tiles and choose which is drawn next.', flavour: 'It plays itself, and wins.' },
    { id: 'psalter', name: 'The hermit’s psalter', s: 'candle', flavour: 'Small, damp, and mostly the sad ones.' },
    { id: 'blaise', name: 'The book of Blaise', s: 'candle', flavour: 'Merlin dictated it. It already mentions you.' },
    { id: 'lamp', name: 'The lamp of Sarras', s: 'candle', n: 2, flavour: 'It lights the way to a city nobody comes back from.' },
    { id: 'mirror', name: 'Klingsor’s mirror', s: 'candle', n: 2, flag: 'mirror', cursed: true, text: 'Cursed: on watch, you nod off as if you were missing 1 more Vigor.', flavour: 'It shows everything for six miles. It shows him you.' },

    { id: 'balm', name: 'Morgan’s balm', s: 'cup', use: 'balm', text: 'Use once: you or a hero here recovers 3 Vigor.', flavour: 'Made for madness. Do not use the whole jar.' },
    { id: 'bran', name: 'The horn of Bran the Miser', s: 'cup', use: 'feast', text: 'Use once: everyone here recovers 2 Vigor.', flavour: 'It pours whatever you ask for, and word gets round.' },
    { id: 'cauldron', name: 'The cauldron of Dyrnwch', s: 'cup', n: 2, flavour: 'It will not boil a coward’s supper.' },
    { id: 'scabbard', name: 'Excalibur’s scabbard', s: 'cup', flag: 'scabbard', text: 'No wound costs you more than 1 Vigor.', flavour: 'Worth ten of the sword, said Merlin. Nobody listened.' },
    { id: 'dish', name: 'The maiden’s dish', s: 'cup', flavour: 'Somebody’s daughter filled it.' },
    { id: 'basin', name: 'The basin of Barenton', s: 'cup', flavour: 'Solid gold, and chained to a tree until quite recently.' },
    { id: 'tristan', name: 'Tristan’s cup', s: 'cup', n: 2, flag: 'tristan', cursed: true, text: 'Cursed: when a companion here is wounded, you lose 1 Vigor too.', flavour: 'Brewed for a bride and her king. Drunk by his nephew.' },
  ];

  const ENCOUNTERS = [
    { id: 'beast', name: 'The Questing Beast', text: 'Serpent’s head, leopard’s body, and a noise in its belly like thirty couple of hounds.',
      opts: [{ s: 'sword', n: 2, t: 'Give chase' }, { s: 'cup', n: 2, t: 'Offer it water' }], win: ['renown:1'] },
    { id: 'blackknight', name: 'A knight at the ford', text: 'None shall pass, he says. He seems to have been saying it for some years.',
      opts: [{ s: 'sword', n: 2, t: 'Break a lance with him' }, { s: 'candle', n: 2, t: 'Point out the bridge' }], win: ['item'] },
    { id: 'sphinx', name: 'The lady at the crossroads', text: 'She is very old, and holds up the road with one finger. Three roads, one riddle.',
      opts: [{ s: 'riddle', n: 0, t: 'Hear the riddle' }, { s: 'sword', n: 3, t: 'Ride through' }], win: ['item'] },
    { id: 'giant', name: 'The giant of Mont-Saint-Michel', text: 'He wears a cloak sewn from the beards of kings, with one gap left.',
      opts: [{ s: 'sword', n: 3, t: 'Fight him' }, { s: 'candle', n: 3, t: 'Sell him a goat’s beard' }], win: ['item', 'renown:1'], lose: ['wound:2'] },
    { id: 'kay', name: 'Sir Kay, stuck in a tree', text: 'He would rather you did not tell anyone.',
      opts: [{ s: 'sword', n: 1, t: 'Get him down' }, { s: 'candle', n: 2, t: 'Ask what he is guarding' }], win: ['item'], lose: [] },
    { id: 'whitehart', name: 'The white hart', text: 'It looks back once, as if you were late.',
      opts: [{ s: 'cup', n: 2, t: 'Follow quietly' }, { s: 'candle', n: 2, t: 'Head it off' }], win: ['scout', 'renown:1'], lose: [] },
    { id: 'cloak', name: 'A gift of a cloak', text: 'Rich, warm, and sent by someone who did not leave a name.',
      opts: [{ s: 'candle', n: 2, t: 'Make the messenger wear it' }, { s: 'cup', n: 2, t: 'Bless it first' }], win: ['item'], lose: ['wound:2'] },
    { id: 'redcrosse', name: 'Tristan’s ring', text: 'Black sail or white? Somebody lied, and somebody died of it.',
      opts: [{ s: 'cup', n: 2, t: 'Carry it home to Cornwall' }, { s: 'candle', n: 2, t: 'Find out who lied' }], win: ['renown:1'] },
    { id: 'spring', name: 'A spring that still runs', text: 'Clear water in a dry ditch. Someone has blocked it with stones, on purpose.',
      opts: [{ s: 'sword', n: 2, t: 'Shift the stones' }, { s: 'cup', n: 2, t: 'Sing to the water' }], win: ['waste:-1'] },
    { id: 'maiden', name: 'A maiden in a tower', text: 'She says she is fine, thank you, and is it you who needs rescuing?',
      opts: [{ s: 'cup', n: 1, t: 'Admit it' }, { s: 'sword', n: 2, t: 'Climb anyway' }], win: ['heal:3', 'item'], lose: [] },
    { id: 'false', name: 'The false hermit', text: 'His beard is on crooked, and there is a smell of sulphur about the soup.',
      opts: [{ s: 'candle', n: 2, t: 'Ask him the Lord’s Prayer' }, { s: 'sword', n: 2, t: 'Overturn the table' }], win: ['item'], lose: ['wound:1', 'waste:1'] },
    { id: 'child', name: 'Children playing knights', text: 'They need a dragon. They are looking at you.',
      opts: [{ s: 'cup', n: 1, t: 'Be the dragon' }, { s: 'candle', n: 1, t: 'Teach them the rules' }], win: ['heal:2'], lose: [] },
  ];

  // Omens: shown at dawn, settled at nightfall by the watch. held / broken are the lines read out at night.
  // Act 1: the land is sick because the King is. Act 2: one of you is helping it. Act 3: the King is nearly gone.
  const EVENTS = [
    { id: 'wolves', act: 1, name: 'Wolves on the road', text: 'Nobody has hunted since the King was hurt. The wolves are thin, and past being afraid of fire.', good: ['renownAll:1'], bad: ['woundAll:1'], held: 'You keep the fire high until they lose interest.', broken: 'The fire burned down. Nobody can say when.' },
    { id: 'mist', act: 1, name: 'A mist off the marsh', text: 'Voices in it, some of them yours.', good: ['scout'], bad: ['scatter'], held: 'It thins at dawn, and there is a road where there was none.', broken: 'By morning you are all in different places, each sure the others moved.' },
    { id: 'pilgrims', act: 1, name: 'Pilgrims beg shelter', text: 'Forty of them, walking to Corbenic. They had hoped you knew the way.', good: ['waste:-1'], bad: ['waste:1'], held: 'They leave singing, and something green comes up behind them.', broken: 'They left in the night. They did not say goodbye.' },
    { id: 'feast', act: 1, name: 'An empty feast', text: 'A laid table in a ruined hall, the meat still hot. Klingsor’s compliments, to whichever of you he means.', good: ['healAll:2'], bad: ['woundAll:1'], held: 'You eat your own bread, and sleep well.', broken: 'Somebody ate. Then, since it was there, everybody did.' },
    { id: 'thief', act: 1, name: 'A thief in the camp', text: 'Small footprints lead out of the camp. None lead in.', good: ['itemTo'], bad: ['loseItem'], held: 'He drops his sack as he runs. Not all of it was yours.', broken: 'Something is missing. Everyone is very sorry to hear it.' },
    { id: 'well', act: 1, name: 'The well-maidens', text: 'They served every traveller, until a king wronged them. They would like to try again.', good: ['healAll:2'], bad: ['waste:1'], held: 'They fill your cups, and do not ask for them back.', broken: 'A hand on a wrist, in the dark. The wells are dry again.' },

    { id: 'blight', act: 2, name: 'Blight in the barley', text: 'It turns to ash overnight, still standing in rows. Someone has walked down the middle.', good: ['renownAll:1'], bad: ['waste:2'], held: 'You burn one field, and save the next.', broken: 'You wake with ash on your boots. So does everyone.' },
    { id: 'siege', act: 2, name: 'The Siege Perilous speaks', text: 'The empty seat will say how many lies it has been told.', good: ['proof'], bad: ['woundAll:1'], held: 'It clears its throat, which is unpleasant in a chair.', broken: 'It was about to speak. Then somebody screamed.' },
    { id: 'widow', act: 2, name: 'The raven widow', text: 'Her knights reached Corbenic, and were too polite to ask. They are ravens now. She is counting your party.', good: ['itemTo'], bad: ['woundAll:1', 'waste:1'], held: 'She counts four, and sighs, and leaves you what her husbands carried.', broken: 'She counts again. She seems to think there is one too many.' },
    { id: 'mordred', act: 2, name: 'Mordred at the gate', text: 'He brings Arthur’s greetings, and asks which of you he should be speaking to.', good: ['renownAll:1'], bad: ['waste:2'], held: 'He gets no answer. He writes that down.', broken: 'He rides off before dawn, humming, with a letter he did not have before.' },
    { id: 'plague', act: 2, name: 'The sleeping village', text: 'Everyone in it lies down at noon with a pain in the thigh, and does not get up.', good: ['waste:-1'], bad: ['waste:2'], held: 'Towards morning one of them asks for soup.', broken: 'Now the next village is quiet too.' },
    { id: 'dragonlight', act: 2, name: 'Red dragon, white dragon', text: 'They fight above the camp all night, and one is losing.', good: ['renownAll:1', 'healAll:1'], bad: ['woundAll:2'], held: 'The red one wins. You decide to be pleased about it.', broken: 'It is very beautiful, from directly underneath.' },

    { id: 'dolorous', act: 3, name: 'The Dolorous Stroke', text: 'You dream the spear going in. Three kingdoms fall quiet at once.', good: ['waste:-1'], bad: ['waste:2'], held: 'You wake each other in time, and do not see whose hand it was.', broken: 'You see whose hand it was. By breakfast you have forgotten.' },
    { id: 'flowers', act: 3, name: 'Klingsor’s garden', text: 'Every flower turns to look at you, and asks you to stay.', good: ['healAll:2'], bad: ['scatter', 'woundAll:1'], held: 'You leave politely, by the gate, all together.', broken: 'They were very persuasive, one at a time.' },
    { id: 'camlann', act: 3, name: 'A dream of Camlann', text: 'An adder, a drawn sword, and a whole field misunderstanding it.', good: ['renownAll:1'], bad: ['woundAll:2'], held: 'Someone treads on the adder. Nobody draws.', broken: 'Everybody wakes with a sword already in hand.' },
    { id: 'procession', act: 3, name: 'The procession', text: 'A lance, two candlesticks, a cup. They slow as they pass, as if waiting to be asked.', good: ['strike'], bad: ['waste:1'], held: 'Somebody asks. One candle goes out.', broken: 'Nobody asks. They are used to it.' },
    { id: 'eclipse', act: 3, name: 'The noon goes out', text: 'At Corbenic they are lighting candles round a bed. Somewhere a man is laughing, politely.', good: ['renownAll:1'], bad: ['waste:2'], held: 'You count to a hundred. The sun comes back at ninety-eight.', broken: 'It comes back smaller.' },
    { id: 'bedivere', act: 3, name: 'Bedivere at the shore', text: 'He is some years early. He cannot throw the sword away, and would like to be told why he should.', good: ['itemTo', 'healAll:1'], bad: ['waste:1'], held: 'You talk until the tide turns. He gives you something to hold.', broken: 'He says he threw it. He did not throw it.' },
    { id: 'bells', act: 3, name: 'Bells under the water', text: 'A drowned church rings a bell for each Question. One is cracked.', good: ['waste:-1'], bad: ['waste:1', 'woundAll:1'], held: 'They stop, one by one, like people leaving a room.', broken: 'It rings until you cannot hear each other speak.' },
  ];

  // What Klingsor offered. Shown on the sworn hero's oath, and to everyone when they are exposed.
  const BARGAINS = {
    percival: 'Your mother fell at the bridge the day you left, and you rode on. Klingsor will let you turn back. You need only say nothing, again.',
    gawain: 'Your mother, grandmother and two sisters are in Klingsor’s Castle of Marvels. He says they are comfortable. He says it in every letter.',
    morgan: 'Arthur killed Accolon, whom you loved, and sent him to you on a bier. You can heal anyone but him. Klingsor says he can.',
    merlin: 'You have seen the rock Nimue will seal you under, and that you will teach her how. Klingsor has offered you a door.',
    dindrane: 'Klingsor showed you the churchyard: every girl who filled that dish before you. The great are always wounded. Somebody’s daughter always pays. Let this one die.',
    palamedes: 'Isolde loves Tristan because of something they drank. She is kind to you, which is worse. Klingsor has the recipe.',
    dagonet: 'They laughed when Arthur knighted you, and you bowed. Klingsor asked what you thought, listened to all of it, and did not laugh once.',
    ragnelle: 'Your stepmother cursed you with this face. Only the right husband can lift it, and you are tired of waiting. Klingsor can do it without one.',
  };

  // {q} the Question, {a} who asked it, {b} the betrayer
  const ENDINGS = {
    early: '“{q}” {a} asks it as one might ask a neighbour. The King sits up. All those years, he says, and so many polite visitors. It rains by evening, before the barley has noticed anything was wrong.',
    middle: '“{q}” {a} asks it aloud. The King turns his head, and looks at each of you in turn, like a man coming in from the cold. Outside, it begins to rain.',
    brink: '“{q}” {a}’s voice cracks on it. For a long moment, nothing. Then the King breathes in, and goes on breathing. One green field is left in Logres. It will do for seed.',
    wonHidden: '{b} cheers with the rest, half a breath late.',
    wonExposed: '{a} rides out to find {b}, with one more question.',
    lostHidden: '{b} says a few words over the King, and they are well chosen. Riding home, the others blame each other. Nobody thinks to ask {b} anything.',
    lostExposed: 'Klingsor keeps his bargain, to the letter. {b} rides away past three old companions, who do not look up. It is a long road, and there is no shade left on it.',
  };

  // Riddles: the first answer is correct; options are shuffled when shown.
  const RIDDLES = [
    ['I was a warrior’s weapon once. Now men fill me with mead, kiss me, and sometimes I call them to war.', 'A horn', 'A shield', 'A cup', 'A drum'],
    ['I am dressed in silence when I walk the earth. When I fly, my clothes sing.', 'A swan', 'An owl', 'A banner', 'The wind'],
    ['A thief in the dark ate a holy song, and was not a word the wiser.', 'A bookworm', 'A raven', 'A candle', 'A deaf monk'],
    ['A king had a year to learn what women most desire. The Loathly Lady told him. What did she say?', 'To rule themselves', 'To stay young', 'To be flattered', 'A rich husband'],
    ['The more of me you take, the more you leave behind.', 'Footsteps', 'Bread', 'Breath', 'Prisoners'],
    ['Give me food and I live. Give me drink and I die.', 'Fire', 'A fish', 'Rust', 'A flower'],
    ['I saw a wonder on the road: water that had turned to bone.', 'Ice', 'Mist', 'Chalk', 'A white hart'],
    ['I am broken the moment you name me.', 'Silence', 'An oath', 'Trust', 'A lance'],
    ['The one who makes me does not want me. The one who buys me does not use me. The one who uses me does not see me.', 'A coffin', 'A crown', 'A gift', 'A wedding ring'],
    ['I swore you an oath and I eat your bread, but you will only meet me once.', 'A traitor', 'A squire', 'A hound', 'Death'],
    ['A kind lady wrapped me and fed me among her own. I grew, and she had fewer sons for it.', 'A cuckoo', 'A squire', 'A candle', 'An oak'],
    ['I fight the wind and the water both. If I stand still, I have won.', 'An anchor', 'A ship', 'A mill', 'A swan'],
    ['Lighter than a feather, yet the strongest knight cannot hold me for long.', 'Breath', 'A grudge', 'A shield', 'A reputation'],
    ['I speak every tongue, but only after you have.', 'An echo', 'A mirror', 'A scholar', 'A bell'],
    ['I hang by a man’s thigh, and go into a hole I have filled many times before.', 'A key', 'A hunting horn', 'A purse', 'A glove'],
    ['Two brothers run ahead, two run behind, and the first pair is never caught.', 'Cart wheels', 'The seasons', 'Oars', 'Day and night'],
  ];

  const D = { CFG, STATS, QUESTIONS, HEROES, TILES, ITEMS, ENCOUNTERS, EVENTS, BARGAINS, ENDINGS, RIDDLES };
  if (typeof module !== 'undefined') module.exports = D; else root.WK_DATA = D;
})(typeof self !== 'undefined' ? self : this);
