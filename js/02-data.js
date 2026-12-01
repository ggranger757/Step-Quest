/* Step Quest — game content. Everything here is data; add worlds, items or encounters by adding entries. */
(() => {
  const D = (WB.DATA = {});

  D.PX_PER_STEP = 18;          // native pixels of ground scroll per real step
  D.COINS_PER_STEP = 1 / 40;   // 1 Walk Coin per 40 steps
  D.XP_PER_STEP = 1 / 50;      // 1 XP per 50 steps
  D.STEPS_PER_COIN = Math.round(1 / D.COINS_PER_STEP); D.STEPS_PER_XP = Math.round(1 / D.XP_PER_STEP);   // for the text
  D.HEAL_MINUTES = 15;         // HP refills on its own over time (empty to full in 15 minutes); walking does not heal
  D.DEFAULT_STRIDE_M = 0.76;
  D.MANUAL_DAY_MAX = 30000;    // steps a player can log by hand per day (sensor and Health sync are not capped)

  // parallax for the 576x324 packs: layer 1 is sky, the last layer is the ground you walk on
  const auto = (n, drift = 2) => Array.from({ length: n }, (_, i) => ['l' + (i + 1), i === 0 ? 0.02 : i === n - 1 ? 1 : +(0.1 + 0.75 * Math.pow(i / (n - 1), 1.4)).toFixed(2), i === 0 ? drift : 0]);
  const S1 = [['clouds1', 0.02, 1.5], ['clouds2', 0.05, 5], ['ground_houses_bg', 0.18], ['ground_houses2', 0.32], ['ground_houses', 0.55], ['fence', 0.82], ['road', 1]];
  const S4 = [['bg', 0.04], ['rail_wall', 0.2], ['train', 0.34], ['columns_floor', 0.6], ['wires', 0.78], ['infopost_wires', 0.92], ['floor_underfloor', 1]];

  // ---------- Worlds (50) ----------
  // pool: the creatures that live here, picked to suit the place (aggressive ones start battles). boss: the guardian met at 100% explored.
  D.WORLDS = [
    { id: 'rust', name: 'Rust Hollow', scene: 's1', ground: 236, length: 3000, unlock: 1, ambient: 'dust', pool: ['snake', 'hyena', 'lazybat'], boss: 'turtle', merchant: 'trader1', layers: S1,
      blurb: 'Collapsed shacks under a copper sky. Every journey starts here.', landmarks: ['The Leaning Shack', 'Broken Fence Line', 'Copper Ridge', 'Hollow’s End'] },
    { id: 'verdant', name: 'Verdant Ruins', scene: 's2', ground: 232, length: 4000, unlock: 3, ambient: 'leaves', pool: ['bulbspitter', 'snapjaw', 'vulture'], boss: 'thornbeast', merchant: 'trader2',
      layers: [['sky', 0.01], ['bird1', 0.03, 9], ['bird3', 0.04, 6], ['houses_trees_bg', 0.18], ['houses', 0.36], ['bird2', 0.45, 14], ['car_trees_etc', 0.62], ['fence', 0.85], ['road', 1]],
      blurb: 'A drowned city the forest took back. Birds nest in the towers.', landmarks: ['Rooted Sedan', 'Tower of Vines', 'Birdcall Plaza', 'Green Gate'] },
    { id: 'outpost', name: 'Wasteland Outpost', scene: 'w1', ground: 300, length: 5000, unlock: 5, ambient: 'dust', pool: ['scorpio', 'alien', 'hyena'], boss: 'brute', merchant: 'trader3', layers: auto(3),
      blurb: 'Razor wire, scrap walls and a hand-painted DANGER sign. Someone still guards it.', landmarks: ['Danger Gate', 'Wrecked Plane', 'Windmill Tower', 'Stay Out Wall'] },
    { id: 'carnival', name: 'Moonlit Carnival', scene: 's3', ground: 240, length: 5500, unlock: 6, ambient: 'fireflies', pool: ['twoface', 'procrastinator', 'grinbloom'], boss: 'bloater', merchant: 'trader3',
      layers: [['sky', 0], ['moon', 0.01], ['sand_back', 0.14], ['sand_objects3', 0.28], ['sand_objects2', 0.46], ['sand_objects1', 0.7], ['sand', 1]],
      blurb: 'A fairground half-swallowed by dunes. The clown still smiles at the moon.', landmarks: ['The Grinning Gate', 'Rusted Wheel', 'Swing Ride Ruins', 'Moon Dune'] },
    { id: 'stilts', name: 'Stilt Woods', scene: 'w2', ground: 312, length: 6000, unlock: 8, ambient: 'leaves', pool: ['snapjaw', 'bulbspitter', 'treant'], boss: 'thornbeast', merchant: 'trader1', layers: auto(4, 3),
      blurb: 'Treehouses on stilts above the fog, joined by rope bridges.', landmarks: ['First Ladder', 'Rope Bridge', 'Car Hut', 'Lookout Post'] },
    { id: 'metro', name: 'Dead Line Metro', scene: 's4', ground: 250, length: 6500, unlock: 9, ambient: 'drips', pool: ['sentry', 'mummy', 'deceased'], boss: 'centipede', merchant: 'trader1', layers: S4,
      blurb: 'An abandoned platform where the last train never left.', landmarks: ['Platform Zero', 'The Last Carriage', 'Cable Hall', 'Signal Room'] },
    { id: 'moor', name: 'Ember Moor', scene: 'n1', ground: 296, length: 7000, unlock: 11, ambient: 'fireflies', pool: ['nightshade', 'vampbat', 'deceased', 'grinbloom'], boss: 'torchbearer', merchant: 'trader2', layers: auto(4),
      blurb: 'One black tree against a burning sunset. The grass hums at night.', landmarks: ['Lone Tree', 'Sunset Rise', 'Whisper Grass', 'Ember Ridge'] },
    { id: 'highway', name: 'Broken Highway', scene: 'w3', ground: 296, length: 7500, unlock: 12, ambient: 'dust', pool: ['scorpio', 'alien', 'sentry'], boss: 'ogre', merchant: 'trader3', layers: auto(4, 3),
      blurb: 'A graffiti school bus parked forever under a dead radio dish.', landmarks: ['Painted Bus', 'Windvane Hill', 'Dish Station', 'Mile 404'] },
    { id: 'gulch', name: 'Dust Gulch', scene: 'a1', ground: 312, length: 8000, unlock: 14, ambient: 'dust', pool: ['snake', 'scorpio', 'alien'], boss: 'brute', merchant: 'trader2', layers: auto(5),
      blurb: 'A ghost town of saloons and cactus. The bank was robbed twice.', landmarks: ['Sheriff’s Office', 'The Saloon', 'Old Bank', 'Boot Hill'] },
    { id: 'ashfall', name: 'Ashfall Hollow', scene: 's1n', ground: 236, length: 8500, unlock: 15, ambient: 'ash', pool: ['vampbat', 'deceased', 'procrastinator'], boss: 'overthinker', merchant: 'trader2', layers: S1,
      blurb: 'Rust Hollow after nightfall. Ash drifts like violet snow.', landmarks: ['Ash Shack', 'Violet Drift', 'Night Ridge', 'The Quiet Fence'] },
    { id: 'shrine', name: 'Shrine of Pines', scene: 'a4', ground: 306, length: 9000, unlock: 16, ambient: 'leaves', pool: ['treant', 'grinbloom', 'snapjaw'], boss: 'torchbearer', merchant: 'trader1', layers: auto(6),
      blurb: 'Thatched halls and a wooden gate below a snowy peak.', landmarks: ['Torii Gate', 'Stone Lanterns', 'Thatched Hall', 'Mountain View'] },
    { id: 'coast', name: 'Palm Coast', scene: 'n3', ground: 316, length: 9500, unlock: 18, ambient: 'frost', pool: ['slime', 'cthulhu', 'snake'], boss: 'turtle', merchant: 'trader3', layers: auto(4, 3),
      blurb: 'Turquoise surf and a single bent palm. Nothing chases you here. Mostly.', landmarks: ['Lone Palm', 'Tide Pools', 'Shell Beach', 'Sunset Point'] },
    { id: 'playground', name: 'Rusted Playground', scene: 'a2', ground: 306, length: 10000, unlock: 20, ambient: 'dust', pool: ['twoface', 'procrastinator', 'lazybat'], boss: 'ogre', merchant: 'trader1', layers: auto(6),
      blurb: 'Swings, tire piles and a tower block covered in tags.', landmarks: ['Swing Set', 'Tire Hill', 'Tag Wall', 'Block 7'] },
    { id: 'siege', name: 'Frozen Siege', scene: 'w4', ground: 300, length: 11000, unlock: 21, ambient: 'frost', pool: ['orcreaver', 'medusa', 'mummy', 'orc'], boss: 'icebully', merchant: 'trader2', layers: auto(4, 3),
      blurb: 'A tank frozen mid-turn outside an iced-over checkpoint.', landmarks: ['Icicle Gate', 'Frozen Tank', 'Bus Barricade', 'White Square'] },
    { id: 'village', name: 'Hollow Village', scene: 'a3', ground: 308, length: 12000, unlock: 23, ambient: 'ash', pool: ['deceased', 'cthulhu', 'mummy'], boss: 'thornbeast', merchant: 'trader3', layers: auto(5),
      blurb: 'Purple dusk over timber houses and leafless trees.', landmarks: ['Crooked Inn', 'Dead Orchard', 'Well Square', 'Chapel Lane'] },
    { id: 'peaks', name: 'Ashen Peaks', scene: 'n4', ground: 300, length: 13000, unlock: 25, ambient: 'ash', pool: ['orccutthroat', 'orc', 'vulture', 'scorpio'], boss: 'overthinker', merchant: 'trader1', layers: auto(4),
      blurb: 'Black stone ridges under a pale sky. The air is thin up here.', landmarks: ['Scree Path', 'Black Ridge', 'Wind Gap', 'Summit Stone'] },
    { id: 'phantom', name: 'Phantom Line', scene: 's4n', ground: 250, length: 14000, unlock: 26, ambient: 'frost', pool: ['selfdoubt', 'deceased', 'vampbat'], boss: 'bloater', merchant: 'trader3', layers: S4,
      blurb: 'The metro, frozen and glowing. Something still rides the rails.', landmarks: ['Frozen Platform', 'Ghost Carriage', 'Ice Cables', 'End of the Line'] },
    { id: 'glacier', name: 'Glacier Bay', scene: 'n2', ground: 318, length: 16000, unlock: 28, ambient: 'frost', pool: ['medusa', 'slime', 'orc'], boss: 'icebully', merchant: 'trader2', layers: auto(4, 3),
      blurb: 'An ice mountain over still blue water. The edge of the map.', landmarks: ['Ice Shelf', 'Mirror Water', 'Floe Field', 'World’s Edge'] },
    // ---- New_Worlds pack
    { id: 'alley', name: 'Graffiti Alley', scene: 'c1', ground: 214, length: 4500, unlock: 4, ambient: 'dust', pool: ['selfdoubt', 'twoface', 'hyena'], boss: 'brute', merchant: 'trader2', layers: auto(7),
      blurb: 'A back alley of crates, tyres and fresh paint. Watch your step.', landmarks: ['Hydrant Corner', 'Crate Stack', 'Tag Wall', 'Tyre Pile'] },
    { id: 'pinehills', name: 'Pine Hills', scene: 'pine', ground: 268, length: 6000, unlock: 7, ambient: 'leaves', pool: ['orcscout', 'bulbspitter', 'treant', 'vulture'], boss: 'thornbeast', merchant: 'trader1', layers: auto(14, 1.5),
      blurb: 'Pink clouds over endless pines. The air smells like rain.', landmarks: ['Mossy Boulders', 'Fern Hollow', 'Ridge Trail', 'Pine Crown'] },
    { id: 'mainstreet', name: 'Main Street', scene: 'c2', ground: 220, length: 6500, unlock: 10, ambient: 'dust', pool: ['procrastinator', 'sentry', 'hyena'], boss: 'ogre', merchant: 'trader3', layers: auto(6),
      blurb: 'Shuttered shops and a cantina that never closes.', landmarks: ['Phone Booth', 'Cantina Sign', 'Corner Kiosk', 'Lamp Row'] },
    { id: 'valley', name: 'Abandoned Valley', scene: 'valley', ground: 282, length: 7500, unlock: 13, ambient: 'leaves', pool: ['pitchermaw', 'slime', 'bulbspitter', 'vulture'], boss: 'turtle', merchant: 'trader2', layers: auto(6, 1),
      blurb: 'A fallen tower in a green valley under a pale moon.', landmarks: ['Moonrise Field', 'Fallen Tower', 'Still Lake', 'Bushline'] },
    { id: 'moonwood', name: 'Moonlit Forest', scene: 'nfa', ground: 208, length: 9000, unlock: 17, ambient: 'fireflies', pool: ['nightshade', 'lazybat', 'cthulhu', 'vampbat'], boss: 'thornbeast', merchant: 'trader1', layers: auto(6),
      blurb: 'Blue trunks and stone paths. Something hums in the dark.', landmarks: ['Stone Path', 'Hollow Oak', 'Glow Moss', 'Deep Grove'] },
    { id: 'neon', name: 'Neon Boulevard', scene: 'miami', ground: 193, length: 9500, unlock: 19, ambient: 'fireflies', pool: ['selfdoubt', 'procrastinator', 'sentry'], boss: 'dragon', merchant: 'trader3', layers: [['l1', 0.02], ['l2', 0.05, 1], ['l3', 0.2], ['l4', 0.5], ['l5', 1]],
      blurb: 'Sunset palms, pink sidewalks and an empty highway.', landmarks: ['Diner Sign', 'Palm Median', 'Ocean Lookout', 'Sunset Strip'] },
    { id: 'cinema', name: 'Cinema District', scene: 'c3', ground: 224, length: 10500, unlock: 22, ambient: 'dust', pool: ['selfdoubt', 'procrastinator', 'twoface'], boss: 'dragon', merchant: 'trader2', layers: auto(6),
      blurb: 'Neon billboards and a cinema still showing the last film.', landmarks: ['Cake Café', 'Ballet Poster', 'Cinema Doors', 'Crosswalk'] },
    { id: 'ironworks', name: 'Iron Works', scene: 'ind', ground: 292, length: 11000, unlock: 24, ambient: 'ash', pool: ['sentry', 'alien', 'orc'], boss: 'bloater', merchant: 'trader1', layers: auto(4),
      blurb: 'Green smog over towers of steel and scaffolding.', landmarks: ['Smokestack', 'Scaffold Row', 'Furnace Yard', 'Signal Tower'] },
    { id: 'statues', name: 'Statue Fields', scene: 'b1', ground: 232, length: 12000, unlock: 27, ambient: 'leaves', pool: ['medusa', 'grinbloom', 'snake'], boss: 'turtle', merchant: 'trader3', layers: auto(7),
      blurb: 'A field of fallen stones guarded by a quiet statue.', landmarks: ['Broken Pillars', 'The Statue', 'Mossy Steps', 'Standing Stones'] },
    { id: 'greypines', name: 'Grey Pines', scene: 'pfor', ground: 234, length: 12500, unlock: 30, ambient: 'ash', pool: ['orcreaver', 'orc', 'treant', 'vulture'], boss: 'thornbeast', merchant: 'trader2', layers: auto(11, 1.5),
      blurb: 'Cloudy mountains and a forest of grey needles.', landmarks: ['Cloud Gap', 'Moon Ridge', 'Fog Line', 'Needle Woods'] },
    { id: 'bulkhead', name: 'Bulkhead Depths', scene: 'bulk', ground: 184, length: 13000, unlock: 32, ambient: 'drips', pool: ['cthulhu', 'sentry', 'mummy'], boss: 'centipede', merchant: 'trader1', layers: auto(4),
      blurb: 'Rusted pipes and catwalks far below the surface.', landmarks: ['Pipe Junction', 'Catwalk Seven', 'Pump Room', 'Lower Deck'] },
    { id: 'oldtown', name: 'Old Town', scene: 'c4', ground: 232, length: 13500, unlock: 34, ambient: 'leaves', pool: ['twoface', 'vampbat', 'hyena'], boss: 'torchbearer', merchant: 'trader3', layers: auto(7),
      blurb: 'Gabled houses, a café and a fountain at sunset.', landmarks: ['Café Corner', 'Fountain Square', 'Blue Box', 'Gable Row'] },
    { id: 'specimen', name: 'Specimen Lab', scene: 'lab', ground: 218, length: 14000, unlock: 36, ambient: 'drips', pool: ['pitchermaw', 'slime', 'alien', 'bulbspitter'], boss: 'bloater', merchant: 'trader2', layers: auto(3),
      blurb: 'Glowing tanks with something still floating inside.', landmarks: ['Tank Hall', 'Pump Core', 'Cold Storage', 'Exit Hatch'] },
    { id: 'jungle', name: 'Jungle Shrine', scene: 'b3', ground: 206, length: 14500, unlock: 38, ambient: 'fireflies', pool: ['fanglily', 'nightshade', 'treant', 'snapjaw'], boss: 'thornbeast', merchant: 'trader1', layers: auto(8),
      blurb: 'An old tree with a face watches the path through the vines.', landmarks: ['Vine Curtain', 'Firefly Glade', 'The Old Face', 'Root Road'] },
    { id: 'tealwood', name: 'Teal Wood', scene: 'nfb', ground: 258, length: 15000, unlock: 40, ambient: 'leaves', pool: ['treant', 'lazybat', 'cthulhu'], boss: 'centipede', merchant: 'trader3', layers: auto(6),
      blurb: 'Mist and light rays between giant teal trees.', landmarks: ['Light Rays', 'Misty Hollow', 'Giant Roots', 'Fern Floor'] },
    { id: 'corridors', name: 'Cold Corridors', scene: 'cold', ground: 198, length: 15500, unlock: 42, ambient: 'frost', pool: ['selfdoubt', 'mummy', 'medusa'], boss: 'icebully', merchant: 'trader2', layers: auto(5),
      blurb: 'Blue arches that go on forever. Torches burn without heat.', landmarks: ['First Arch', 'Torch Pillar', 'Violet Floor', 'Endless Hall'] },
    { id: 'dragonhall', name: 'Dragon Hall', scene: 'b2', ground: 238, length: 16500, unlock: 44, ambient: 'ash', pool: ['orcreaver', 'orc', 'deceased', 'vampbat'], boss: 'dragon', merchant: 'trader1', layers: auto(7),
      blurb: 'A marble hall where a stone dragon guards the windows.', landmarks: ['Candle Row', 'Stained Glass', 'Red Carpet', 'Dragon Perch'] },
    { id: 'cavern', name: 'Crystal Cavern', scene: 'cave', ground: 256, length: 17000, unlock: 46, ambient: 'drips', pool: ['medusa', 'cthulhu', 'scorpio'], boss: 'centipede', merchant: 'trader3', layers: auto(9, 0),
      blurb: 'Light falls through the roof onto a forest of turquoise stone.', landmarks: ['Sunshaft', 'Stalactite Hall', 'Blue Pool', 'Deep Chamber'] },
    { id: 'crypt', name: 'Crypt Grounds', scene: 'b4', ground: 232, length: 17500, unlock: 47, ambient: 'ash', pool: ['deceased', 'mummy', 'vampbat'], boss: 'bloater', merchant: 'trader3', layers: auto(8),
      blurb: 'Bones, graves and a green-lit crypt door.', landmarks: ['Bone Field', 'Hanging Cages', 'Crypt Door', 'Dead Tree'] },
    { id: 'gothic', name: 'Dark Gothic Castle', scene: 'gothic', ground: 206, length: 18500, unlock: 48, ambient: 'fireflies', pool: ['vampbat', 'nightshade', 'deceased', 'mummy'], boss: 'dragon', merchant: 'trader2',
      layers: [['l1', 0.04, 3], ['l2', 0.12], ['l3', 0.38], ['l4', 0.38, 0, 'lights'], ['l5', 0.62, 4], ['l6', 1], ['l7', 1, 0, 'lights']],   // 'lights' layers flicker (see WB.drawLayers)
      thumb: 'thumb',   // map card picture: layers/thumb.png instead of squashing the wide parallax strips
      blurb: 'A crooked village sleeps below a castle that never goes dark. Candles burn in every window.', landmarks: ['Lamplit Lane', 'Ruined Arch', 'The Black Chapel', 'Castle Gate'] },
    { id: 'fort', name: 'Fort of Illusion', scene: 'fort', ground: 262, length: 20000, unlock: 50, ambient: 'frost', pool: ['orcreaver', 'selfdoubt', 'medusa', 'orc'], boss: 'overthinker', merchant: 'trader2', layers: [['l1', 0.02, 3], ['l2', 0.15], ['l3', 1]],
      blurb: 'The last fortress, above a sea of violet waves. Only the strongest walkers get here.', landmarks: ['Outer Wall', 'Banner Hall', 'Tower Steps', 'Illusion Gate'] },
    // More_Worlds (lower levels): Vista Ten's ten scenes and the Purple Lex forest
    { id: 'downs', name: 'Green Downs', scene: 'v_downs', ground: 206, length: 3200, unlock: 2, ambient: 'leaves', pool: ['orcscout', 'lazybat', 'hyena', 'fanglily'], boss: 'turtle', merchant: 'trader2', layers: [['l1', 0, 1], ['l2', 0.2], ['l3', 0.4], ['l4', 1]],
      blurb: 'Rolling green hills under a wide blue sky. Perfect walking weather.', landmarks: ['Hilltop Cairn', 'Sheep Track', 'Long Meadow', 'Windy Rise'] },
    // Duskfall Range replaced Canopy Vale in 3.3 (same id, so progress carries over)
    { id: 'canopy', name: 'Duskfall Range', scene: 'dusk', ground: 232, length: 3400, unlock: 2, ambient: 'fireflies', pool: ['snapjaw', 'fanglily', 'treant', 'vulture'], boss: 'thornbeast', merchant: 'trader3',
      layers: [['l1', 0, 0.6], ['l2', 0.04, 1.5], ['l3', 0.1, 3], ['l4', 0.18], ['l5', 0.4], ['l6', 1]], thumb: 'thumb',
      blurb: 'Red peaks glow under a rising moon. The trail winds through the pines.', landmarks: ['Moonrise Point', 'Red Spire', 'Pine Switchback', 'Ember Ridge'] },
    // Sunken Ruins replaced Leeward Shore in 3.3 (same id, so progress carries over)
    { id: 'leeward', name: 'Sunken Ruins', scene: 'reef', ground: 216, length: 3600, unlock: 3, ambient: 'bubbles', pool: ['slime', 'cthulhu', 'snake'], boss: 'turtle', merchant: 'trader1',
      layers: [['l1', 0.03, 1], ['l2', 0.2], ['l3', 0.5], ['l4', 1]], thumb: 'thumb',
      blurb: 'Old arches sleep under the sea. Light ripples down through the water.', landmarks: ['Coral Gate', 'Broken Arches', 'Kelp Garden', 'Totem Deep'] },
    { id: 'hollow', name: 'Misty Hollow', scene: 'v_hollow', ground: 206, length: 3800, unlock: 3, ambient: 'fireflies', pool: ['nightshade', 'deceased', 'lazybat', 'vampbat'], boss: 'thornbeast', merchant: 'trader2', layers: [['l1', 0, 1], ['l2', 0.2], ['l3', 0.4], ['l4', 1]],
      blurb: 'Quiet woods in a soft grey fog. Something rustles nearby.', landmarks: ['Fog Bank', 'Old Stump', 'Whisper Path', 'Lantern Glade'] },
    { id: 'violet', name: 'Violet Wood', scene: 'violet', ground: 216, length: 4200, unlock: 4, ambient: 'leaves', pool: ['pitchermaw', 'vampbat', 'treant', 'twoface'], boss: 'bloater', merchant: 'trader3', layers: [['l1', 0.02, 1], ['l2', 0.05, 3], ['l3', 0.25], ['l4', 1], ['l5', 1], ['l6', 1]],
      blurb: 'Purple trees on a snowy shelf, with a signpost pointing somewhere.', landmarks: ['Signpost', 'Great Tree', 'Frost Ledge', 'Bramble Wall'] },
    { id: 'mesa', name: 'Sunset Mesa', scene: 'v_mesa', ground: 206, length: 4500, unlock: 5, ambient: 'dust', pool: ['scorpio', 'alien', 'snake'], boss: 'brute', merchant: 'trader1', layers: [['l1', 0, 1], ['l2', 0.2], ['l3', 0.4], ['l4', 1]],
      blurb: 'Red rock towers and sand dunes glowing at dusk.', landmarks: ['Red Pillars', 'Dune Sea', 'Dry Wash', 'Sun Rock'] },
    { id: 'cairn', name: 'Cairn Peaks', scene: 'v_cairn', ground: 206, length: 4800, unlock: 5, ambient: 'frost', pool: ['orccutthroat', 'orc', 'medusa', 'vulture'], boss: 'icebully', merchant: 'trader2', layers: [['l1', 0, 1], ['l2', 0.2], ['l3', 0.4], ['l4', 1]],
      blurb: 'Jagged snowy mountains above the clouds. Mind your step.', landmarks: ['Snowfield', 'Stone Cairn', 'Cloud Shelf', 'Ice Ridge'] },
    { id: 'tundra', name: 'Teal Tundra', scene: 'v_tundra', ground: 206, length: 5000, unlock: 6, ambient: 'frost', pool: ['medusa', 'slime', 'lazybat'], boss: 'icebully', merchant: 'trader3', layers: [['l1', 0, 1], ['l2', 0.2], ['l3', 0.4], ['l4', 1]],
      blurb: 'Wide frozen plains under a teal sky.', landmarks: ['Frozen Lake', 'Snow Drift', 'Lonely Hill', 'Polar Light'] },
    { id: 'kiln', name: 'Kiln Canyon', scene: 'v_kiln', ground: 206, length: 5400, unlock: 7, ambient: 'ash', pool: ['orccutthroat', 'alien', 'scorpio', 'vampbat'], boss: 'torchbearer', merchant: 'trader1', layers: [['l1', 0, 1], ['l2', 0.2], ['l3', 0.4], ['l4', 1]],
      blurb: 'Hot red cliffs under a smoky sky.', landmarks: ['Ash Bluff', 'Glow Pit', 'Red Gorge', 'Cinder Steps'] },
    { id: 'flue', name: 'Flue Works', scene: 'v_flue', ground: 206, length: 5800, unlock: 8, ambient: 'ash', pool: ['sentry', 'procrastinator', 'mummy'], boss: 'ogre', merchant: 'trader2', layers: [['l1', 0, 1], ['l2', 0.2], ['l3', 0.4], ['l4', 1]],
      blurb: 'Tall chimneys puff smoke over a sleepy factory town.', landmarks: ['Smokestacks', 'Rail Yard', 'Brick Row', 'Pipe Bridge'] },
    { id: 'sodium', name: 'Sodium City', scene: 'v_sodium', ground: 206, length: 6200, unlock: 9, ambient: 'fireflies', pool: ['selfdoubt', 'sentry', 'twoface'], boss: 'dragon', merchant: 'trader3', layers: [['l1', 0, 1], ['l2', 0.2], ['l3', 0.4], ['l4', 1]],
      blurb: 'A city skyline under orange streetlights at midnight.', landmarks: ['Night Market', 'Tower Block', 'Neon Alley', 'Rooftops'] },
    // Dusk Metropolis (3.3): towers in a smoggy amber sunset, right after Neon Boulevard
    { id: 'skyline', name: 'Dusk Metropolis', scene: 'skyline', ground: 306, length: 10000, unlock: 20, ambient: 'dust', pool: ['sentry', 'twoface', 'alien', 'procrastinator'], boss: 'brute', merchant: 'trader2',
      layers: [['l1', 0.01], ['l2', 0.02], ['l3', 0.08], ['l4', 0.12, 2], ['l5', 0.2], ['l6', 0.4], ['l7', 0.6, 4], ['l8', 1]], thumb: 'thumb',
      blurb: 'Towers fade into amber smog as the sun goes down. Streetlamps flicker on.', landmarks: ['Sun Plaza', 'Spire Tower', 'Smog Line', 'Lamp Row'] },
    // Neon City: a later world (about level 35). It sits in the Worldkey chain like every other world: unlock is only its place in the order (16 = right after Shrine of Pines)
    { id: 'neoncity', name: 'Neon City', scene: 'neoncity', ground: 206, length: 8000, unlock: 16, ambient: 'fireflies', pool: ['twoface', 'sentry', 'procrastinator', 'vampbat'], boss: 'brute', merchant: 'trader1',
      layers: [['l1', 0.04, 3], ['l2', 0.10], ['l3', 0.18], ['l4', 0.32], ['l5', 0.55], ['l6', 1]],
      thumb: 'thumb',
      blurb: 'Glass towers glow under a purple dusk. Neon hums on every rooftop and the street never sleeps.', landmarks: ['Skyline Plaza', 'Neon Rooftops', 'Glass Tower', 'Sunset Crossing'] },
  ];
  // worlds open by LEVEL. Sorted so the map reads in the order you unlock them; creature strength
  // (tier) follows the unlock level.
  D.WORLD_LENGTH_MULT = 2.5;   // steps to explore a world (and so to open the next one)
  D.WORLDS.forEach((w) => { w.length = Math.round(w.length * D.WORLD_LENGTH_MULT / 100) * 100; });
  D.WORLDS.sort((a, b) => a.unlock - b.unlock);
  // Pacing: the listed levels set the ORDER; the real unlock levels are spread from 1 to D.LAST_WORLD_LEVEL, and
  // each world also needs the one before it explored to D.WORLD_GATE_PCT%, so worlds open one at a time.
  D.LAST_WORLD_LEVEL = 70; D.WORLD_GATE_PCT = 100;   // every world must be fully explored before the next one can be discovered (3.4.0)
  D.FIRST_WORLD_PCT = 100;   // the first world (Rust Hollow) must be fully explored: finishing it wakes the Worldkey and discovers the second world
  D.WORLDS.filter((w) => w.open).forEach((w) => { w.tier = 1; w.unlock = { level: 1, after: null }; });   // always-open worlds are outside the chain
  D.WORLDS.filter((w) => !w.open).forEach((w, i, all) => {
    const lvl = i === 0 ? 1 : Math.max(2, Math.round(1 + (D.LAST_WORLD_LEVEL - 1) * Math.pow(i / (all.length - 1), 1.1)));
    w.tier = Math.round((lvl - 1) * 0.65); w.unlock = { level: lvl, after: i ? all[i - 1].id : null, pct: i === 1 ? D.FIRST_WORLD_PCT : D.WORLD_GATE_PCT };   // pct: how much of the previous world must be explored
  });
  D.worldById = Object.fromEntries(D.WORLDS.map((w) => [w.id, w]));

  // ---------- Finds (6 per world) ----------
  // Artifacts: [art file in assets/art, name]. Six per original world, three per New_Worlds world.
  D.FINDS = {
    rust: [['m15', 'Copper Ore'], ['m4', 'Coal Lump'], ['r24', 'Crossed Bones'], ['m19', 'Slate Shard'], ['r26', 'Mud Shell'], ['c41', 'Lidded Urn']],
    verdant: [['r13', 'Serpent Eye'], ['m22', 'Malachite'], ['r38', 'Lizard Scales'], ['m31', 'Moss Agate'], ['r15', 'Toad Skin'], ['c42', 'Leaf Cross']],
    outpost: [['m48', 'Ancient Coins'], ['r11', 'Beast Horn'], ['m11', 'Tiger Stone'], ['r42', 'Bristle Hide'], ['m47', 'River Pebbles'], ['r23', 'Beast Skull']],
    carnival: [['m16', 'Rose Quartz'], ['r17', 'Violet Fronds'], ['m45', 'Rhodonite'], ['r41', 'Phoenix Feather'], ['c48', 'Lantern Charm'], ['m30', 'Star Crystal']],
    stilts: [['r16', 'Sky Feather'], ['m2', 'Jade Needle'], ['r32', 'Ghost Fern'], ['m41', 'Jade Cluster'], ['r18', 'Quill Tuft'], ['c46', 'Feather Totem']],
    metro: [['m24', 'Obsidian Spike'], ['m44', 'Labradorite'], ['r2', 'Shadow Hide'], ['m40', 'Blue Druse'], ['r20', 'Spine Segment'], ['c43', 'Winged Sigil']],
    moor: [['r40', 'Red Feather'], ['m25', 'Red Jasper'], ['r28', 'Fire Star'], ['m34', 'Sunstone'], ['r1', 'Ember Pelt'], ['m12', 'Fire Opal']],
    highway: [['m10', 'Gold Nuggets'], ['r47', 'Golden Tusk'], ['m32', 'Pyrite Sliver'], ['r3', 'Golden Fleece'], ['m27', 'Gold Ingot'], ['c44', 'Gilded Key']],
    gulch: [['r9', 'Sabre Fang'], ['m6', 'Gold Flakes'], ['r22', 'Rib Bones'], ['m7', 'Amber Geode'], ['r43', 'Ram Horn'], ['r35', 'Amber Shard']],
    ashfall: [['m17', 'Magma Rock'], ['r25', 'Night Leaf'], ['m9', 'Cinnabar'], ['r30', 'Ember Spines'], ['m35', 'Bloodstone'], ['c47', 'Ruby Pendant']],
    shrine: [['m14', 'Emerald Spire'], ['r31', 'Silver Hoop'], ['m29', 'Lime Geode'], ['r10', 'Claw Necklace'], ['m36', 'Peridot Cluster'], ['c37', 'Eye Amulet']],
    coast: [['r4', 'Dried Starfish'], ['r6', 'Pearl Shell'], ['r5', 'Tidefin Skin'], ['m18', 'Coral Branch'], ['r19', 'Coiled Shell'], ['m46', 'Turquoise']],
    playground: [['r39', 'Honeycomb'], ['m39', 'Purple Druse'], ['r48', 'Snail Shell'], ['m5', 'Amethyst Pebbles'], ['r37', 'Wyrm Egg'], ['c40', 'Trinity Charm']],
    siege: [['m20', 'Sapphire Ore'], ['r12', 'Molar Cluster'], ['m38', 'Verdite'], ['r27', 'Lion Mane'], ['r45', 'White Antler'], ['r29', 'Mossy Carapace']],
    village: [['m13', 'Amethyst Cluster'], ['r34', 'Hunter’s Charm'], ['m21', 'Ruby Vein'], ['r44', 'Spiral Horn'], ['c39', 'Beetle Charm'], ['m3', 'Ruby Ore']],
    peaks: [['r8', 'Pale Fangs'], ['m26', 'Citrine'], ['r33', 'Golden Horn'], ['m23', 'Peridot Vein'], ['r36', 'Sun Spikes'], ['m28', 'Garnet']],
    phantom: [['r21', 'Moon Claw'], ['m43', 'Moonstone'], ['r14', 'Dragon Scales'], ['m42', 'Cobalt Bloom'], ['m33', 'Lapis Lazuli'], ['c38', 'Jeweled Scepter']],
    glacier: [['m8', 'Teal Crystal'], ['r46', 'Bone Coral'], ['m37', 'Ice Spikes'], ['r7', 'Frost Claws'], ['c45', 'Frost Scepter'], ['m1', 'Quartz Shard']],
    // New_Worlds: three each
    alley: [['s9', 'Plank Shield'], ['p31', 'Clay Jug'], ['p18', 'Rust Tonic']],
    pinehills: [['p46', 'Leaf Jar'], ['p29', 'Moss Drop'], ['k1', 'Smooth Pebble']],
    mainstreet: [['p33', 'Cherry Brew'], ['s1', 'Rusted Buckler'], ['p2', 'Honey Vial']],
    valley: [['p22', 'Lime Draught'], ['p32', 'Lagoon Bottle'], ['s8', 'Olive Cross Shield']],
    moonwood: [['p41', 'Bluebell Vial'], ['p11', 'Violet Drop'], ['p9', 'Ocean Orb']],
    neon: [['p44', 'Bubblegum Brew'], ['p43', 'Rose Water'], ['p39', 'Lilac Drop']],
    cinema: [['p10', 'Heart Phial'], ['p14', 'Crimson Phial'], ['s33', 'Lilac Wings']],
    ironworks: [['p47', 'Bronze Flask'], ['s2', 'Copper Boss Shield'], ['p27', 'Night Oil']],
    statues: [['p3', 'Mint Flask'], ['p37', 'Jade Spike Vial'], ['s27', 'Glowing Crest']],
    greypines: [['p26', 'Deep Sea Bottle'], ['p45', 'Forest Jug'], ['p28', 'Storm Vial']],
    bulkhead: [['p19', 'Swamp Jar'], ['p7', 'Venom Flask'], ['p34', 'Toad Brew']],
    oldtown: [['p30', 'Amber Draught'], ['p16', 'Sun Shard Vial'], ['p17', 'Hourglass Brew']],
    specimen: [['p36', 'Lamp Oil'], ['p24', 'Star Vial'], ['p5', 'Ice Tear']],
    jungle: [['s22', 'Thorn Crest'], ['p12', 'Grape Elixir'], ['p15', 'Amethyst Drop']],
    tealwood: [['p40', 'Plum Drop'], ['p42', 'Mystic Vial'], ['p8', 'Frost Flask']],
    corridors: [['p4', 'Dark Wine'], ['k5', 'Snow Stone'], ['s32', 'Night Banner']],
    dragonhall: [['p23', 'Ember Flask'], ['p20', 'Lava Swirl'], ['s31', 'Pillar Banner']],
    crypt: [['s24', 'Weeping Mask'], ['p1', 'Blood Vial'], ['p35', 'Magma Jar']],
    gothic: [['g1', 'Crimson Chalice'], ['g2', 'Bat Medallion'], ['g3', 'Tower Candelabra']],
    cavern: [['k3', 'Frost Geode'], ['k7', 'Cave Pearl'], ['k2', 'Rust Nugget']],
    fort: [['p48', 'Golden Flask'], ['p38', 'Flame Spike Vial'], ['k8', 'Lava Pebble']],
    // More_Worlds: three each
    downs: [['i03', 'Old Signpost'], ['i19', 'Shepherd’s Spoon'], ['x32', 'Golden Horn']],
    canopy: [['i33', 'Silk Cocoon'], ['i32', 'Bird’s Nest'], ['x3', 'Leafwood Shield']],
    leeward: [['i28', 'Fish Bones'], ['i36', 'Sea Pebbles'], ['i02', 'Driftwood Barrel']],
    hollow: [['i04', 'Glow Lantern'], ['i15', 'Owl Talons'], ['x9', 'Mist Ward']],
    violet: [['i11', 'Frost Sapphire'], ['i34', 'Silver Necklace'], ['x12', 'Violet Crest']],
    mesa: [['i40', 'Sun-Bleached Bone'], ['i18', 'Coyote Pelt'], ['i01', 'Lost Gold Coins']],
    cairn: [['i37', 'Meteor Ore'], ['i29', 'Climbing Tags'], ['x18', 'Peak Guard']],
    tundra: [['i06', 'Red Ice Crystals'], ['x21', 'Frost Rim'], ['x22', 'Polar Ward']],
    kiln: [['i07', 'Ember Ruby'], ['i10', 'Kiln Tongs'], ['x24', 'Ember Plate']],
    flue: [['i20', 'Smith’s Hammer'], ['i14', 'Coal Chest'], ['x27', 'Smokestack Shield']],
    sodium: [['i08', 'Hidden Door'], ['i39', 'Gold Bracelet'], ['i09', 'Golden Key']],
    // Neon City: three icons drawn for it (tools/add_neon_city_world.py has the world art)
    neoncity: [['y1', 'Neon Tube Sign'], ['y2', 'Data Chip'], ['y3', 'Skyline Snow Globe']],
    skyline: [['z1', 'Sunset Lens'], ['z2', 'Tower Beacon'], ['z3', 'Smog Filter']],
  };
  D.FIND_TOTAL = Object.values(D.FINDS).reduce((n, a) => n + a.length, 0);

  // ---------- Creatures ----------
  // aggressive: attacks and starts a battle. hp/atk are base values, scaled by world tier.
  D.CREATURES = {
    snake: { name: 'Dune Viper', verb: 'rises from the dust', hp: 26, atk: 6 },
    vulture: { name: 'Carrion Vulture', verb: 'lands on the path', hp: 28, atk: 6 },
    hyena: { name: 'Scrap Hyena', verb: 'charges at you, laughing', hp: 32, atk: 7, aggressive: true },
    scorpio: { name: 'Glass Scorpion', verb: 'scuttles in, claws raised', hp: 30, atk: 8, aggressive: true },
    mummy: { name: 'Wrapped Wanderer', verb: 'lurches toward you', hp: 38, atk: 7, aggressive: true, scale: 1.15 },
    deceased: { name: 'Hollow Ghoul', verb: 'blocks the path, snarling', hp: 34, atk: 8, aggressive: true, scale: 1.15 },
    snapjaw: { name: 'Snapjaw', verb: 'bursts out of the ground', hp: 36, atk: 8, aggressive: true },
    bulbspitter: { name: 'Bulb Spitter', verb: 'swells up and aims at you', hp: 32, atk: 9, aggressive: true },
    grinbloom: { name: 'Grinbloom', verb: 'opens a mouth full of teeth', hp: 40, atk: 8, aggressive: true },
    // guardians (bosses)
    turtle: { name: 'Battle Turtle', verb: 'rolls its cannon toward you', hp: 70, atk: 10, aggressive: true, boss: true },
    thornbeast: { name: 'Thornbeast', verb: 'rears up, all teeth and vines', hp: 74, atk: 11, aggressive: true, boss: true },
    brute: { name: 'Wasteland Brute', verb: 'cracks his knuckles', hp: 80, atk: 10, aggressive: true, boss: true },
    bloater: { name: 'Big Bloater', verb: 'belches a cloud of slime', hp: 86, atk: 9, aggressive: true, boss: true },
    torchbearer: { name: 'Torchbearer', verb: 'raises a burning torch', hp: 72, atk: 12, aggressive: true, boss: true },
    centipede: { name: 'Swamp Centipede', verb: 'uncoils with a hiss', hp: 78, atk: 11, aggressive: true, boss: true },
    // enemies pack: everyday villains of a walker's life
    twoface: { name: 'Mushroom Guard', verb: 'puffs a cloud of spores at you', hp: 30, atk: 8, aggressive: true, scale: 1.6 },   // id stays 'twoface' so saved bestiaries keep working
    vampbat: { name: 'Energy Vampire Bat', verb: 'swoops down, hungry for your energy', hp: 28, atk: 8, aggressive: true, scale: 1.45 },
    procrastinator: { name: 'Flying Procrastinator', verb: 'buzzes around, telling you to start tomorrow', hp: 32, atk: 7, scale: 0.7 },
    alien: { name: 'Land Alien', verb: 'scuttles out of a crater', hp: 34, atk: 8, aggressive: true },
    lazybat: { name: 'Lazy Bat', verb: 'flaps by, yawning', hp: 24, atk: 6, scale: 1.5 },
    cthulhu: { name: 'Little Cthulhu', verb: 'wriggles its tentacles at you', hp: 34, atk: 9, aggressive: true, scale: 1.45 },
    medusa: { name: 'Medusa', verb: 'fixes you with a stony stare', hp: 30, atk: 9, aggressive: true, scale: 1.4 },
    orc: { name: 'Orc Raider', verb: 'swings its axe and roars', hp: 38, atk: 9, aggressive: true, scale: 1.7 },
    selfdoubt: { name: 'Self-Doubt Drone', verb: 'whispers that you can’t do it', hp: 30, atk: 8, aggressive: true, scale: 0.75 },
    sentry: { name: 'Sentry Drone', verb: 'locks on with a beep', hp: 32, atk: 8, aggressive: true, scale: 1.3 },
    slime: { name: 'Bog Slime', verb: 'oozes across the path', hp: 40, atk: 7, aggressive: true, scale: 0.6 },
    treant: { name: 'Treant', verb: 'tears its roots from the ground', hp: 44, atk: 9, aggressive: true, scale: 0.55 },
    // orc warband (top-down orc pack): a scout, a cutthroat and a heavy reaver
    // Redhood Rival: a walker who has been everywhere and never lets you forget it. Turns up in every world, always at your level.
    redhood: { name: 'Redhood Rival', verb: 'skids to a stop in front of you, barely out of breath', hp: 46, atk: 10, aggressive: true, scale: 1, rival: true },   // 3.5.6: drawn like the walkers (tools/make_redhood.py)
    orcscout: { name: 'Orc Scout', verb: 'jabs its spear and grunts', hp: 32, atk: 8, aggressive: true, scale: 1.45 },
    orccutthroat: { name: 'Orc Cutthroat', verb: 'twirls a curved knife and grins', hp: 36, atk: 9, aggressive: true, scale: 1.45 },
    orcreaver: { name: 'Orc Reaver', verb: 'draws two blades and charges', hp: 42, atk: 10, aggressive: true, scale: 1.45 },
    // predator plants: their venom keeps hurting you, a little each turn, for 6 turns
    fanglily: { name: 'Fang Lily', verb: 'snaps its petals open, dripping venom', hp: 34, atk: 7, aggressive: true, scale: 1.2 },
    pitchermaw: { name: 'Pitcher Maw', verb: 'gurgles and tips its jug of venom at you', hp: 36, atk: 7, aggressive: true, scale: 1.2 },
    nightshade: { name: 'Nightshade', verb: 'blooms, showing rows of purple teeth', hp: 38, atk: 8, aggressive: true, scale: 1.2 },
    // new guardians
    dragon: { name: 'Distraction Dragon', verb: 'swoops in, buzzing with a thousand notifications', hp: 84, atk: 11, aggressive: true, boss: true, scale: 0.36 },
    icebully: { name: 'Ice Bully', verb: 'cracks its icy knuckles', hp: 88, atk: 11, aggressive: true, boss: true, scale: 0.55 },
    overthinker: { name: 'Overthinker', verb: 'flares up, burning with what-ifs', hp: 78, atk: 12, aggressive: true, boss: true, scale: 0.5 },
    // the Druid: met on the road with a Knowledge Challenge; you only fight him if you answer wrong
    druid: { name: 'The Druid', verb: 'steps out of the trees with a riddle', hp: 48, atk: 10, scale: 0.75 },
    ogre: { name: 'Slothful Ogre', verb: 'heaves itself off the couch, club in hand', hp: 92, atk: 10, aggressive: true, boss: true, scale: 0.85 },
    // roaming bosses (rare, from level 20): see D.BOSSES. hp/atk here are relative strength (100 = average)
    demonlord: { name: 'Magmor the Demon Lord', verb: 'erupts from a crack in the road, cleaver blazing', hp: 105, atk: 105, nemesis: true, scale: 0.9 },
    hollowking: { name: 'The Hollow King', verb: 'rises from the dark on ragged wings', hp: 100, atk: 100, nemesis: true, scale: 0.72 },
    darkfairy: { name: 'Morwen the Dark Fairy', verb: 'flickers into view, wings humming', hp: 90, atk: 95, nemesis: true, scale: 2.2 },
    darkfairy2: { name: 'Morwen the Dark Fairy', verb: 'spreads her true wings', hp: 90, atk: 95, nemesis: true, scale: 2.2, form: 'darkfairy' },
    golem: { name: 'Ironhide the Golem', verb: 'stomps in, rivets groaning', hp: 120, atk: 95, nemesis: true, scale: 0.55 },
    bringer: { name: 'The Bringer of Doom', verb: 'drags a scythe-blade across the stones', hp: 100, atk: 110, nemesis: true, scale: 1.75 },
    sorceress: { name: 'Vesper the Crimson Sorceress', verb: 'drifts in, crimson sparks dancing on her staff', hp: 90, atk: 115, nemesis: true, scale: 1.75 },
  };

  /* Every creature fights with five moves: attack, magic, defend, flee (when badly hurt) and a signature
     special it charges up a turn ahead. magic: [name, element, projectile, impact, sound, effect];
     special: [name, effect]. Visuals: 'w:<weapon>' (a weapon's projectile or impact), 'p:<spell shape>',
     'b:<spell color>' (spell impact), 'fx:<effect>', or '' (no projectile: it lands on you directly).
     Effects on you: poison / burn (damage each turn) · venom (the plants' slow poison: a little damage every turn for 6 turns) · weaken (your hits do 30% less) · slow (your ranged
     weapon takes 2 more turns to recharge) · drain (it heals from the damage) · stun (you lose a turn;
     Defend stops it) · multi (three quick hits) · quake (hard to block). mw = how often it casts magic. */
  D.CREATURE_MOVES = {
    snake: { magic: ['Venom Spit', 'nature', 'w:leaf', 'w:leaf', 'poison_leaf', 'poison'], special: ['Coil Crush', 'stun'] },
    vulture: { magic: ['Carrion Gust', 'void', 'p:wave_violet', 'b:violet', '', 'weaken'], special: ['Dive Bomb', 'multi'] },
    hyena: { magic: ['Cackle Bolt', 'shock', 'w:spark', 'w:spark', 'spark', 'weaken'], special: ['Pack Frenzy', 'multi'], mw: 0.2 },
    scorpio: { magic: ['Glass Shard', 'frost', 'w:freeze', 'w:freeze', '', 'slow'], special: ['Venom Sting', 'poison'] },
    mummy: { magic: ['Curse of Sand', 'earth', 'w:asteroid', 'w:asteroid', '', 'weaken'], special: ['Tomb Wrap', 'stun'] },
    deceased: { magic: ['Grave Flame', 'void', 'w:ghost', 'w:ghost', 'procrastination_ghost_attack', 'drain'], special: ['Soul Rend', 'drain'] },
    snapjaw: { magic: ['Seed Shot', 'nature', 'w:prickler', 'w:prickler', 'prickler', 'poison'], special: ['Chomp Chomp', 'multi'], mw: 0.25 },
    bulbspitter: { magic: ['Acid Bulb', 'nature', 'w:leaf', 'w:leaf', 'poison_leaf', 'poison'], special: ['Spore Burst', 'poison'], mw: 0.5 },
    grinbloom: { magic: ['Thorn Volley', 'nature', 'w:prickler', 'w:prickler', 'prickler', 'poison'], special: ['Toothy Grin', 'weaken'] },
    turtle: { magic: ['Cannon Shell', 'earth', 'w:asteroid', 'w:asteroid', 'asteroid_attack', 'slow'], special: ['Shell Barrage', 'multi'], mw: 0.4 },
    thornbeast: { magic: ['Vine Lash', 'nature', 'w:leaf', 'w:leaf', 'poison_leaf', 'poison'], special: ['Thorn Storm', 'multi'] },
    brute: { magic: ['Rock Toss', 'earth', 'w:asteroid', 'w:asteroid', 'asteroid_attack', 'weaken'], special: ['Ground Pound', 'quake'], mw: 0.2 },
    bloater: { magic: ['Slime Glob', 'nature', 'p:orb_blue', 'w:blueflame', 'blue_flame', 'poison'], special: ['Belch Cloud', 'poison'] },
    torchbearer: { magic: ['Firebrand', 'fire', 'w:fireball', 'w:fireball', 'fireball', 'burn'], special: ['Inferno', 'burn'], mw: 0.4 },
    centipede: { magic: ['Swamp Spit', 'nature', 'w:leaf', 'w:leaf', 'poison_leaf', 'poison'], special: ['Constrict', 'stun'] },
    twoface: { magic: ['Spore Puff', 'nature', 'w:leaf', 'w:leaf', 'poison_leaf', 'poison'], special: ['Cap Slam', 'stun'] },
    vampbat: { magic: ['Energy Leech', 'shock', 'fx:en_bolt', 'w:blueflame', 'en_zap', 'drain'], special: ['Leech Swarm', 'drain'], mw: 0.45 },
    procrastinator: { magic: ['Put It Off', 'earth', 'fx:en_clod', 'w:asteroid', 'en_alien', 'slow'], special: ['Tomorrow Spell', 'stun'], mw: 0.45 },
    alien: { magic: ['Dirt Spit', 'earth', 'fx:en_clod', 'w:asteroid', 'en_alien', 'weaken'], special: ['Burrow Strike', 'quake'] },
    lazybat: { magic: ['Yawn Wave', 'void', 'p:wave_violet', 'b:violet', '', 'weaken'], special: ['Snooze Swoop', 'stun'] },
    cthulhu: { magic: ['Ink Splash', 'frost', 'p:orb_blue', 'w:blueflame', 'en_blip', 'weaken'], special: ['Tentacle Grab', 'multi'], mw: 0.45 },
    medusa: { magic: ['Stone Throw', 'earth', 'w:asteroid', 'fx:en_gaze', 'en_zap', 'slow'], special: ['Stone Gaze', 'stun'], mw: 0.5 },
    orc: { magic: ['Axe Throw', 'earth', 'w:star', 'w:star', '', 'weaken'], special: ['Berserk Chop', 'multi'], mw: 0.2 },
    selfdoubt: { magic: ['Second Guess', 'void', 'fx:en_orb', 'b:blue', 'en_blip', 'weaken'], special: ['Doubt Beam', 'slow'], mw: 0.55 },
    sentry: { magic: ['Laser Shot', 'shock', 'p:javelin_gold', 'fx:en_ring', 'en_blip', 'burn'], special: ['Lockdown', 'stun'], mw: 0.5 },
    slime: { magic: ['Slime Glob', 'nature', 'p:orb_blue', 'w:blueflame', 'blue_flame', 'poison'], special: ['Engulf', 'drain'] },
    redhood: { magic: ['Long-Road Arrow', 'earth', 'w:arrow', 'w:star', 'bow_release', 'weaken'], special: ['Ten-Thousand-Step Strike', 'multi'], mw: 0.3 },
    orcscout: { magic: ['Spear Toss', 'earth', 'p:javelin_gold', 'w:star', '', 'weaken'], special: ['Spear Rush', 'multi'], mw: 0.25 },
    orccutthroat: { magic: ['Knife Throw', 'earth', 'w:star', 'w:star', '', 'weaken'], special: ['Ambush', 'stun'], mw: 0.3 },
    orcreaver: { magic: ['War Cry', 'void', 'p:wave_violet', 'b:violet', '', 'weaken'], special: ['Twin Reap', 'multi'], mw: 0.25 },
    fanglily: { magic: ['Venom Spit', 'nature', 'w:leaf', 'w:leaf', 'poison_leaf', 'venom'], special: ['Toxic Bite', 'venom'], mw: 0.45 },
    pitchermaw: { magic: ['Acid Splash', 'nature', 'p:orb_blue', 'w:blueflame', 'blue_flame', 'venom'], special: ['Nectar Flood', 'venom'], mw: 0.45 },
    nightshade: { magic: ['Nightshade Pollen', 'nature', 'p:orb_violet', 'b:violet', 'poison_leaf', 'venom'], special: ['Deadly Bloom', 'venom'], mw: 0.45 },
    treant: { magic: ['Root Snare', 'nature', 'w:leaf', 'w:blueflame', 'en_zap', 'slow'], special: ['Forest Wrath', 'multi'] },
    dragon: { magic: ['Notification Blast', 'shock', '', 'fx:en_spark', 'spark', 'slow'], special: ['Doomscroll Storm', 'stun'], mw: 0.45 },
    icebully: { magic: ['Cold Shoulder', 'frost', 'p:javelin_blue', 'fx:fx_shatter', 'freeze', 'slow'], special: ['Freeze Out', 'stun'] },
    overthinker: { magic: ['What-If Flame', 'fire', 'p:orb_fire', 'fx:en_skull', 'fireball', 'burn'], special: ['Overthinking Spiral', 'stun'], mw: 0.5 },
    druid: { magic: ['Thorn Hex', 'nature', 'w:leaf', 'w:leaf', 'poison_leaf', 'poison'], special: ['Grove’s Judgment', 'stun'], mw: 0.4 },
    demonlord: { magic: ['Hellfire Rain', 'fire', 'p:orb_fire', 'w:fireball', 'fireball', 'burn'], special: ['Infernal Cleave', 'burn'], mw: 0.35 },
    hollowking: { magic: ['Soul Siphon', 'void', 'p:orb_violet', 'b:violet', 'spell_void', 'drain'], special: ['Night Terror', 'weaken'], mw: 0.45 },
    darkfairy: { magic: ['Thorn Hex', 'nature', '', 'fx:en_fairy', 'poison_leaf', 'poison'], special: ['Bramble Bind', 'stun'], mw: 0.5 },
    darkfairy2: { magic: ['Spirit Swarm', 'void', '', 'fx:en_spirits', 'spell_void', 'weaken'], special: ['Summon Spirits', 'multi'], mw: 0.55 },
    golem: { magic: ['Rivet Volley', 'shock', 'p:javelin_gold', 'fx:en_ring', 'en_zap', 'slow'], special: ['Overcharge', 'quake'], mw: 0.4 },
    bringer: { magic: ['Grasp of the Grave', 'void', '', 'fx:en_hand', 'special_drain', 'drain'], special: ['Doom Bell', 'stun'], mw: 0.45 },
    sorceress: { magic: ['Crimson Bolt', 'fire', 'fx:en_crimson', 'fx:en_crimson_boom', 'spell_fire', 'burn'], special: ['Crimson Moon Barrage', 'multi'], mw: 0.55 },
    ogre: { magic: ['Boulder Toss', 'earth', 'w:asteroid', 'w:asteroid', 'asteroid_attack', 'slow'], special: ['Couch Slam', 'quake'], mw: 0.25 },
  };
  /* Roaming bosses: rare encounters from level BOSS_LEVEL (at most one every BOSS_COOLDOWN_H hours). Stronger
     than anything else on the road and scaled to your level, each with its own magic, a special every 3rd turn,
     a unique ability, and plenty to say. Losing to one costs you BOSS_LEVEL_LOSS levels.
     Ability: enrage (hits 35% harder below half HP) · shadow (25% of non-piercing hits pass through) ·
     rebirth (at half HP turns into a second form, heals and changes moves) · armor (non-piercing hits do 30% less)
     · reaper (hits 40% harder while you're under 35% HP) · ward (raises a ward that reverses 45% often). */
  // Defend (3.5.3) works like most RPGs: defend, and until your next turn every hit is cut by your Block %.
  // Block % = your shield's or belt's `block` (no shield: D.GUARD_BARE), lower when it's worn (G.wearF, down to half),
  // never above D.BLOCK_MAX. Shields also shave their `armor` off every hit, defending or not. Defending never heals.
  // Rules: B.blockPct and enemyHit in 05b-battle.js.
  D.GUARD_BARE = 0;      // 3.7.2: no shield or belt, no block
  D.BLOCK_MAX = 0.9;     // the most any shield blocks
  // Shoo it off or sneak past (3.7.3): G.shooChance / G.resolve in 05-game.js
  D.SHOO_BASE = 0.55; D.SHOO_PER_LVL = 0.012; D.SHOO_PET = 0.1; D.SHOO_MAX = 0.85;   // your odds of scaring it off
  D.SHOO_BITE = 0.1;     // a failed shoo: it bites for 10% of your max HP
  D.SNEAK_FIND = 0.3;    // sneaking past: 30% chance of a few coins
  D.BLOCK_HARDEN = 0.95; // Tempered Ward; defending always lets some through (3.7.1)
  // The shield gauge (3.7.0): blocked damage comes out of it while you defend (B.guardMax / guardRound in 05b-battle.js)
  D.SG_SHIELD = 0.9; D.SG_BARE = 0.25;   // gauge size: max HP × block × condition × this (no shield: max HP × D.SG_BARE)
  D.SG_REGEN = 0.12;                     // refills this share each round you don't defend
  D.SG_BREAK = 2; D.SG_BACK = 0.5;       // an emptied gauge breaks your guard for 2 turns, then it's back at half
  // Redhood Rival keeps pace with you (3.7.0): her plain attack is about D.RIVAL_PACE of your Strike, her HP about
  // D.RIVAL_HP of yours, and D.RIVAL_MIRROR of her attacks copy your last attack for exactly what you dealt.
  D.RIVAL_PACE = 0.92; D.RIVAL_HP = 1.15; D.RIVAL_MIRROR = 0.35;   // 3.13.0: tougher again (was 0.85 and 1.05; 0.8 and 1.0 before 3.10.11)
  // ...and the gap grows as you level: + D.rivalEdge(lvl) to her HP share (and 60% of that to her attack share),
  // from 0 at level 4 to +0.10 by level 37, so a high-level walker meets a rival who is a little stronger than they are
  D.rivalEdge = (lvl) => 0.9 * D.levelRamp(lvl);   // 3.16.8: climbs steadily to +0.4 at level 80 (HP 115% → 155% of yours, hits 92% → 116% of your Strike)
  // Initiative: the chance a creature strikes first, before your opening move (never in your very first battle; the Druid always does)
  D.AMBUSH = { creature: 0.3, guardian: 0.4, boss: 0.5 };
  // Turn timer (seconds) to pick a move; when it runs out you hesitate and the creature acts. Tougher foes give you less time.
  D.TURN_TIME = { creature: 10, guardian: 8, boss: 7 };
  D.TURN_GRACE = 8;   // seconds you can think before the turn timer appears and starts counting down
  D.BOSS_LEVEL = 20; D.BOSS_COOLDOWN_H = 1.5; D.BOSS_LEVEL_LOSS = 2;
  D.BOSSES = {
    demonlord: { ability: 'enrage', abilityName: 'Hellborn Rage', abilityDesc: 'Below half HP he enrages: his attacks hit 35% harder.',
      lines: { intro: ['Another tiny walker for my collection. Kneel, or burn.', 'I can smell your fear from three worlds away.', 'You walked all this way just to lose? Adorable.'],
        taunt: ['Is that a sword or a toothpick?', 'Your shield is melting. Did you notice?', 'Hit harder. I’m getting bored.', 'The flames remember every walker who fell here.', 'Sweating already? It’s only going to get hotter.'],
        hurt: ['You made me ANGRY. That was your last mistake!'], special: ['Feel the heat of the underworld!', 'Burn, little walker!'],
        defeat: ['Impossible… the fire… goes… out…'], victory: ['Go on, crawl back down the road. Come back when you’re worth melting.'] } },
    hollowking: { ability: 'shadow', abilityName: 'Shadow Form', abilityDesc: 'A quarter of your hits pass straight through him. Piercing weapons always connect.',
      lines: { intro: ['Every road ends in my shadow.', 'Your footsteps echo in my empty halls. I’ve been listening.', 'Bow. Kings are not kept waiting.'],
        taunt: ['You strike at shadows.', 'I wear the dark like a crown.', 'Your light is so very small.', 'Run home to the daylight, walker.'],
        hurt: ['You… dare strike a king?'], special: ['Drown in the night!', 'Let the dark take your courage!'],
        defeat: ['The crown… falls… but shadows always return.'], victory: ['Kneel in the dark, and remember who rules it.'] } },
    darkfairy: { ability: 'rebirth', abilityName: 'True Wings', abilityDesc: 'At half HP she sheds her disguise: she heals, grows stronger and summons spirits.',
      lines: { intro: ['Oh, a visitor! I do love visitors. They make such lovely thorns.', 'Shh. You’re stepping on my garden.', 'What a sweet little walker. Let’s play!'],
        taunt: ['Dance faster, little walker!', 'My garden grows on the brave.', 'Hee hee! Missed me!', 'Are you tired yet? I’m not.'],
        hurt: ['Enough games. Behold my TRUE wings!'], special: ['Thorns, hold them tight!', 'Spirits, come and play!'],
        defeat: ['My wings… fading… like a dream…'], victory: ['Another flower for my garden. Sleep well.'] } },
    golem: { ability: 'armor', abilityName: 'Iron Plating', abilityDesc: 'Thick plates: your non-piercing hits do 30% less.',
      lines: { intro: ['INTRUDER. DETECTED. COMMENCING. CRUSH.', 'WALKER. SIZE: SMALL. THREAT: MINIMAL.', 'YOU ARE STANDING ON MY ROAD.'],
        taunt: ['YOUR ATTACKS: TICKLE.', 'ARMOR AT NINETY-NINE PERCENT.', 'RECALCULATING… STILL WINNING.', 'PLEASE HOLD STILL FOR CRUSHING.'],
        hurt: ['WARNING. PLATING CRACKED. ANGER RISING.'], special: ['OVERCHARGE. STAND BACK. OR DON’T.', 'POWER AT MAXIMUM.'],
        defeat: ['SYSTEM… FAILURE… GOOD… WALK…'], victory: ['TARGET NEUTRALIZED. RETURNING TO NAP MODE.'] } },
    bringer: { ability: 'reaper', abilityName: 'Reaper’s Patience', abilityDesc: 'He smells weakness: while you’re under 35% HP his hits do 40% more.',
      lines: { intro: ['I have come for your progress, walker. All of it.', 'Your journey ends where my shadow begins.', 'Every step you took led you here.'],
        taunt: ['The grave is patient. So am I.', 'Tick. Tock.', 'I have all the time in the world. Do you?', 'Keep swinging. It changes nothing.'],
        hurt: ['You waste time, not I.'], special: ['Hear the bell. It tolls for you.', 'Rise, and drag them under!'],
        defeat: ['Doom… delayed… not denied…'], victory: ['Your levels belong to the dark now.'] } },
    sorceress: { ability: 'ward', abilityName: 'Crimson Mirror', abilityDesc: 'She raises her mirror ward often, and it throws back 45% of a hit (piercing weapons ignore it).',
      lines: { intro: ['Mm, fresh legs. Let’s see how fast they run.', 'You’re in my spotlight, darling. Try not to blink.', 'Oh good, a volunteer.'],
        taunt: ['Was that supposed to hurt?', 'Crimson suits you. Let me add more.', 'My mirror sees every move you make.', 'Careful, darling. You’ll pull something.'],
        hurt: ['You scratched my staff. Unforgivable.'], special: ['Crimson moon, RISE!', 'Let’s make it rain, darling.'],
        defeat: ['This… isn’t over… darling…'], victory: ['Run along now. I’ll keep your levels warm.'] } },
  };
  D.BOSS_IDS = Object.keys(D.BOSSES);
  // boss strength follows YOUR level: ~11 good hits to beat, hits that take about 12% of your HP
  D.bossStats = (cid, lvl) => {
    const c = D.CREATURES[cid];
    return { hp: Math.round((c.hp / 100) * D.heroAtk(lvl) * 1.3 * 11), atk: Math.round((c.atk / 100) * (D.heroMaxHp(lvl) * 0.13 + D.heroDef(lvl) * 0.5)), lvl: lvl + 5 };
  };
  D.ELEM_COLOR = { fire: '#ff8a3d', frost: '#9fe8ff', void: '#b07cff', nature: '#7ee06a', earth: '#d9a066', shock: '#ffe066' };

  // ---------- Avatars (53) ----------
  D.AVATARS = [
    // starters: you pick ONE at sign-up. The two you don't pick are locked like any other walker: reach level 5, then buy them.
    { id: 'scavenger', name: 'Scavenger', role: 'Reads the ruins like a map.', req: { starter: true, level: 5, cost: 1500 } },
    { id: 'wanderer', name: 'Wandering Mage', role: 'Walks to keep the old spells awake.', req: { starter: true, level: 5, cost: 1500 } },
    { id: 'kunoichi', name: 'Healer', role: 'Light feet, long roads, and a cure for every scrape.', req: { starter: true, level: 5, cost: 1500 } },
    { id: 'c3', name: 'Street Artist', role: 'Leaves a tag in every world.', req: { cost: 1500, level: 5 } },
    { id: 'c10', name: 'Bigwheel', role: 'Rolls further than anyone expects.', req: { cost: 2400, level: 8 } },
    { id: 'c1', name: 'Drifter', role: 'Goes wherever the wind does.', req: { cost: 1800, level: 6 } },
    { id: 'farmer', name: 'Hidden Farmer', role: 'Straw hat, sharper than he looks.', req: { level: 9 } },
    { id: 'c4', name: 'Market Runner', role: 'Knows every shortcut to the stalls.', req: { cost: 2800, level: 10 } },
    { id: 'c12', name: 'Skater', role: 'Every ramp is a road.', req: { level: 12 } },
    { id: 'fixer', name: 'Fixer', role: 'Knows a guy in every ruin.', req: { cost: 2000, level: 7 } },
    { id: 'courier', name: 'Courier', role: 'Every step is a delivery.', req: { cost: 3200, level: 12 } },
    { id: 'marauder', name: 'Marauder', role: 'Never takes the same road twice.', req: { level: 14 } },
    { id: 'biker', name: 'Biker', role: 'Left the bike. Kept the jacket.', req: { cost: 3800, level: 14 } },
    { id: 'ranger', name: 'Ranger', role: 'Blade low, shield up, eyes on the horizon.', req: { cost: 4200, level: 15 } },
    { id: 'punk', name: 'Punk', role: 'Loud hair, quiet footsteps.', req: { level: 17 } },
    { id: 'ember', name: 'Ember Mage', role: 'Leaves warm footprints.', req: { level: 18 } },
    { id: 'boss', name: 'Boss', role: 'Walks like he owns the wasteland.', req: { cost: 5500, level: 20 } },
    { id: 'paladin', name: 'Knight', role: 'Sword, shield and a very long road.', req: { cost: 6000, level: 22 } },
    { id: 'warrior', name: 'Warrior', role: 'Sword up, shoulders back, eyes on the road.', req: { cost: 4500, level: 16 } },
    { id: 'hooded', name: 'Shadow Archer', role: 'Never seen, always on target.', req: { cost: 6500, level: 24 } },
    { id: 'ronin', name: 'Ronin', role: 'Masked, masterless and always moving.', req: { cost: 7000, level: 26 } },
    { id: 'leafranger', name: 'Leaf Ranger', role: 'Speaks fluent forest.', req: { cost: 8000, level: 30 } },
    { id: 'reaper', name: 'Executioner', role: 'Walks with a scythe and a very long memory.', req: { cost: 10000, level: 36 } },
    { id: 'blaze', name: 'Blaze', role: 'Red hair, quick blade, never sits still.', req: { cost: 5000, level: 18 } },
    { id: 'huntress', name: 'Huntress', role: 'Tracks anything, anywhere, on foot.', req: { cost: 7500, level: 28 } },
    { id: 'demonblade', name: 'Demon Blade', role: 'A hooded shade that drags a cursed blade.', req: { cost: 8900, level: 32 } },   // 3.10.9: tools/add_demonblade.py
    { id: 'duelist', name: 'Crimson Duelist', role: 'Bows first, then wins.', req: { cost: 9000, level: 33 } },
    { id: 'shade', name: 'Shadow Knight', role: 'Moves like a rumor, strikes like a storm.', req: { cost: 12000, level: 45 } },
    { id: 'c5', name: 'Busker', role: 'Plays for every creature he meets.', req: { level: 25 } },
    { id: 'storm', name: 'Storm Mage', role: 'Walks into the weather on purpose.', req: { level: 30 } },
    { id: 'cyborg', name: 'Cyborg', role: 'Counts steps in binary.', req: { level: 35 } },
    { id: 'satyress', name: 'Satyr Ranger', role: 'Hooves made for long trails.', req: { level: 40 } },
    { id: 'archer', name: 'Bone Archer', role: 'Earned by a week of walking.', req: { streak: 7 } },
    { id: 'knight', name: 'Bone Knight', role: 'Two weeks without stopping.', req: { streak: 14 } },
    { id: 'c9', name: 'Neon Kid', role: 'Three weeks of glow.', req: { streak: 21 } },
    { id: 'lancer', name: 'Bone Lancer', role: 'Guardian of the Carnival.', req: { explored: 'carnival' } },
    { id: 'c2', name: 'Hooded Nomad', role: 'Found wandering Dust Gulch.', req: { explored: 'gulch' } },
    { id: 'monk', name: 'Wandering Monk', role: 'Sixty thousand steps of quiet.', req: { steps: 60000 } },
    { id: 'outrider', name: 'Outrider', role: 'A hundred and fifty thousand steps from home.', req: { steps: 150000 } },
    { id: 'c6', name: 'Sprinter', role: 'A quarter million steps and still warm.', req: { steps: 250000 } },
    { id: 'satyr', name: 'Satyr Bard', role: 'Sings the songs of every world.', req: { steps: 400000 } },
    // 2026-10: monsters and knights (tools/prep_avatars2.py)
    { id: 'adventurer', name: 'Adventurer', role: 'A scout’s cloak, a quiet sword, and the long way round.', req: { cost: 1800, level: 4 } },
    { id: 'goblin', name: 'Goblin Pathfinder', role: 'Knows every shortcut, takes none of them.', req: { cost: 2600, level: 9 } },
    { id: 'mushroom', name: 'Spore Walker', role: 'Grows a little taller with every mile.', req: { cost: 3400, level: 11 } },
    { id: 'skeleton', name: 'Skeleton Squire', role: 'No muscles, no blisters, no excuses.', req: { cost: 4600, level: 15 } },
    { id: 'flyeye', name: 'Watcher', role: 'Technically flies. Counts the steps anyway.', req: { cost: 6500, level: 21 } },
    { id: 'tank1', name: 'Iron Knight', role: 'Heavy armor, steady pace, never late.', req: { cost: 8500, level: 27 } },
    { id: 'tank2', name: 'Steel Knight', role: 'Polished for a month of marching.', req: { streak: 30 } },
    // 2026-10: bandits, blades and wizards (tools/add_pets_walkers.py)
    { id: 'bandit', name: 'Highway Bandit', role: 'Robs the road of its boredom.', req: { cost: 2200, level: 7 } },
    { id: 'banditchief', name: 'Bandit Chief', role: 'Masked, armored and never lost.', req: { cost: 4000, level: 13 } },
    { id: 'manatarms', name: 'Man-at-Arms', role: 'Plain steel, honest miles.', req: { cost: 5200, level: 19 } },
    { id: 'arcanist', name: 'Arcanist', role: 'Reads while walking. Never trips.', req: { cost: 6800, level: 25 } },
    { id: 'bladedancer', name: 'Blade Dancer', role: 'Curved sword, silent cloak, light steps.', req: { cost: 8800, level: 31 } },
    { id: 'warlock', name: 'Hex Warlock', role: 'His staff burns with a cold violet fire.', req: { cost: 11000, level: 40 } },
    // 3.10.3: event walkers (D.EVENTS): any level, sold only while the event runs; once bought they're yours for good
    { id: 'santa', name: 'Santa', role: 'Ho-ho-hoofs it one chimney at a time.', thumb: 0.82, req: { cost: 5000, event: 'xmas' } },   // thumb: a stout sprite, drawn smaller in its Shop card
  ];
  // 3.16.0: the Technomancers (Children of Zyxth), a private preview. They exist only on a phone that has opened Step
  // Quest once with ?omnibox=<code>; the code itself is never in the source, only its SHA-256. ?omnibox=off removes them.
  // Their battle move is the OmniBox (js/05t-omnibox.js), not a weapon special.
  const sha256 = (str) => {   // a small synchronous SHA-256 (hex) for the unlock check
    const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
    const b = Array.from(new TextEncoder().encode(str)), l = b.length * 8; b.push(0x80); while (b.length % 64 !== 56) b.push(0);
    for (let i = 7; i >= 0; i--) b.push(i >= 4 ? 0 : (l >>> (i * 8)) & 255);
    let hs = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const r = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < b.length; o += 64) {
      const w = new Array(64);
      for (let i = 0; i < 16; i++) w[i] = (b[o + i * 4] << 24) | (b[o + i * 4 + 1] << 16) | (b[o + i * 4 + 2] << 8) | b[o + i * 4 + 3];
      for (let i = 16; i < 64; i++) { const s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
      let [A, B2, C, D2, E, F, G2, H2] = hs;
      for (let i = 0; i < 64; i++) {
        const t1 = (H2 + (r(E, 6) ^ r(E, 11) ^ r(E, 25)) + ((E & F) ^ (~E & G2)) + K[i] + w[i]) | 0, t2 = ((r(A, 2) ^ r(A, 13) ^ r(A, 22)) + ((A & B2) ^ (A & C) ^ (B2 & C))) | 0;
        H2 = G2; G2 = F; F = E; E = (D2 + t1) | 0; D2 = C; C = B2; B2 = A; A = (t1 + t2) | 0;
      }
      hs = hs.map((v, i) => (v + [A, B2, C, D2, E, F, G2, H2][i]) | 0);
    }
    return hs.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
  };
  D.TM_DROP_END = 1796029693000;   // 3.16.2: end of the free Technomancer drop (UTC ms)
  D.LABS_TM = (() => {
    const KEY = 'stepquest.labs.tm', HASH = '07806b600a9c28fc6a496879b176d6ef0833ad0f0b08ea003d8d2aebb27a4d55';
    try {
      const q = new URLSearchParams(location.search).get('omnibox');
      if (q === 'off') localStorage.removeItem(KEY);
      else if (q && sha256(q) === HASH) { localStorage.setItem(KEY, '1'); D.LABS_TM_NEW = true; }
      // 3.16.2: a five-minute free drop for everyone. Open the app before D.TM_DROP_END and they're yours to keep.
      if (Date.now() < D.TM_DROP_END && localStorage.getItem(KEY) !== '1') { localStorage.setItem(KEY, '1'); D.LABS_TM_NEW = true; }
      if (q != null) history.replaceState(null, '', location.pathname + location.hash);   // the code never stays in the address bar
      return localStorage.getItem(KEY) === '1';
    } catch (e) { return false; }
  })();
  D.TECHNOMANCERS = ['chronomancer', 'holoillusionist', 'nanomancer', 'voidwalker'];
  if (D.LABS_TM) D.AVATARS.push(
    { id: 'chronomancer', name: 'Chronomancer', role: 'Temporaltext: bends time to dodge, freeze and undo wounds.', req: { cost: 0 }, omni: true, labs: true },
    { id: 'holoillusionist', name: 'Holoillusionist', role: 'Whisper: veils, false senses and phantom doubles.', req: { cost: 0 }, omni: true, labs: true },
    { id: 'nanomancer', name: 'Nanomancer', role: 'Nanohive: swarms, forged blades and a body fused with bots.', req: { cost: 0 }, omni: true, labs: true },
    { id: 'voidwalker', name: 'Voidwalker', role: 'Foldspeak: portals that cut, cache, redirect and escape.', req: { cost: 0 }, omni: true, labs: true });

  // Seasonal events: a walker or pet (cat + item) on sale from `from` to `until` (both days included, the phone's local
  // date). Before `from` it isn't in the app at all. When it starts, players see the offer once (07r-events-ui.js);
  // when it ends, it leaves the Shop for good, and anyone who bought it keeps it. lights: Christmas lights on its card.
  // shows: how many app opens show its pop-up (until the player buys it).
  // kind 'new' (3.10.9): not a sale, just a heads-up that a new walker is in the Shop for good. Shown once; its `until`
  // only ends the pop-up for players who haven't opened the app by then, and the walker's "New" tag in the Shop.
  D.EVENTS = {
    thanks: { id: 'thanks2026', name: 'Thanksgiving', cat: 'pet', item: 'turkey', from: '2026-11-23', until: '2026-11-25', untilText: 'November 25', shows: 3 },
    newDemon: { id: 'new_demonblade', kind: 'new', name: 'New walker', cat: 'avatar', item: 'demonblade', from: '2026-11-25', until: '2026-12-31', shows: 1 },
    xmas: { id: 'xmas2026', name: 'Christmas', cat: 'avatar', item: 'santa', from: '2026-11-30', until: '2026-12-25', untilText: 'December 25', lights: true, shows: 3 },
  };
  // 3.5.0: walkers are never handed out. A level, streak, step count or explored world only UNLOCKS a walker;
  // you always buy it in Shop → Avatars. Walkers that used to be free get a price that fits what unlocks them.
  const r100 = (n) => Math.round(n / 100) * 100;
  D.AVATARS.forEach((a) => {
    const q = a.req; if (q.cost) return;
    q.cost = q.level ? r100(Math.max(1500, q.level * 160))
      : q.streak ? r100(1200 + q.streak * 260)
      : q.steps ? r100(Math.max(1500, q.steps / 40))
      : q.explored ? 4500 : 2000;
  });

  // ---------- Pets (77) ----------
  // src 'pet' = animal sheets (face right), 'cr' = creature sheets (face left)
  // One pet per level (3.3.1): no two shop pets unlock at the same level, from level 2 to 65.
  D.PETS = [
    { id: 'dog', name: 'Rex', kind: 'Doberman', src: 'pet', req: { cost: 1200, level: 16 } },
    { id: 'rat', name: 'Nibbles', kind: 'Rat', src: 'pet', req: { cost: 600, level: 6 } },
    { id: 'pigeon', name: 'Coo', kind: 'Pigeon', src: 'pet', req: { cost: 800, level: 10 } },
    { id: 'cat', name: 'Ginger', kind: 'Cat', src: 'pet', req: { cost: 1500, level: 21 } },
    { id: 'dog2', name: 'Shiba', kind: 'Shiba', src: 'pet', req: { cost: 2500, level: 32 } },
    { id: 'rat2', name: 'Dusty', kind: 'Rat', src: 'pet', req: { cost: 1000, level: 23 } },
    { id: 'cat2', name: 'Shadow', kind: 'Black cat', src: 'pet', req: { streak: 5 } },
    { id: 'onyx', name: 'Onyx', kind: 'Collared cat', src: 'pet', req: { cost: 1600, level: 8 } },
    { id: 'crow', name: 'Corvo', kind: 'Crow', src: 'pet', req: { daily: true } },
    { id: 'hyena', name: 'Pup Hyena', kind: 'Hyena', src: 'cr', req: { cost: 2200, level: 29 } },
    { id: 'scorpio', name: 'Glass Scorp', kind: 'Scorpion', src: 'cr', req: { cost: 3200, level: 40 } },
    { id: 'snake', name: 'Pocket Viper', kind: 'Snake', src: 'cr', req: { cost: 1800, level: 36 } },
    { id: 'vulture', name: 'Sky Buddy', kind: 'Vulture', src: 'cr', req: { cost: 4500, level: 47 }, fly: true },
    { id: 'mummy', name: 'Little Mummy', kind: 'Mummy', src: 'cr', req: { streak: 30 } },
    { id: 'deceased', name: 'Ghoul Pal', kind: 'Ghoul', src: 'cr', req: { steps: 100000 } },
    // woodland animals
    { id: 'hare', scale: 2, name: 'Clover', kind: 'Hare', src: 'pet', req: { cost: 1200, level: 18 } },
    { id: 'fox', scale: 2, name: 'Rusty', kind: 'Fox', src: 'pet', req: { cost: 2000, level: 26 } },
    { id: 'boar', scale: 2, name: 'Tusk', kind: 'Boar', src: 'pet', req: { cost: 5000, level: 50 } },
    { id: 'grouse', scale: 2, name: 'Ruffle', kind: 'Black grouse', src: 'pet', req: { streak: 10 } },
    { id: 'deer', scale: 2, name: 'Fawn', kind: 'Deer', src: 'pet', req: { cost: 3800, level: 42 } },
    // pet rocks: they hop along behind you
    { id: 'rock_lime', name: 'Pebble', kind: 'Pet rock', src: 'pet', hop: true, req: { cost: 400, level: 2 } },
    { id: 'rock_sand', name: 'Sandy', kind: 'Pet rock', src: 'pet', hop: true, req: { cost: 500, level: 4 } },
    { id: 'rock_moss', name: 'Mossy', kind: 'Pet rock', src: 'pet', hop: true, req: { cost: 700, level: 11 } },
    { id: 'rock_rust', name: 'Clay', kind: 'Pet rock', src: 'pet', hop: true, req: { cost: 900, level: 13 } },
    { id: 'rock_cobble', name: 'Cobble', kind: 'Pet rock', src: 'pet', hop: true, req: { steps: 15000 } },
    { id: 'rock_marble', name: 'Marble', kind: 'Pet rock', src: 'pet', hop: true, req: { cost: 2500, level: 34 } },
    { id: 'rock_frost', name: 'Frosty', kind: 'Pet rock', src: 'pet', hop: true, req: { cost: 3000, level: 44 } },
    { id: 'rock_magma', name: 'Magma', kind: 'Pet rock', src: 'pet', hop: true, req: { bosses: 3 } },
    // Chaos Monsters: little fiends that hop (or hover) along behind you
    { id: 'cm1', name: 'Glimmer', kind: 'Lantern mite', src: 'pet', hop: true, req: { cost: 450, level: 3 } },
    { id: 'cm2', name: 'Skitter', kind: 'Bone spider', src: 'pet', hop: true, req: { cost: 550, level: 5 } },
    { id: 'cm3', name: 'Haze', kind: 'Smoke wraith', src: 'pet', hop: true, req: { cost: 650, level: 7 } },
    { id: 'cm4', name: 'Grub', kind: 'Bog beetle', src: 'pet', hop: true, req: { cost: 700, level: 9 } },
    { id: 'cm5', name: 'Inky', kind: 'Ink crawler', src: 'pet', hop: true, req: { cost: 800, level: 12 } },
    { id: 'cm6', name: 'Frostfang', kind: 'Frost beast', src: 'pet', hop: true, req: { cost: 4200, level: 52 } },
    { id: 'cm7', name: 'Bristle', kind: 'Spine hound', src: 'pet', hop: true, req: { cost: 2400, level: 33 } },
    { id: 'cm8', name: 'Murk', kind: 'Shade crab', src: 'pet', hop: true, req: { cost: 1100, level: 17 } },
    { id: 'cm9', name: 'Ooze', kind: 'Magma slime', src: 'pet', hop: true, req: { cost: 1300, level: 20 } },
    { id: 'cm10', name: 'Scamp', kind: 'Red imp', src: 'pet', hop: true, req: { cost: 900, level: 14 } },
    { id: 'cm11', name: 'Pip', kind: 'Horned imp', src: 'pet', hop: true, req: { cost: 1400, level: 22 } },
    { id: 'cm12', name: 'Snik', kind: 'Goblin squire', src: 'pet', hop: true, req: { cost: 2000, level: 30 } },
    { id: 'cm13', name: 'Goldie', kind: 'Gold serpent', src: 'pet', hop: true, req: { cost: 2600, level: 37 } },
    { id: 'cm14', name: 'Morwen', kind: 'Moth witch', src: 'pet', hop: true, req: { cost: 5200, level: 56 } },
    { id: 'cm15', name: 'Peeper', kind: 'Eye cluster', src: 'pet', hop: true, req: { cost: 1600, level: 25 } },
    { id: 'cm16', name: 'Wick', kind: 'Flame skull', src: 'pet', fly: true, req: { cost: 3400, level: 45 } },
    { id: 'cm17', name: 'Crookbeak', kind: 'Plague vulture', src: 'pet', hop: true, req: { cost: 2800, level: 38 } },
    { id: 'cm18', name: 'Mumble', kind: 'Skull rat', src: 'pet', hop: true, req: { cost: 1000, level: 15 } },
    { id: 'cm19', name: 'Grumble', kind: 'Pit demon', src: 'pet', hop: true, req: { cost: 5800, level: 58 } },
    { id: 'cm20', name: 'Bogmaw', kind: 'Swamp horror', src: 'pet', hop: true, req: { cost: 4600, level: 54 } },
    { id: 'cm21', name: 'Argus', kind: 'Eye mound', src: 'pet', hop: true, req: { steps: 200000 } },
    { id: 'cm22', name: 'Flit', kind: 'Winged imp', src: 'pet', fly: true, req: { cost: 3000, level: 41 } },
    { id: 'cm23', name: 'Sprout', kind: 'Thorn toad', src: 'pet', hop: true, req: { cost: 1200, level: 19 } },
    { id: 'cm24', name: 'Gaunt', kind: 'Horned ghoul', src: 'pet', hop: true, req: { cost: 3600, level: 48 } },
    { id: 'cm25', name: 'Creep', kind: 'Tick spider', src: 'pet', hop: true, req: { cost: 1500, level: 24 } },
    { id: 'cm26', name: 'Jitter', kind: 'Mad monkey', src: 'pet', hop: true, req: { cost: 1800, level: 27 } },
    { id: 'cm27', name: 'Dusk', kind: 'Shadow hound', src: 'pet', hop: true, req: { streak: 21 } },
    { id: 'cm28', name: 'Scorch', kind: 'Fire salamander', src: 'pet', hop: true, req: { cost: 3800, level: 49 } },
    { id: 'cm29', name: 'Grasp', kind: 'Hand crawler', src: 'pet', hop: true, req: { cost: 2200, level: 31 } },
    { id: 'cm30', name: 'Bramble', kind: 'Antlered beast', src: 'pet', hop: true, req: { cost: 6400, level: 60 } },
    { id: 'cm31', name: 'Webby', kind: 'Void spider', src: 'pet', hop: true, req: { cost: 3200, level: 43 } },
    { id: 'cm32', name: 'Fang', kind: 'Maw totem', src: 'pet', hop: true, req: { cost: 4400, level: 53 } },
    { id: 'cm33', name: 'Snort', kind: 'Tusk crawler', src: 'pet', hop: true, req: { cost: 2500, level: 35 } },
    { id: 'cm34', name: 'Willow', kind: 'Wild spirit', src: 'pet', hop: true, req: { explored: 'gulch' } },
    { id: 'cm35', name: 'Smolder', kind: 'Ember golem', src: 'pet', hop: true, req: { cost: 5000, level: 55 } },
    { id: 'cm36', name: 'Tumble', kind: 'Rock troll', src: 'pet', hop: true, req: { cost: 6000, level: 59 } },
    { id: 'cm37', name: 'Crimson', kind: 'Lesser demon', src: 'pet', hop: true, req: { bosses: 5 } },
    { id: 'cm38', name: 'Horace', kind: 'Ram fiend', src: 'pet', hop: true, req: { cost: 7200, level: 62 } },
    { id: 'cm39', name: 'Bellows', kind: 'Toad demon', src: 'pet', hop: true, req: { cost: 6800, level: 61 } },
    { id: 'cm40', name: 'Lumpy', kind: 'Lava shell', src: 'pet', hop: true, req: { cost: 4000, level: 51 } },
    { id: 'cm41', name: 'Stalker', kind: 'Bog stalker', src: 'pet', hop: true, req: { cost: 7600, level: 63 } },
    { id: 'cm42', name: 'Blink', kind: 'Eye bat', src: 'pet', fly: true, req: { cost: 2000, level: 28 } },
    { id: 'cm43', name: 'Hush', kind: 'Gloom beast', src: 'pet', hop: true, req: { cost: 5400, level: 57 } },
    { id: 'cm44', name: 'Mystic', kind: 'Shell oracle', src: 'pet', hop: true, req: { cost: 8000, level: 64 } },
    { id: 'cm45', name: 'Siren', kind: 'Tide witch', src: 'pet', hop: true, req: { cost: 8500, level: 65 } },
    { id: 'cm46', name: 'Orbit', kind: 'Eye spider', src: 'pet', hop: true, req: { cost: 2900, level: 39 } },
    { id: 'cm47', name: 'Kindle', kind: 'Fire sprite', src: 'pet', hop: true, req: { daily: true } },
    { id: 'cm48', name: 'Pinch', kind: 'Bog scorpion', src: 'pet', hop: true, req: { cost: 3500, level: 46 } },
    { id: 'cm49', name: 'Plume', kind: 'Owl spirit', src: 'pet', hop: true, req: { streak: 45 } },
    { id: 'cm50', name: 'Ruckus', kind: 'Horned brute', src: 'pet', hop: true, req: { steps: 500000 } },
    // 3.10.3: event pets (D.EVENTS): any level, sold only while the event runs; yours to keep once bought
    { id: 'turkey', name: 'Gobbles', kind: 'Turkey', src: 'pet', req: { cost: 2700, event: 'thanks' } },
  ];
  // Pets have their own health and take part of every hit aimed at you in battle (share = 20% to 60%).
  // Bigger and tougher companions take more. A pet at 0 HP is knocked out until it heals: pets refill
  // slowly over time like you do (walking does not heal anyone).
  const PET_STATS = { dog: [55, 0.4], dog2: [50, 0.35], cat: [40, 0.3], cat2: [42, 0.3], onyx: [44, 0.3], rat: [28, 0.2], rat2: [30, 0.2], crow: [30, 0.2], pigeon: [28, 0.2], turkey: [45, 0.3],
    hyena: [55, 0.4], scorpio: [50, 0.35], snake: [40, 0.25], vulture: [45, 0.3], mummy: [70, 0.5], deceased: [75, 0.55],
    hare: [35, 0.25], fox: [50, 0.35], boar: [85, 0.55], grouse: [32, 0.2], deer: [70, 0.45],
    rock_lime: [60, 0.45], rock_sand: [60, 0.45], rock_moss: [70, 0.5], rock_rust: [75, 0.5], rock_cobble: [85, 0.55], rock_marble: [90, 0.55], rock_frost: [95, 0.6], rock_magma: [110, 0.6],
    cm1: [28, 0.2], cm2: [32, 0.2], cm3: [34, 0.25], cm4: [38, 0.25], cm5: [38, 0.25], cm6: [70, 0.45], cm7: [55, 0.4], cm8: [44, 0.3], cm9: [50, 0.35], cm10: [36, 0.25], cm11: [40, 0.3], cm12: [52, 0.35], cm13: [55, 0.35], cm14: [68, 0.45], cm15: [60, 0.4], cm16: [45, 0.3], cm17: [52, 0.35], cm18: [36, 0.25], cm19: [90, 0.55], cm20: [82, 0.5], cm21: [95, 0.6], cm22: [46, 0.3], cm23: [48, 0.35], cm24: [62, 0.4], cm25: [42, 0.3], cm26: [44, 0.3], cm27: [66, 0.45], cm28: [60, 0.4], cm29: [50, 0.35], cm30: [98, 0.6], cm31: [54, 0.35], cm32: [80, 0.5], cm33: [56, 0.4], cm34: [64, 0.4], cm35: [92, 0.55], cm36: [100, 0.6], cm37: [84, 0.5], cm38: [105, 0.6], cm39: [100, 0.6], cm40: [88, 0.55], cm41: [102, 0.6], cm42: [40, 0.25], cm43: [86, 0.55], cm44: [78, 0.5], cm45: [82, 0.5], cm46: [54, 0.35], cm47: [50, 0.35], cm48: [58, 0.4], cm49: [90, 0.55], cm50: [115, 0.6] };
  D.PETS.forEach((p) => { const [hp, share] = PET_STATS[p.id] || [40, 0.3]; p.hp = hp; p.share = share; });
  // 3.5.1: pets are bought, never handed out. A level, streak, step count, guardians beaten or a daily reward only
  // unlocks a pet; you always buy it in Shop → Pets. (The 51 state birds, added in 02m-birds.js, come from Quests.)
  D.PETS.forEach((p) => {
    const q = p.req; if (q.cost) return;
    q.cost = Math.round((q.level ? Math.max(600, q.level * 75) : q.streak ? 400 + q.streak * 120 : q.steps ? Math.max(800, q.steps / 60) : q.bosses ? 1500 + q.bosses * 600 : q.explored ? 2500 : 2000) / 100) * 100;
    delete q.daily;
  });
  // ---------- pet roles in battle (3.3.2). Every pet still takes its share of each hit; on top of that each one has a role:
  //   attack  darts in after each of your moves and hits the creature for `atk` × your attack
  //   shoot   fires a pixel projectile (`proj`: feather, spit, ember, stone, orb, spark, water) for `atk` × your attack
  //   heal    restores `heal` × your max HP after each of your moves, while you're hurt
  //   guard   only defends: a `block` chance to jump in front of a hit and take most of it
  const PA = (atk, verb) => ({ role: 'attack', atk, verb }), PS = (atk, verb, proj) => ({ role: 'shoot', atk, verb, proj }),
    PH = (heal, verb) => ({ role: 'heal', heal, verb }), PG = (block) => ({ role: 'guard', block });
  D.PET_ROLES = {
    // attackers
    turkey: PA(0.17, 'Pecks at'),   // 3.10.3: Thanksgiving event pet
    dog: PA(0.14, 'Bites'), dog2: PA(0.16, 'Bites'), cat: PA(0.14, 'Scratches'), onyx: PA(0.15, 'Swipes at'), fox: PA(0.2, 'Nips'), hyena: PA(0.25, 'Pounces on'),
    scorpio: PA(0.3, 'Stings'), boar: PA(0.38, 'Charges'), rat2: PA(0.12, 'Gnaws'), cm2: PA(0.14, 'Bites'), cm6: PA(0.28, 'Bites'), cm7: PA(0.24, 'Rams'),
    cm12: PA(0.22, 'Slashes'), cm17: PA(0.24, 'Pecks'), cm19: PA(0.32, 'Claws'), cm25: PA(0.18, 'Bites'), cm26: PA(0.2, 'Pummels'), cm27: PA(0.3, 'Mauls'),
    cm29: PA(0.22, 'Grabs'), cm31: PA(0.27, 'Bites'), cm33: PA(0.26, 'Gores'), cm37: PA(0.35, 'Rends'), cm38: PA(0.36, 'Rams'), cm41: PA(0.34, 'Pounces on'),
    cm48: PA(0.3, 'Stings'), cm50: PA(0.42, 'Smashes'),
    // shooters (pixel projectiles)
    pigeon: PS(0.12, 'Flicks a feather at', 'feather'), crow: PS(0.16, 'Flings a feather at', 'feather'), grouse: PS(0.15, 'Flings a feather at', 'feather'),
    vulture: PS(0.24, 'Dives a feather at', 'feather'), snake: PS(0.18, 'Spits venom at', 'spit'), cm5: PS(0.16, 'Squirts ink at', 'spit'),
    cm13: PS(0.24, 'Spits venom at', 'spit'), cm9: PS(0.2, 'Spits lava at', 'ember'), cm10: PS(0.16, 'Hurls a fireball at', 'ember'),
    cm16: PS(0.22, 'Spits fire at', 'ember'), cm28: PS(0.25, 'Breathes fire at', 'ember'), cm47: PS(0.2, 'Throws a spark at', 'ember'),
    cm1: PS(0.12, 'Zaps', 'spark'), cm11: PS(0.18, 'Casts a hex at', 'orb'), cm14: PS(0.3, 'Casts moonlight at', 'orb'), cm15: PS(0.2, 'Fires a beam at', 'orb'),
    cm21: PS(0.3, 'Fires a beam at', 'orb'), cm22: PS(0.24, 'Casts a bolt at', 'orb'), cm42: PS(0.2, 'Fires a beam at', 'orb'), cm46: PS(0.24, 'Fires a beam at', 'orb'),
    cm45: PS(0.32, 'Hurls a wave at', 'water'), rock_magma: PS(0.26, 'Lobs a hot rock at', 'stone'), cm35: PS(0.3, 'Lobs a boulder at', 'stone'), cm36: PS(0.32, 'Lobs a boulder at', 'stone'),
    // healers
    hare: PH(0.05, 'nuzzles you'), cat2: PH(0.05, 'purrs'), deer: PH(0.07, 'glows softly'), cm3: PH(0.05, 'wraps you in warm smoke'),
    cm30: PH(0.08, 'blooms with healing moss'), cm34: PH(0.07, 'sings a wild song'), cm44: PH(0.08, 'reads a healing omen'), cm49: PH(0.09, 'sheds a healing feather'),
    // guardians (only defend)
    rat: PG(0.15), mummy: PG(0.3), deceased: PG(0.3), rock_lime: PG(0.2), rock_sand: PG(0.2), rock_moss: PG(0.22), rock_rust: PG(0.24), rock_cobble: PG(0.26),
    rock_marble: PG(0.28), rock_frost: PG(0.3), cm4: PG(0.22), cm8: PG(0.25), cm18: PG(0.18), cm20: PG(0.3), cm23: PG(0.22), cm24: PG(0.28), cm32: PG(0.32),
    cm39: PG(0.32), cm40: PG(0.3), cm43: PG(0.3),
  };
  D.PETS.forEach((p) => {
    const r = D.PET_ROLES[p.id] || PG(0.2);
    p.role = r.role; p.block = r.block || 0; p.heal = r.heal || 0; p.proj = r.proj || null; p.healVerb = r.role === 'heal' ? r.verb : '';
    if (r.atk) { p.atk = r.atk; p.atkVerb = r.verb; }
  });
  // 3.5.0: every pet does ONE job. Attackers and shooters only attack (they never take hits for you), healers only heal
  // (you and themselves), guardians only defend (they're the only pets that take part of your hits). Creatures sometimes
  // go for a pet that isn't guarding (D.PET_TARGET), so attackers' and healers' HP still matters.
  // Every pet also charges a special (D.PET_SP_EVERY of your moves) and uses it on its own: see D.petSpecial.
  D.PET_TARGET = 0.18; D.PET_SP_EVERY = 3;
  const SP_SHOT = { feather: 'Feather Storm', spit: 'Venom Spray', ember: 'Firestorm', stone: 'Rockslide', orb: 'Arcane Barrage', spark: 'Chain Spark', water: 'Tidal Burst' };
  D.petSpecial = (p) => p.role === 'attack' ? { id: 'frenzy', name: 'Frenzy', desc: 'Three fast hits in a row.' }
    : p.role === 'shoot' ? { id: 'volley', name: SP_SHOT[p.proj] || 'Volley', desc: 'Three shots that pierce guards.' }
    : p.role === 'heal' ? { id: 'renewal', name: 'Renewal', desc: 'A big heal for you (20%) and itself (40%), and clears poison and burns.' }
    : { id: 'rally', name: /^rock_/.test(p.id) ? 'Stone Skin' : 'Rally', desc: 'You take 30% less damage for 3 turns.' };
  // 3.10.14: every pet also has a SKILL on top of its job and special
  //   attackers / shooters: a chance for their hit to put a status on the creature (by how they attack)
  //   healers: Second Wind (once a fight, when you drop below 30% HP, heal 25% at once)
  //   guardians: Counter (when they jump in front of a hit, they hit back for half of what they took)
  const SK = (id, name, eff, chance, desc) => ({ id, name, eff, chance, desc });
  const SK_SHOT = {
    spit: SK('venom', 'Venom', 'poison', 0.25, '25% chance its shot poisons the creature.'),
    ember: SK('scorch', 'Scorch', 'burn', 0.25, '25% chance its shot sets the creature burning.'),
    stone: SK('daze', 'Daze', 'stun', 0.12, '12% chance its shot stuns the creature: it loses its next turn.'),
    spark: SK('jolt', 'Jolt', 'stun', 0.12, '12% chance its shot stuns the creature: it loses its next turn.'),
    water: SK('soak', 'Soak', 'weaken', 0.25, '25% chance its shot weakens the creature’s attacks for 3 turns.'),
    orb: SK('hex', 'Hex', 'weaken', 0.25, '25% chance its shot weakens the creature’s attacks for 3 turns.'),
    feather: SK('pinpoint', 'Pinpoint', 'sunder', 0.25, '25% chance its shot breaks the creature’s guard: +25% damage taken for 2 turns.'),
  };
  D.petSkill = (p) => p.role === 'attack' ? (/^(Charges|Rams|Smashes|Pummels|Gores|Mauls|Pounces)/.test(p.atkVerb || '')
      ? SK('stagger', 'Stagger', 'stun', 0.12, '12% chance its hit stuns the creature: it loses its next turn.')
      : SK('rend', 'Rend', 'sunder', 0.2, '20% chance its hit breaks the creature’s guard: +25% damage taken for 2 turns.'))
    : p.role === 'shoot' ? (SK_SHOT[p.proj] || SK_SHOT.orb)
    : p.role === 'heal' ? SK('secondwind', 'Second Wind', null, 1, 'Once a fight, when you drop below 30% HP, it heals you 25% at once.')
    : SK('counter', /^rock_/.test(p.id) ? 'Spikes' : 'Counter', null, 1, 'When it jumps in front of a hit, it strikes back for half of what it took.');
  D.PET_ROLE_NAME = { attack: 'Attacker', shoot: 'Shooter', heal: 'Healer', guard: 'Guardian' };
  // how a pet helps, in a few words (Shop and Inventory cards)
  D.petRoleText = (p) => (p.role === 'attack' ? 'Attacker: only attacks. ' + p.atkVerb + ' the creature after your moves.' : p.role === 'shoot' ? 'Shooter: only attacks. ' + p.atkVerb + ' the creature after your moves.'
    : p.role === 'heal' ? 'Healer: only heals. Restores ' + Math.round(p.heal * 100) + '% of your HP and ' + Math.round(p.heal * 150) + '% of its own each turn.' : 'Guardian: only defends. Takes part of every hit, with a ' + Math.round(p.block * 100) + '% chance to jump in front and take most of it.')
    + ' Skill: ' + D.petSkill(p).name + ' (' + D.petSkill(p).desc.replace(/\.$/, '') + ').'
    + ' Special: ' + D.petSpecial(p).name + ' (' + D.petSpecial(p).desc.replace(/\.$/, '') + ').';
  D.petMaxHp = (p, lvl) => Math.round(p.hp + p.hp * 0.04 * (lvl - 1));

  // ---------- Skin tones ----------
  D.SKIN_TONES = [
    { id: 'porcelain', name: 'Porcelain', ramp: ['#b98575', '#dca894', '#f6d0bd'] },
    { id: 'fair', name: 'Fair', ramp: ['#a86a55', '#d4977a', '#f2bfa0'] },
    { id: 'warm', name: 'Warm', ramp: ['#95583c', '#c4835a', '#e6a878'] },
    { id: 'olive', name: 'Olive', ramp: ['#7a4f30', '#a9764a', '#cf9d68'] },
    { id: 'tan', name: 'Tan', ramp: ['#66402a', '#8f5f3c', '#b88152'] },
    { id: 'brown', name: 'Brown', ramp: ['#4f2f20', '#744731', '#9a6343'] },
    { id: 'deep', name: 'Deep', ramp: ['#36201a', '#563527', '#774b35'] },
    { id: 'ebony', name: 'Ebony', ramp: ['#24140f', '#3c241a', '#573627'] },
    { id: 'moss', name: 'Moss', ramp: ['#2f4a2a', '#4f7a3e', '#77a85a'], fantasy: true },
    { id: 'frost', name: 'Frost', ramp: ['#3a4f7a', '#5f7fb0', '#92b4dc'], fantasy: true },
    { id: 'amethyst', name: 'Amethyst', ramp: ['#4a2a6e', '#7547a3', '#a77fd2'], fantasy: true },
  ];
  // Skin tone editing covers the walkers listed here; the others keep their drawn skin.
  // Exact skin colors per sheet. "all": anywhere. "head"/"feet": only in the top/bottom band of each frame
  // (colors shared with props). headPx: height of the head band in source pixels (default 22).
  D.SKIN_MAP = {
    scavenger: { all: ['#e9b5a3'], head: ['#ba756a', '#8e5252'] },
    marauder: { all: ['#e9b5a3'], head: ['#ba756a'] },
    adventurer: { all: ['#e9b5a3'], head: ['#ba756a'] },   // 3.10.3: redrawn from the Marauder's frames
    wanderer: { all: ['#e9b5a3'], head: ['#8e5252'] },
    ember: { all: ['#e9b5a3'] },
    storm: { all: ['#e9b5a3'], head: ['#723535'] },
    kunoichi: { all: ['#ffc2a1'], head: ['#bd6a62'], feet: ['#bd6a62'] },
    farmer: { all: ['#ffc2a1', '#bd6a62'] },
    fixer: { all: ['#fca570', '#bd6a62'] },
    courier: { all: ['#fca570', '#bd6a62'] },
    boss: { all: ['#fca570', '#7d3833'] },
    // the five newest walkers. The Shadow Archer and the Executioner show no skin, so their tone recolors
    // the cloak (archer) and the robe (executioner) instead.
    warrior: { all: ['#fcdca0', '#f2bf57'] },
    ronin: { all: ['#c9a179', '#b47d55'] },
    leafranger: { all: ['#ffb580', '#e58064'] },
    hooded: { all: ['#5d9b79', '#486859'] },
    reaper: { all: ['#0e0c0c', '#171516', '#271f1b'] },
    blaze: { all: ['#f2d89d', '#d18666'] },
    duelist: { all: ['#c69287', '#b97263'] },
    huntress: { all: ['#4c331e', '#3f2124'] },
    shade: { all: ['#2b3838', '#202325', '#3f524d'] },   // a living shadow: the tone recolors its body
  };

  // ---------- Outfit dyes ----------
  // Palette swaps for clothing and armor, set per walker on the Loadout. Each dye recolors a group of the
  // sheet's exact colors, keeping the art's own shading (light and dark tones move with the dye).
  D.DYES = [
    { id: 'crimson', name: 'Crimson', hex: '#b8283a' },
    { id: 'ember', name: 'Ember', hex: '#d9772b' },
    { id: 'gold', name: 'Gold', hex: '#d6b03c' },
    { id: 'forest', name: 'Forest', hex: '#3f8a3c' },
    { id: 'teal', name: 'Teal', hex: '#2a9c95' },
    { id: 'azure', name: 'Azure', hex: '#3a74cf' },
    { id: 'royal', name: 'Royal', hex: '#4a3fb0' },
    { id: 'violet', name: 'Violet', hex: '#8a4cc9' },
    { id: 'rose', name: 'Rose', hex: '#d0569a' },
    { id: 'snow', name: 'Snow', hex: '#dcdde4' },
    { id: 'onyx', name: 'Onyx', hex: '#34343c' },
  ];
  /* Which colors each slot dyes, per walker: o = Outfit (main clothing or armor), t = Trim (second garment,
     scarf, cape or accents). A leading ^ limits that color to below the head (it is shared with hair or a skull).
     Picked by hand from each sheet, plus their near-identical anti-aliasing shades; skin tone colors are never listed.
     The Shadow Knight has none: its body is its skin tone and its reds are the hurt flash. */
  D.OUTFIT_MAP = {
    scavenger: { o: ['#5b3138', '#422433', '#3b1725', '#71413b'], t: ['#b4202a', '#73172d'] },
    wanderer: { o: ['#271f1b', '#171819', '#14121d', '#181c19', '#29201b', '#281f1b', '#28211f', '#2e2723', '#2c2523', '#2a231f', '#1f2022', '#1b1d21', '#2e2623', '#202422', '#2d2623', '#28201d', '#1b1c1d', '#191a1d', '#1a1b1d', '#1d1f21', '#181b19', '#2a2423', '#161421', '#181725', '#16161b'], t: ['#333941', '#242234', '#282c3c', '#363c44', '#343941', '#2c2a3b', '#3a4048', '#333a42', '#282637', '#242233', '#343b44', '#282c3b'] },
    kunoichi: { o: ['#52333f', '#291d2b', '#3d2936', '#3b2027', '#21181b', '#8f4d57'], t: ['#ad2f45', '#781d4f', '#4f1d4c'] },
    c3: { o: ['#3368dc', '#3dabea'], t: ['#800c53'] },
    c10: { o: ['#c9ec85', '#839740'], t: ['#800c53', '#ab1f65', '#38002c'] },
    c1: { o: ['#8b72de', '#663b93'], t: ['#158968', '#2c5b6d'] },
    farmer: { o: ['#ffae70', '#ffee83', '#ab5130', '#d87644', '#7d3833'], t: ['#21181b', '#1b1f21', '#1a1a22'] },
    c4: { o: ['^#663b93', '^#38002c', '#8b72de'], t: ['#ffda45', '#f4b03c'] },
    c12: { o: ['#f4b03c', '#ffda45'], t: ['#37446e', '#566a89', '#8babbf'] },
    fixer: { o: ['#612721', '#2d1b1e', '#673931', '#221c1a', '#171819', '#14121d'], t: ['#73172d', '#b4202a'] },
    courier: { o: ['#cbc6c1', '#464762'], t: ['#14121d', '#242234'] },
    marauder: { o: ['^#141013', '^#322b28'], t: ['#73172d', '#3b1725'] },
    biker: { o: ['#e6336a', '#ab1f65', '^#663b93'], t: ['#222a5c', '#158968', '#2c5b6d'] },
    ranger: { o: ['#277b49', '#125b2a'], t: ['#dc55dc', '#ae33b2'] },   // green tunic; trim = the magenta scarf and blade
    punk: { o: ['#566a89', '#37446e'], t: ['#800c53', '#ab1f65'] },
    ember: { o: ['#71413b', '#422433', '#5b3138'], t: ['#4a5462', '#242234'] },
    boss: { o: ['#4f342f', '#2d1b1e', '#0e0c0c', '#060608'], t: ['#73172d', '#3b1725'] },
    paladin: { o: ['#2b488d', '#042656'], t: ['#9c0000', '#69001a'] },
    warrior: { o: ['#560b28', '#320632'], t: ['#7e8e93', '#3f4b4e', '#c3cbdb'] },
    hooded: { o: ['#586335', '#333c24', '#2c3b39'], t: ['#452a1b', '#573523'] },
    ronin: { o: ['#232774', '#333892', '#1f0d60', '#000334'], t: ['#a11324', '#881422', '#cd2c3f'] },
    leafranger: { o: ['#044c4c', '#04303e'], t: ['#1a7546'] },
    reaper: { o: ['#922b2b', '#561d1d', '#962f30', '#5c2324', '#8c2626'], t: ['#595757', '#807b7a', '#323232'] },
    blaze: { o: ['#2f5b86', '#253266', '#376b9c', '#58a6d6', '#4cb3cc'], t: ['#fe5ff6', '#a14bfb'] },
    huntress: { o: ['#595818', '#554d20', '#716f17', '#7e7d4b', '#625b3e', '#52523a'], t: ['#18161d', '#26241c'] },
    duelist: { o: ['#ce1d39', '#8d0a37'], t: ['#784046', '#481e26', '#491613'] },
    demonblade: { o: ['#172038'], t: ['#d6455e', '#ff4d67', '#ff8d9e'] },   // a shadow with no skin: Outfit dyes the cloak, Trim the blade (and its eyes)
    c5: { o: ['#8babbf', '#566a89'], t: ['#222a5c', '#1f1faa', '#3368dc', '#3dabea'] },
    storm: { o: ['#71413b', '#3b2027', '#422433', '#6f403a'], t: ['#73172d', '#460414', '#ad2f45', '#ab2f45', '#a92f45', '#72172d'] },
    cyborg: { o: ['#8babbf', '#566a89'], t: ['#222a5c', '#38002c'] },
    satyress: { o: ['#eae0dd', '#d4b8b8'], t: ['#3b1725', '#14121d'] },
    archer: { o: ['#333c24', '#61683a', '#939446'], t: ['#8c5b3e', '#612721'] },
    knight: { o: ['#322f35', '#33272a', '#171819'], t: ['#323232', '#171516'] },
    c9: { o: ['#ffda45', '#f4b03c'], t: ['#3dabea', '#5becf1', '#3368dc'] },
    lancer: { o: ['#b05b2c', '#612721', '#e88a36', '#724b2c'], t: ['#282c3c', '#485262', '#88a3bc'] },
    c2: { o: ['#a36d3e', '#683c34'], t: ['#222a5c', '#37446e'] },
    monk: { o: ['#0e0f13', '#1e1f24', '#1a1a22', '#09070a'], t: ['#ab5130', '#7d3833', '#cf752b', '#f0b541'] },
    outrider: { o: ['#221c1a', '#333941'], t: ['#8e5252', '#422433'] },
    c6: { o: ['#cce2e1', '#ffffff'], t: ['#ff8142', '#f4b03c', '#ffda45'] },
    satyr: { o: ['#73172d', '#3b1725', '#422433'], t: ['#d6a851'] },
    adventurer: { o: ['^#2f4526', '^#4e6b35'], t: ['#7d9a4c', '#4f6a2f'] },   // 3.10.3: a fantasy scout's green cloak-coat and hood (tools/make_adventurer.py)
    goblin: { o: ['#884931', '#6a331e', '#3f1c0e'], t: ['#41424a', '#28292d'] },
    mushroom: { o: ['#612128', '#341014'] },
    skeleton: { o: ['#633b13', '#41280f', '#583b1e', '#4f3112'], t: ['^#6a6a67'] },
    flyeye: { o: ['#46301e', '#734f31'] },
    tank1: { o: ['#3a3836', '#868273', '#c7c7b0', '#e6e6d4'], t: ['#833c22', '#481a13'] },
    tank2: { o: ['#4b495e', '#88919d', '#cad5d7', '#e5f0f1'], t: ['#934325', '#77291c'] },
    bandit: { o: ['#e0e4cc', '#cdd6b0', '#e5e8cf'], t: ['#82553a', '#9f663d', '#724b36', '#94603c'] },
    banditchief: { o: ['#45576c', '#384c67', '#506882', '#2d4362'], t: ['#82553a', '#724b36', '#9f663d'] },
    manatarms: { o: ['#232428', '#1b1c20'], t: ['#652207', '#531a03'] },
    arcanist: { o: ['#6e49cd', '#251e53', '#472899', '#976eff', '#3f367a', '#3b3377'], t: ['#99369e', '#6f1f73'] },
    bladedancer: { o: ['#34374c', '#334f6c'], t: ['#242f21', '#1b392b'] },
    warlock: { o: ['#312841', '#3f3a57', '#5a4772'], t: ['#cd7a26', '#ba5d22', '#d1a22a'] },
  };
  D.dyeById = Object.fromEntries(D.DYES.map((d) => [d.id, d]));
  // 3.10.13: any color from the color wheel is saved as its own '#rrggbb' in place of a preset id
  D.isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  D.dyeOf = (v) => D.dyeById[v] || (D.isHex(v) ? { id: v.toLowerCase(), name: 'Custom', hex: v.toLowerCase() } : null);
  D.toneOf = (v) => {   // a skin tone: a preset, or a custom light color with two darker steps for its shading
    const t = D.SKIN_TONES.find((x) => x.id === v); if (t || !D.isHex(v)) return t || null;
    const n = parseInt(v.slice(1), 16), step = (f) => '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(c * f).toString(16).padStart(2, '0')).join('');
    return { id: v.toLowerCase(), name: 'Custom', ramp: [step(0.66), step(0.84), v.toLowerCase()] };
  };


  // ---------- Battle gear ----------
  // power: damage multiplier on your attack. cd: turns before it can be thrown again.
  // ---------- Special attacks: one per starter class, chosen at sign-up; unlock at level 10 ----------
  // The gauge fills as you attack (Strike +25, Throw / Cast +30); when it's full the Special button lights up.
  D.SPECIAL_LEVEL = 10;
  // Skin tone and outfit colors can be changed from the start (Profile → Overview → Loadout → Colors); there is no level gate.
  D.SPECIAL_CHARGE = { strike: 25, throw: 30 };
  D.SPECIALS = {
    nova: { id: 'nova', name: 'Arcane Nova', cls: 'Wandering Mage', fx: 'sa_nova', sfx: 'special_nova',
      desc: 'A big arcane blast that stuns the creature for 3 turns. Grows with your level.' },
    drain: { id: 'drain', name: 'Life Drain', cls: 'Healer', fx: 'sa_drain', sfx: 'special_drain',
      desc: 'Drains the creature for 3 turns and heals you, 50% more while your HP is low.' },
    raid: { id: 'raid', name: 'Scavenger’s Raid', cls: 'Scavenger', fx: 'sa_raid', sfx: 'special_raid',
      desc: 'A heavy strike that steals a potion you can use right away. Grows with your level.' },
  };
  D.STARTER_SPECIAL = { wanderer: 'nova', kunoichi: 'drain', scavenger: 'raid' };
  // sign-up screen: the order the three starters are shown in, and the skin tone each one starts with (the player can still pick any tone)
  D.STARTER_ORDER = ['scavenger', 'kunoichi', 'wanderer'];
  D.STARTER_SKIN = { scavenger: 'tan', kunoichi: 'frost', wanderer: 'deep' };
  // what a Scavenger's Raid can snatch, by world tier (later worlds carry better loot)
  D.RAID_LOOT = [['tonic', 'tonic', 'iron'], ['tonic', 'iron', 'fury'], ['iron', 'fury', 'elixir'], ['fury', 'elixir', 'elixir']];

  // ---------- Magic items (Shop → Ranged & Magic) ----------
  // Bought once and kept forever (nothing runs out). Two kinds:
  //  battle: used from the Magic button in battle. Each works once per battle, at most one per turn, and doesn't
  //          use your turn. fx = what it does (handled in 05b-battle.js); tag = the short line on its button.
  //  charm:  worn. Up to D.CHARM_SLOTS at once; each gives a passive perk (see G.perk in 05-game.js).
  const B = (id, name, lvl, cost, fx, tag, desc) => ({ id, name, kind: 'battle', fx, tag, desc, req: { cost, level: lvl } });
  const C = (id, name, lvl, cost, perk, tag, desc) => ({ id, name, kind: 'charm', perk, tag, desc, req: { cost, level: lvl } });
  D.MAGIC = [
    // ---- battle magic
    B('windboots', 'Wind Boots', 4, 700, { type: 'recharge' }, 'Weapon ready now', 'Your ranged weapon recharges instantly.'),
    B('chalice', 'Chalice of Vigor', 4, 750, { type: 'heal', amount: 0.3 }, '+30% HP', 'Restores 30% of your HP.'),
    B('venom', 'Venom Crystal', 5, 900, { type: 'status', effect: 'poison', turns: 3 }, 'Poison 3 turns', 'Poisons the creature for 3 turns.'),
    B('guardrune', 'Guard Rune', 6, 950, { type: 'guardfill', turns: 3 }, 'On guard, 3 turns', 'For 3 turns you stay on guard even while you attack: every hit is blocked as if you had defended.'),
    // shield magic: makes Defend stronger
    B('tempered', 'Tempered Ward', 9, 1400, { type: 'harden', turns: 3 }, 'Hard block, 3 turns', 'For 3 turns, Defend blocks 95% of every hit and doesn’t drain your shield gauge.'),
    B('thornwall', 'Thorned Bulwark', 13, 2300, { type: 'spikes', turns: 3, power: 0.6 }, 'Spiked shield, 3 turns', 'For 3 turns, 60% of every hit you block is thrown back at the creature.'),
    B('stoneskin', 'Stoneskin Rune', 7, 1100, { type: 'guard', turns: 4, factor: 0.65 }, '−35% damage, 4 turns', 'You take 35% less damage for 4 turns.'),
    B('holyrelic', 'Holy Relic', 8, 1250, { type: 'cleanse', amount: 0.15 }, 'Cure + 15% HP', 'Cures poison, burn, weakness and stun, and restores 15% HP.'),
    B('stormorb', 'Storm Orb', 8, 1350, { type: 'blast', power: 0.15 }, '15% of its HP', 'A lightning blast for 15% of the creature’s max HP. Ignores guards.'),
    B('emberfist', 'Ember Gauntlet', 9, 1500, { type: 'fury', turns: 3, mult: 1.35 }, '+35% damage, 3 turns', 'Your attacks do 35% more damage for 3 turns.'),
    B('flamescroll', 'Scroll of Flame', 10, 1700, { type: 'status', effect: 'burn', turns: 3 }, 'Burn 3 turns', 'Sets the creature burning for 3 turns.'),
    B('frostshard', 'Frost Shard', 11, 1900, { type: 'status', effect: 'freeze', turns: 1 }, 'Freeze 1 turn', 'Freezes the creature: it loses its next turn.'),
    B('aegis', 'Aegis Shard', 12, 2200, { type: 'guard', turns: 3, factor: 0.5 }, '−50% damage, 3 turns', 'You take half damage for 3 turns.'),
    B('hexskull', 'Hex Skull', 13, 2400, { type: 'status', effect: 'weaken', turns: 3 }, 'Weaken 3 turns', 'Curses the creature: its attacks do 40% less for 3 turns.'),
    B('bloodcrystal', 'Ruby Crystal', 14, 2600, { type: 'status', effect: 'bleed', turns: 4 }, 'Curse 4 turns', 'Curses the creature for 4 turns.'),
    B('genie', 'Genie Lamp', 15, 3200, { type: 'special' }, 'Special ready', 'Fills your special attack gauge (from level 10).'),
    B('breakrune', 'Rune of Breaking', 16, 3400, { type: 'break', turns: 3 }, 'Break its guard', 'Shatters the creature’s ward or stance; it takes 25% more damage for 3 turns.'),
    B('goldkey', 'Golden Key', 17, 3000, { type: 'escape' }, 'Escape, guaranteed', 'Unlocks a way out: you leave any battle, even a boss fight.'),
    B('mirror', 'Mirror Charm', 18, 3600, { type: 'reflect' }, 'Reflect next hit', 'Throws half of the next hit you take back at the creature.'),
    B('seer', 'Seer’s Crystal Ball', 19, 3800, { type: 'seer' }, 'Cancel its special', 'Sees what’s coming: cancels a special the creature is charging and stuns it for a turn.'),
    B('starfall', 'Starfall Shard', 20, 4400, { type: 'blast', power: 0.07, hits: 3 }, '3 × 7% of its HP', 'Three falling stars, each for 7% of the creature’s max HP. Ignores guards.'),
    B('book', 'Book of Magic', 20, 2500, { type: 'book' }, '+40% magic damage', 'Spells, staves and special attacks do 40% more damage for 3 to 5 turns (longer at higher levels).'),
    B('heartstone', 'Heartstone', 22, 4200, { type: 'heal', amount: 0.5 }, '+50% HP', 'Restores 50% of your HP.'),
    B('shadowcloak', 'Shadow Cloak', 24, 5000, { type: 'dodge', n: 1 }, 'Dodge next attack', 'You melt into shadow and dodge the creature’s next attack.'),
    B('vampgem', 'Vampire Gem', 26, 5600, { type: 'drain', power: 0.12 }, 'Steal 12% of its HP', 'Drains 12% of the creature’s max HP and heals you by the same amount.'),
    B('sunorb', 'Sun Orb', 28, 6000, { type: 'blast', power: 0.25 }, '25% of its HP', 'A blazing blast for 25% of the creature’s max HP. Ignores guards.'),
    B('furyrune', 'Rune of Fury', 30, 6500, { type: 'fury', turns: 3, mult: 1.6 }, '+60% damage, 3 turns', 'Your attacks do 60% more damage for 3 turns.'),
    B('sparkwand', 'Spark Wand', 32, 7000, { type: 'blast', power: 0.1, stun: 1 }, '10% + stun', 'A crackling bolt for 10% of the creature’s max HP that stuns it for a turn.'),
    B('thunderrune', 'Thunder Rune', 35, 8000, { type: 'status', effect: 'stun', turns: 2 }, 'Stun 2 turns', 'A thunderclap stuns the creature for 2 turns.'),
    B('phoenix', 'Phoenix Feather', 45, 12000, { type: 'heal', amount: 1 }, 'Full heal', 'Restores all of your HP.'),
    B('ring', 'Illusion Ring', 50, 7500, { type: 'ring' }, 'A copy of you, 3 turns', 'Conjures a copy of your walker for 3 turns. The creature attacks the copy instead of you, and the copy strikes alongside you.'),
    B('crown', 'Crown of Valor', 50, 14000, { type: 'valor', turns: 4 }, '+25% dmg, −25% taken', 'For 4 turns your attacks do 25% more and you take 25% less.'),
    B('clover', 'Lucky Clover', 60, 10000, { type: 'clover' }, 'Two lucky turns', 'Choose: your next two attacks strike twice, or you dodge the creature’s next two attacks.'),
    B('dragonheart', 'Dragon Heart', 60, 20000, { type: 'dragon', amount: 0.4, turns: 3, mult: 1.4 }, '+40% HP, +40% damage', 'Restores 40% HP and your attacks do 40% more for 3 turns.'),
    // ---- level 79: the Last Road set (see also Dawnbreaker, the Starfall Bow, the Aegis of the Last Road and Ambrosia)
    B('worldbreaker', 'Worldbreaker Rune', 79, 26000, { type: 'blast', power: 0.18, hits: 2, stun: 1 }, '2 × 18% of its HP + stun', 'Cracks the ground twice, for 18% of the creature’s max HP each time, and stuns it for a turn. Ignores guards.'),
    // ---- charms (worn)
    C('horseshoe', 'Lucky Horseshoe', 5, 900, 'crit', '+8% crit chance', 'Your strikes and throws have an extra 8% chance to land a critical hit.'),
    C('backpack', 'Explorer’s Backpack', 6, 900, 'loot', 'More loot', 'Battle wins pay 50% more coins, potions drop twice as often, and eggs drop more often.'),
    C('lantern', 'Wayfinder’s Lantern', 7, 1400, 'finds', 'More artifacts', 'Hidden artifacts turn up 50% more often on the road.'),
    C('purse', 'Merchant’s Purse', 8, 1600, 'coins', '+20% battle coins', 'Battle wins pay 20% more coins.'),
    C('fleetboots', 'Fleet Boots', 9, 1800, 'flee', 'Always escape', 'Run away always works against creatures, and works more often against guardians and bosses.'),
    C('vitality', 'Amulet of Vitality', 10, 2500, 'hp', '+10% max HP', 'Raises your max HP by 10%.'),
    C('nestpearl', 'Nest Pearl', 11, 2000, 'eggs', 'More eggs', 'Creatures you beat drop an egg 10% more often.'),
    C('might', 'Ring of Might', 12, 3000, 'dmg', '+8% damage', 'All your attacks do 8% more damage.'),
    C('alchemist', 'Alchemist’s Orb', 13, 2600, 'potions', 'Potions +25%', 'Healing potions and food heal 25% more.'),
    C('warding', 'Ring of Warding', 14, 3200, 'armor', '−8% damage taken', 'You take 8% less damage from every hit.'),
    C('bulwark', 'Bulwark Sigil', 15, 3000, 'guard', 'Riposte after Defend', 'After you defend, your next attack does 30% more damage.'),
    C('tower', 'Tower Sigil', 11, 2400, 'guardmax', '+10% block', 'You block 10% more of every hit when you defend, in every battle.'),
    C('archat', 'Arcane Hat', 16, 3500, 'charge', 'Special charges +30%', 'Your special attack gauge fills 30% faster.'),
    C('soulgem', 'Soul Gem', 18, 3800, 'firsthit', 'First hit halved', 'The first hit you take in each battle does half damage.'),
    C('druidtoken', 'Druid’s Token', 19, 3600, 'druid', 'Druid pays +30%', 'The Druid’s Knowledge Challenge pays 30% more XP and coins.'),
    C('beastbond', 'Beast Bond Amulet', 20, 4200, 'pet', 'Pet guards +10%', 'Your pet takes 10% more of each hit for you.'),
    C('thornweave', 'Thornweave Necklace', 22, 4800, 'thorns', 'Hit back 10%', 'Creatures that hit you take 10% of the damage back.'),
    C('codex', 'Scholar’s Codex', 25, 6000, 'xp', '+15% battle XP', 'Battle wins give 15% more XP.'),
    C('renewal', 'Pendant of Renewal', 28, 6200, 'regen', 'Heal 3% a turn', 'You recover 3% of your HP at the end of every turn in battle.'),
    C('voidring', 'Void Ring', 30, 7500, 'pierce', '30% of hits pierce', '30% of your hits ignore wards, stances and shadow.'),
    C('focus', 'Circlet of Focus', 32, 8000, 'cooldown', 'Recharge −1 turn', 'Your ranged weapon recharges one turn faster.'),
    C('hunter', 'Hunter’s Ring', 35, 9000, 'hunter', '+15% vs bosses', 'Your attacks do 15% more to guardians and bosses.'),
    C('precision', 'Ring of Precision', 38, 10000, 'critdmg', 'Crits +50%', 'Your critical hits do 50% more damage.'),
    C('emberheart', 'Ember Heart', 40, 12000, 'revive', 'Survive one KO', 'Once per battle, a knockout leaves you standing at 1 HP instead.'),
    C('longwalk', 'Crown of the Long Walk', 79, 28000, 'apex', '+12% damage, −12% taken', 'Worn by walkers who reached the end of the road: your attacks do 12% more and every hit you take does 12% less.'),
  ];
  D.CHARM_SLOTS = 3;
  D.magicById = Object.fromEntries(D.MAGIC.map((m) => [m.id, m]));
  D.BOOK_BONUS = 0.4;

  D.WEAPONS = [
    { id: 'star', name: 'Throwing Star', power: 1.25, cd: 1, effect: 'none', desc: 'Reliable and quick. Ready every other turn.', req: { starter: true } },
    { id: 'leaf', name: 'Poison Leaf', power: 0.9, cd: 2, effect: 'poison', desc: 'Poisons the target for 3 turns.', req: { cost: 250, level: 2 } },
    { id: 'fireball', name: 'Fireball', power: 1.45, cd: 2, effect: 'burn', desc: 'Big hit that leaves a 2-turn burn.', req: { cost: 400, level: 4 } },
    { id: 'spark', name: 'Spark Bomb', power: 1.3, cd: 2, effect: 'crit', desc: '40% chance of a critical double hit.', req: { cost: 500, level: 5 } },
    { id: 'freeze', name: 'Frost Lash', power: 1.1, cd: 2, effect: 'freeze', desc: '50% chance to freeze the target for a turn.', req: { cost: 650, level: 6 } },
    { id: 'windblade', name: 'Wind Blade', power: 1.35, cd: 2, effect: 'pierce', desc: 'A crescent of wind that slices straight through braces and wards.', req: { cost: 900, level: 8 } },
    { id: 'prickler', name: 'Prickler', power: 0.6, cd: 2, effect: 'multi', desc: 'Bursts into three hits.', req: { cost: 800, level: 8 } },
    { id: 'ghost', name: 'Dread Ghost', power: 1.0, cd: 3, effect: 'weaken', desc: 'Cuts the target’s attack by 40% for 3 turns.', req: { cost: 1000, level: 9 } },
    { id: 'mirror', name: 'Mirror Orb', power: 1.0, cd: 3, effect: 'reflect', desc: 'Throws back half of the next hit you take.', req: { cost: 1200, level: 10 } },
    { id: 'asteroid', name: 'Asteroid', power: 2.1, cd: 3, effect: 'none', desc: 'Huge damage. Slow to recover.', req: { cost: 1500, level: 12 } },
    { id: 'blueflame', name: 'Blue Flame', power: 1.7, cd: 3, effect: 'burn', desc: 'Searing hit with a lasting burn.', req: { cost: 2000, level: 14 } },
    { id: 'benny', name: 'Halo Ring', power: 1.3, cd: 2, effect: 'drain', desc: 'Heals you for half the damage dealt.', req: { bosses: 3 }, legendary: true },
    { id: 'luna', name: 'Crescent Moon', power: 1.6, cd: 3, effect: 'freezeAll', desc: 'Always freezes the target for a turn.', req: { bosses: 6 }, legendary: true },
    { id: 'nova', name: 'Nova Core', power: 2.4, cd: 3, effect: 'burn', desc: 'The strongest throw in the wasteland.', req: { bosses: 10 }, legendary: true },
  ];
  // the throws above: ranged slot, thrown with an arc
  D.WEAPONS.forEach((w) => { w.slot = 'ranged'; w.type = 'throw'; });

  // Every weapon sits in one of three loadout slots:
  //   melee  — used by Strike; drawn in your walker's hand during the attack animation
  //   ranged — used by Throw / Shoot / Cast; recharges for `cd` turns
  //   shield — makes Defend stronger and blocks some of every hit (armor)
  // chance = how often the effect triggers (1 = always).
  const M = (id, name, type, power, effect, chance, desc, req, extra) => ({ id, name, slot: 'melee', type, power, effect, chance, desc, req, icon: 'wi/' + id + '.png', ...(extra || {}) });
  const R = (id, name, type, power, cd, effect, desc, req, extra) => ({ id, name, slot: 'ranged', type, power, cd, effect, desc, req, icon: type === 'spell' ? null : 'wi/' + id + '.png', ...(extra || {}) });
  const SH = (id, name, armor, block, extra, desc, req) => ({ id, name, slot: 'shield', type: 'shield', armor, block, ...extra, desc, req, icon: 'wi/' + id + '.png' });
  D.WEAPONS.push(
    // ---- melee: swords (balanced, crits)
    M('sw_rusty', 'Rusty Sword', 'sword', 1.0, 'crit', 0.1, 'A plain blade. Strike always works.', { starter: true }),
    M('sw_knight', 'Knight Sword', 'sword', 1.15, 'crit', 0.2, '20% chance to land a critical hit.', { cost: 300, level: 3 }),
    M('sw_bone', 'Bone Scimitar', 'sword', 1.1, 'lifesteal', 0.25, 'Heals you for a quarter of the damage dealt.', { cost: 650, level: 7 }),
    M('sw_gold', 'Golden Guard', 'sword', 1.3, 'crit', 0.25, '25% critical chance. A blade worth its weight.', { cost: 900, level: 10 }),
    M('sw_cleaver', 'War Cleaver', 'sword', 1.4, 'sunder', 0.35, '35% chance to sunder: the target takes 25% more damage for 2 turns.', { cost: 1300, level: 14 }),
    M('sw_crystal', 'Crystal Blade', 'sword', 1.35, 'freeze', 0.2, '20% chance to freeze the target for a turn.', { cost: 1700, level: 18 }),
    M('sw_banded', 'Banded Sword', 'sword', 1.5, 'crit', 0.3, '30% critical chance, and crits hit 1.8x.', { cost: 2300, level: 23 }, { critMult: 1.8 }),
    M('sw_crimson', 'Crimson Blade', 'sword', 1.6, 'bleed', 0.5, 'Half of its hits curse the target for 3 turns.', { cost: 3000, level: 28 }),
    M('sw_verdant', 'Verdant Greatsword', 'sword', 1.9, 'lifesteal', 0.4, 'Legendary. Heals you for 40% of the damage dealt.', { bosses: 8 }, { legendary: true }),
    // daggers (two quick stabs)
    M('dg_hunter', 'Hunting Knife', 'dagger', 0.7, 'double', 1, 'Strikes twice every turn.', { cost: 200, level: 2 }),
    M('dg_sickle', 'Field Sickle', 'dagger', 0.75, 'bleed', 0.4, 'Strikes twice. 40% chance to curse.', { cost: 600, level: 6 }),
    M('dg_viper', 'Viper Fang', 'dagger', 0.8, 'poison', 0.5, 'Strikes twice. 50% chance to poison.', { cost: 1100, level: 12 }),
    M('dg_kama', 'Golden Kama', 'dagger', 0.95, 'crit', 0.3, 'Strikes twice, each with a 30% critical chance.', { cost: 2000, level: 21 }),
    // axes (heavy, break armor)
    M('ax_hatchet', 'Hatchet', 'axe', 1.2, 'sunder', 0.25, 'Heavy chop. 25% chance to sunder (+25% damage taken).', { cost: 250, level: 3 }),
    M('ax_bearded', 'Bearded Axe', 'axe', 1.35, 'sunder', 0.35, 'Sunders 35% of the time.', { cost: 700, level: 8 }),
    M('ax_woods', 'Woodsman Axe', 'axe', 1.45, 'bleed', 0.35, 'Heavy swings: 35% chance to curse.', { cost: 1200, level: 13 }),
    M('ax_double', 'Double Axe', 'axe', 1.6, 'sunder', 0.5, 'Sunders half the time.', { cost: 1800, level: 19 }),
    M('ax_tide', 'Tide Axe', 'axe', 1.65, 'freeze', 0.25, '25% chance to freeze solid.', { cost: 2500, level: 25 }),
    M('ax_night', 'Night Axe', 'axe', 1.75, 'weaken', 0.5, 'Half its hits cut the target’s attack by 40%.', { cost: 3200, level: 31 }),
    M('ax_crown', 'Crowned Axe', 'axe', 2.1, 'sunder', 0.7, 'Legendary. Sunders 70% of the time.', { bosses: 12 }, { legendary: true }),
    // maces (stun)
    M('mc_club', 'Wooden Club', 'mace', 1.1, 'stun', 0.15, '15% chance to stun: the target loses its next turn.', { cost: 150, level: 2 }),
    M('mc_iron', 'Iron Cudgel', 'mace', 1.25, 'stun', 0.22, '22% chance to stun.', { cost: 550, level: 6 }),
    M('mc_sun', 'Sun Mace', 'mace', 1.4, 'burn', 0.45, '45% chance to set the target burning.', { cost: 1400, level: 15 }),
    M('mc_emerald', 'Emerald Star', 'mace', 1.5, 'stun', 0.3, '30% chance to stun. Breaks guards and wards.', { cost: 2100, level: 22 }, { pierce: true }),
    M('mc_venom', 'Venom Flail', 'mace', 1.55, 'poison', 0.55, '55% chance to poison.', { cost: 2700, level: 27 }),
    M('mc_arcane', 'Arcane Bat', 'mace', 1.7, 'stun', 0.35, '35% stun, and every hit drains 15% back as HP.', { cost: 3600, level: 35 }, { drain: 0.15 }),
    // spears (reach: pierce guards, strong first hit)
    M('sp_wood', 'Wooden Spear', 'spear', 1.05, 'first', 1, 'Pierces guards. The first strike of a fight hits 1.5x.', { cost: 200, level: 2 }, { pierce: true }),
    M('sp_pike', 'Iron Pike', 'spear', 1.25, 'first', 1, 'Pierces guards. First strike 1.5x.', { cost: 800, level: 9 }, { pierce: true }),
    M('sp_jade', 'Jade Spear', 'spear', 1.4, 'poison', 0.4, 'Pierces guards. 40% chance to poison.', { cost: 1500, level: 16 }, { pierce: true }),
    M('sp_trident', 'Trident', 'spear', 1.1, 'triple', 1, 'Three prongs: hits three times.', { cost: 2400, level: 24 }, { pierce: true }),
    M('sp_scythe', 'Reaper Scythe', 'spear', 1.5, 'execute', 1, 'Hits twice as hard against targets below 30% HP.', { cost: 3300, level: 33 }),
    M('sp_lance', 'Golden Lance', 'spear', 1.9, 'first', 1, 'Legendary. Pierces guards; first strike 1.5x.', { bosses: 15 }, { pierce: true, legendary: true }),
    // staves (magic in a stick)
    M('st_oak', 'Oak Staff', 'staff', 1.0, 'heal', 1, 'Each strike also heals you 5% HP.', { cost: 350, level: 4 }, { healPct: 0.05 }),
    M('st_moss', 'Moss Staff', 'staff', 1.15, 'poison', 0.45, '45% chance to poison.', { cost: 900, level: 11 }),
    M('st_ember', 'Ember Wand', 'staff', 1.3, 'burn', 0.5, '50% chance to set the target burning.', { cost: 1400, level: 17 }),
    M('st_frost', 'Frost Staff', 'staff', 1.3, 'freeze', 0.3, '30% chance to freeze.', { cost: 1900, level: 20 }),
    M('st_druid', 'Druid Staff', 'staff', 1.35, 'heal', 1, 'Each strike heals you 8% HP.', { cost: 2600, level: 26 }, { healPct: 0.08 }),
    M('st_sky', 'Sky Staff', 'staff', 1.5, 'weaken', 0.5, '50% chance to weaken the target.', { cost: 3000, level: 30 }),
    M('st_ancient', 'Ancient Staff', 'staff', 1.6, 'lifesteal', 0.35, 'Steals 35% of the damage as HP.', { cost: 3800, level: 36 }),
    M('st_sorcer', 'Sorcerer Staff', 'staff', 1.7, 'burn', 0.7, '70% chance to burn.', { cost: 4500, level: 41 }),
    M('st_void', 'Void Wand', 'staff', 2.0, 'weaken', 0.7, 'Legendary. Weakens the target 70% of the time.', { bosses: 18 }, { legendary: true }),
    // the Last Road set (level 79): the strongest gear you can buy
    M('sw_dawn', 'Dawnbreaker', 'sword', 2.3, 'crit', 0.35, 'Pierces guards. 35% critical chance, and crits hit 2x.', { cost: 30000, level: 79 }, { pierce: true, critMult: 2 }),

    // ---- ranged: throwing knives (spin through the air)
    R('kn_kunai', 'Kunai', 'knife', 1.05, 1, 'crit', '30% critical chance. Ready every other turn.', { cost: 300, level: 3 }, { chance: 0.3 }),
    R('kn_red', 'Red Kunai', 'knife', 1.2, 1, 'bleed', 'Curses the target for 3 turns.', { cost: 900, level: 11 }),
    R('kn_jade', 'Jade Kunai', 'knife', 1.25, 1, 'poison', 'Poisons the target.', { cost: 1600, level: 18 }),
    R('kn_trident', 'Trident Dart', 'knife', 0.7, 1, 'multi', 'Three darts in one throw.', { cost: 2600, level: 26 }),
    // thrown gear (spins through the air like the knives)
    R('ww_lasso', 'Lasso', 'knife', 0.8, 2, 'freeze', '50% chance to rope the target so it loses its turn.', { cost: 600, level: 5 }, { chance: 0.5 }),
    R('ww_bomb', 'Cherry Bomb', 'knife', 1.4, 2, 'burn', 'Bursts and leaves a burn for 2 turns.', { cost: 700, level: 6 }),
    R('ww_axe', 'Throwing Axe', 'knife', 1.35, 2, 'bleed', 'Curses the target for 3 turns.', { cost: 850, level: 7 }),
    R('ww_cannon', 'Cannonball', 'knife', 1.9, 3, 'sunder', 'Heavy. Breaks the target’s guard: +25% damage taken.', { cost: 1300, level: 9 }),
    R('ww_web', 'Web Snare', 'knife', 0.6, 2, 'weaken', 'Tangles the target: its attack drops 40% for 3 turns.', { cost: 1500, level: 10 }),
    // firearms (a bullet flies straight)
    R('ww_pistol', 'Flintlock Pistol', 'gun', 1.6, 2, 'pierce', 'A shot that goes straight through guards and wards.', { cost: 1800, level: 11 }),
    // bows (arrows fly straight)
    R('bw_short', 'Short Bow', 'bow', 1.3, 2, 'pierce', 'Arrows pierce guards and wards.', { cost: 450, level: 5 }),
    R('bw_recurve', 'Recurve Bow', 'bow', 1.45, 2, 'bleed', 'Arrows carry a curse.', { cost: 1000, level: 12 }),
    R('bw_hunter', 'Hunter Bow', 'bow', 0.65, 2, 'multi', 'Volley: three arrows at once.', { cost: 1700, level: 19 }),
    R('bw_bone', 'Bone Bow', 'bow', 1.6, 2, 'drain', 'Heals you for half the damage.', { cost: 2500, level: 27 }),
    R('bw_eagle', 'Eagle Bow', 'bow', 2.0, 3, 'crit', '40% chance of a critical double hit.', { cost: 3500, level: 34 }, { chance: 0.4 }),
    R('bw_gold', 'Golden Bow', 'bow', 0.95, 2, 'multi', 'Legendary volley of three piercing arrows.', { bosses: 14 }, { pierce: true, legendary: true }),
    R('bw_star', 'Starfall Bow', 'bow', 2.5, 2, 'crit', 'Arrows of starlight: pierce guards, 45% chance of a critical double hit, ready every other turn.', { cost: 32000, level: 79 }, { pierce: true, chance: 0.45 }),
  );
  // ---- ranged: the 12 magic projectiles (Weapons_2): orb / wave / javelin in four colours
  const SPELL_PAL = { gold: ['Sun', 'drain', 'Heals you for half the damage dealt.'], blue: ['Frost', 'freeze', '50% chance to freeze the target.'],
    violet: ['Void', 'weaken', 'Cuts the target’s attack by 40% for 3 turns.'], fire: ['Fire', 'burn', 'Leaves a burn for 2 turns.'] };
  const SPELL_SHAPE = { orb: ['Orb', 1.3, 2, ''], wave: ['Wave', 0.8, 2, 'Hits twice. '], javelin: ['Javelin', 1.9, 3, 'Pierces guards. '] };
  let si = 0;
  for (const shape of ['orb', 'wave', 'javelin']) for (const pal of ['gold', 'blue', 'violet', 'fire']) {
    const [pn, eff, edesc] = SPELL_PAL[pal], [sn, pow, cd, sdesc] = SPELL_SHAPE[shape], lvl = 6 + si * 3;
    D.WEAPONS.push(R('sp_' + shape + '_' + pal, pn + ' ' + sn, 'spell', pow, cd, eff, sdesc + edesc, { cost: 500 + si * 300, level: lvl },
      { fx: shape + '_' + pal, boom: 'boom_' + pal, hits: shape === 'wave' ? 2 : 1, pierce: shape === 'javelin', chance: eff === 'freeze' ? 0.5 : 1 }));
    si++;
  }
  // ---- shields: armor = share of every hit you shrug off; block = share of a hit you block when you defend
  D.WEAPONS.push(
    SH('sh_buckler', 'Round Buckler', 0.05, 0.65, {}, 'Blocks 65% of a hit when you defend. 5% armor.', { cost: 200, level: 2 }),
    SH('sh_heater', 'Heater Shield', 0.08, 0.7, {}, 'Blocks 70% of a hit when you defend. 8% armor.', { cost: 600, level: 6 }),
    SH('sh_spiked', 'Spiked Targe', 0.08, 0.7, { counter: 0.6 }, 'Blocks 70% when you defend, and hits back for 60% of your attack.', { cost: 1100, level: 11 }),
    SH('sh_steel', 'Steel Heart', 0.12, 0.75, {}, 'Blocks 75% of a hit when you defend. 12% armor.', { cost: 1600, level: 16 }),
    SH('sh_mirror', 'Mirror Buckler', 0.08, 0.7, { reflect: 0.5 }, 'Blocks 70% when you defend, and reverses half of what it blocks back at the attacker.', { cost: 2200, level: 21 }),
    SH('sh_crystal', 'Crystal Kite', 0.1, 0.75, { regen: 0.12 }, 'Blocks 87% when you defend (a crystal edge catches more).', { cost: 2800, level: 26 }),
    SH('sh_ruby', 'Ruby Crest', 0.14, 0.8, {}, 'Blocks 80% of a hit when you defend. 14% armor.', { cost: 3400, level: 31 }),
    SH('sh_gilded', 'Gilded Kite', 0.15, 0.8, { reflect: 0.35, counter: 0.4 }, 'Blocks 80% when you defend, reverses 35% and hits back.', { cost: 4200, level: 38 }),
    SH('sh_gold', 'Aegis of Kings', 0.2, 0.85, { reflect: 0.5, regen: 0.1, legendary: true }, 'Legendary. 20% armor, blocks 90% when you defend and reverses half.', { bosses: 16 }),
    SH('sh_last', 'Aegis of the Last Road', 0.24, 0.88, { reflect: 0.4, counter: 0.5, regen: 0.1 }, '24% armor, blocks 90% when you defend, reverses 40% and hits back.', { cost: 30000, level: 79 }),
  );
  // ---- belts (CraftPix belt icons): shields you wear at the waist. They are ordinary shields in the Defense
  // slot (you wear one at a time), but trade block for armor: a belt shaves a bit more off EVERY hit, and
  // blocks a bit less than a shield when you defend. 45 are bought one per level (1-45); 3 are legendary.
  const pc = (v) => Math.round(v * 100) + '%';
  const beltDesc = (flavor, x) => [flavor, x.reflect && 'Reverses ' + pc(x.reflect) + ' of what it absorbs back at the attacker.',
    x.counter && 'Hits back for ' + pc(x.counter) + ' of your attack whenever you defend against a hit.', x.regen && 'Blocks ' + pc(x.regen) + ' more when you defend.'].filter(Boolean).join(' ');
  const BELT = (id, name, armor, block, extra, flavor, req) => ({ id, name, slot: 'shield', type: 'shield', belt: true, armor, block, ...extra, desc: beltDesc(flavor, extra), req, icon: 'wi/' + id + '.png' });
  [
    ['bt_leather', 'Leather Belt', 'Plain cowhide with a brass buckle.'],
    ['bt_moss', 'Mossweave Belt', 'Woven from damp forest fibre.'],
    ['bt_rope', 'Rope Sash', 'Knotted hemp. Better than nothing.'],
    ['bt_wrap', 'Bandage Wrap', 'Strips of cloth wound tight around the waist.'],
    ['bt_studded', 'Studded Strap', 'Red leather with a row of rivets.'],
    ['bt_trav', 'Traveler’s Belt', 'Broken in over a thousand miles.'],
    ['bt_hide', 'Emberhide Belt', 'Scorched hide that never quite cools.'],
    ['bt_utility', 'Scout’s Utility Belt', 'Pouches for everything but potions.'],
    ['bt_pouch', 'Ranger’s Pouch Belt', 'A steel clasp over a pair of lucky pouches.'],
    ['bt_iron', 'Iron Link Belt', 'Riveted steel plates on dark leather.'],
    ['bt_brass', 'Brass Buckle Belt', 'A buckle polished bright enough to see your face in.'],
    ['bt_stud', 'Emberstud Belt', 'Hot orange studs that sting when struck.', { counter: 0.3 }],
    ['bt_hermit', 'Hermit’s Cord', 'A frayed cord with a long, swaying tail.'],
    ['bt_tassel', 'Tasseled Sash', 'Silk tassels hide the steel underneath.'],
    ['bt_sunfire', 'Sunfire Sash', 'Golden silk that glows warm at the knot.', { regen: 0.09 }],
    ['bt_bandolier', 'Crimson Bandolier', 'Rows of brass-capped loops on red leather.'],
    ['bt_verdant', 'Verdant Girdle', 'Green hide trimmed with a golden charm.'],
    ['bt_fringe', 'Gilded Fringe Sash', 'Gold fringe over a woven belt.'],
    ['bt_jade', 'Jadetail Sash', 'A jade-green tail trails behind you.'],
    ['bt_amethyst', 'Amethyst Sash', 'Violet gems on blood-red leather.'],
    ['bt_bluestone', 'Bluestone Belt', 'Steel plates set with pale blue stones.'],
    ['bt_wing', 'Wingguard Belt', 'Silver wings spread across a golden clasp.', { reflect: 0.25 }],
    ['bt_shadow', 'Shadowlink Belt', 'Black links that swallow the light.'],
    ['bt_ruby', 'Ruby Clasp Belt', 'A single ruby set in red leather.'],
    ['bt_amber', 'Amber Crest Belt', 'A golden crest on a dark band.'],
    ['bt_warlord', 'Warlord’s Girdle', 'Heavy red plates with a gold fastening.', { counter: 0.4 }],
    ['bt_jadewing', 'Jadewing Belt', 'Green plates curve around a glowing gem.', { regen: 0.1 }],
    ['bt_thorn', 'Thornvine Belt', 'Living vines that bristle when you are hit.', { counter: 0.45 }],
    ['bt_emerald', 'Emerald Chain Belt', 'A chain of old gold holding one emerald.'],
    ['bt_tidal', 'Tidal Belt', 'Deep blue plates with a pearl-white centre.'],
    ['bt_sapphire', 'Sapphire Girdle', 'A large sapphire between silver wings.'],
    ['bt_storm', 'Stormplate Belt', 'Steel and blue plates that crackle faintly.', { reflect: 0.3 }],
    ['bt_cinder', 'Cinderwing Belt', 'Red barbs flare out either side of a steel gem.'],
    ['bt_rubywing', 'Ruby Wing Girdle', 'Silver wings frame a blood-red crest.'],
    ['bt_bloodstone', 'Bloodstone Girdle', 'A great red stone in a gold setting.', { regen: 0.12 }],
    ['bt_aurum', 'Aurum Pendant Belt', 'A gold pendant swings from a dark band.'],
    ['bt_azure', 'Royal Azure Belt', 'Blue enamel with gold filigree.'],
    ['bt_violet', 'Violet Link Belt', 'Steel links joined by glowing violet thread.', { reflect: 0.35 }],
    ['bt_cross', 'Gilded Cross Belt', 'Silver bands cross over a golden jewel.'],
    ['bt_barbed', 'Barbed Crimson Belt', 'Red spikes that bite back.', { counter: 0.5 }],
    ['bt_sentinel', 'Sentinel Belt', 'Gold trim on black steel. Always on watch.'],
    ['bt_weave', 'Twilight Weave Belt', 'Purple cords braided around gold.'],
    ['bt_orchid', 'Orchid Girdle', 'Magenta enamel and pink crystal.', { reflect: 0.4 }],
    ['bt_nightwing', 'Nightwing Girdle', 'Bat wings of black silk that drink in damage.', { reflect: 0.3, regen: 0.12 }],
    ['bt_starlit', 'Starlit Girdle', 'A sapphire with golden strands hanging below.', { reflect: 0.4, regen: 0.1 }],
  ].forEach(([id, name, flavor, extra], i, all) => {
    const t = i / (all.length - 1), lvl = 1 + i;
    D.WEAPONS.push(BELT(id, name, +(0.05 + 0.13 * t).toFixed(2), +(0.6 + 0.14 * t).toFixed(2), extra || {}, flavor, { cost: Math.round(95 * lvl / 50) * 50, level: lvl }));
  });
  D.WEAPONS.push(   // legendary belts: earned by defeating world guardians, like the other legendary gear
    BELT('bt_phoenix', 'Phoenix Girdle', 0.16, 0.72, { counter: 0.5, regen: 0.14, legendary: true }, 'Legendary. Woven from flame that always comes back.', { bosses: 6 }),
    BELT('bt_frostwing', 'Frostwing Girdle', 0.18, 0.76, { reflect: 0.5, regen: 0.1, legendary: true }, 'Legendary. Icy wings fold around your waist.', { bosses: 12 }),
    BELT('bt_sovereign', 'Sovereign Girdle', 0.22, 0.8, { reflect: 0.5, counter: 0.5, regen: 0.12, legendary: true }, 'Legendary. Worn by those who beat every guardian.', { bosses: 18 }),
  );
  D.WEAPON_SLOTS = { melee: 'Melee', ranged: 'Ranged', shield: 'Defense' };
  D.weaponById = Object.fromEntries(D.WEAPONS.map((w) => [w.id, w]));
  // potions are consumables; kind 'heal' can also be drunk outside battle
  D.POTIONS = [
    { id: 'tonic', name: 'Small Tonic', kind: 'heal', amount: 0.35, cost: 60, pal: 'rose', desc: 'Restores 35% of your HP.', req: {}, base: true },
    { id: 'iron', name: 'Iron Brew', kind: 'guard', turns: 3, factor: 0.5, cost: 120, pal: 'ash', desc: 'Halves the damage you take for 3 turns.', req: { level: 3 }, base: true },
    { id: 'fury', name: 'Fury Draught', kind: 'fury', turns: 3, mult: 1.5, cost: 140, pal: 'brass', desc: '+50% damage for 3 turns.', req: { level: 5 }, base: true },
    { id: 'elixir', name: 'Grand Elixir', kind: 'heal', amount: 0.8, cost: 180, pal: 'cyan', desc: 'Restores 80% of your HP.', req: { level: 4 }, base: true },
    // brewed specials from the item pack
    { id: 'storm', name: 'Storm in a Bottle', kind: 'swift', amount: 0.2, cost: 160, pal: 'cyan', desc: 'Recharges your weapon instantly and restores 20% HP.', req: { level: 8 }, base: true },
    // shield potions (3.5.3): battle only, they make Defend stronger or repair the shield. They never restore HP.
    { id: 'polish', name: 'Shield Polish', kind: 'blockup', amount: 0.1, cost: 90, pal: 'cyan', desc: 'Shield only: refills 10% of your shield gauge, and you block 10% more when you defend for the rest of the battle. Doesn’t restore your HP.', req: { level: 3 }, base: true, shield: true },
    { id: 'smithoil', name: 'Smith’s Oil', kind: 'mend', amount: 30, cost: 150, pal: 'brass', desc: 'Shield only: repairs your shield or belt by 30% condition and refills 60% of its gauge, even when your guard is broken. Doesn’t restore your HP.', req: { level: 6 }, base: true, shield: true },
    { id: 'bulwarkbrew', name: 'Bulwark Brew', kind: 'blockup', amount: 0.2, cost: 240, pal: 'ash', desc: 'Shield only: refills 20% of your shield gauge, and you block 20% more when you defend for the rest of the battle. Doesn’t restore your HP.', req: { level: 12 }, base: true, shield: true },
    { id: 'cell', name: 'Ward Cell', kind: 'guard', turns: 4, factor: 0.4, cost: 210, pal: 'ash', desc: 'Cuts the damage you take by 60% for 4 turns.', req: { level: 10 }, base: true },
    { id: 'eye', name: 'Shadow Eye', kind: 'blast', power: 0.2, cost: 230, pal: 'violet', desc: 'Bursts for 20% of the enemy’s max HP.', req: { level: 12 }, base: true },
    { id: 'sundrop', name: 'Sundrop', kind: 'heal', amount: 1, cost: 320, pal: 'brass', desc: 'Restores all of your HP.', req: { level: 15 }, base: true },
    { id: 'firecrystal', name: 'Fire Crystal', kind: 'fury', turns: 3, mult: 1.75, cost: 360, pal: 'rose', desc: '+75% damage for 3 turns.', req: { level: 18 }, base: true },
    { id: 'ambrosia', name: 'Ambrosia', kind: 'heal', amount: 1, guardTurns: 3, guardF: 0.5, cost: 900, pal: 'cyan', desc: 'Restores all of your HP, and in battle halves the damage you take for 3 turns.', req: { level: 79 }, base: true },
    // food: cheap, everyday healing (eat it in battle from Items, or here in the Shop). 3.10.11: each food has its own
    // twist so it never just copies a Tonic: Radish cures, Fruit heals over time, Fish guards, Steak hits harder, Candy clears
    { id: 'radish', name: 'Garden Radish', kind: 'heal', amount: 0.15, cure: true, cost: 25, pal: 'rose', desc: 'Restores 15% of your HP and clears poison, venom and burns.', req: {}, base: true, food: true },
    { id: 'fruit', name: 'Orchard Fruit', kind: 'heal', amount: 0.1, regen: { amount: 0.07, turns: 4 }, cost: 45, pal: 'rose', desc: 'Restores 10% of your HP now, then 7% each turn for 4 turns (38% in all; all at once outside battle).', req: { level: 2 }, base: true, food: true },
    { id: 'candy', name: 'Candy Jar', kind: 'swift', amount: 0, clear: true, cost: 80, pal: 'brass', desc: 'Sugar rush: recharges your weapon instantly and shakes off Weak and Stun. No healing.', req: { level: 3 }, base: true, food: true },
    { id: 'fish', name: 'Smoked Fish', kind: 'heal', amount: 0.3, guardTurns: 2, guardF: 0.75, cost: 75, pal: 'ash', desc: 'Restores 30% of your HP, and in battle you take 25% less damage for 2 turns.', req: { level: 4 }, base: true, food: true },
    { id: 'steak', name: 'Hearty Steak', kind: 'heal', amount: 0.4, furyTurns: 3, furyMult: 1.25, cost: 120, pal: 'rose', desc: 'Restores 40% of your HP, and in battle you deal 25% more damage for 3 turns.', req: { level: 7 }, base: true, food: true },
  ];
  // Every other flask in the potion pack is DISCOVERED: it is one of the artifacts hidden in the newer
  // worlds. Finding it gives you one, and from then on you can buy it. Kind follows the flask's color;
  // strength follows the level its world opens at.
  const FLASK = { 1: 'heal', 2: 'fury', 3: 'guard', 4: 'heal', 5: 'guard', 7: 'swift', 8: 'guard', 9: 'guard', 10: 'heal', 11: 'blast', 12: 'blast', 14: 'heal',
    15: 'blast', 16: 'fury', 17: 'swift', 18: 'fury', 19: 'swift', 20: 'fury', 22: 'swift', 23: 'heal', 24: 'guard', 26: 'guard', 27: 'swift', 28: 'guard',
    29: 'swift', 30: 'fury', 31: 'heal', 32: 'guard', 33: 'heal', 34: 'swift', 35: 'blast', 36: 'guard', 37: 'guard', 38: 'fury', 39: 'heal', 40: 'blast',
    41: 'guard', 42: 'blast', 43: 'heal', 44: 'heal', 45: 'swift', 46: 'swift', 47: 'fury', 48: 'heal' };
  const r2 = (v, step) => Math.round(v / step) * step;
  D.WORLDS.forEach((w) => (D.FINDS[w.id] || []).forEach(([icon, name]) => {
    if (icon[0] !== 'p') return;
    const L = w.unlock.level, kind = FLASK[+icon.slice(1)] || 'heal';
    const p = { id: icon, name, kind, world: w.id, cost: r2(60 + L * 8, 5), req: { found: icon, world: w.id } };
    if (kind === 'heal') { p.amount = Math.min(1, r2(0.4 + L * 0.012, 0.05)); p.desc = p.amount >= 1 ? 'Restores all of your HP.' : 'Restores ' + Math.round(p.amount * 100) + '% of your HP.'; }
    if (kind === 'guard') { p.turns = 3 + (L >= 30 ? 1 : 0) + (L >= 45 ? 1 : 0); p.factor = L >= 25 ? 0.4 : 0.5; p.desc = 'Cuts the damage you take by ' + Math.round((1 - p.factor) * 100) + '% for ' + p.turns + ' turns.'; }
    if (kind === 'fury') { p.turns = 3; p.mult = Math.min(2, r2(1.5 + L * 0.01, 0.05)); p.desc = '+' + Math.round((p.mult - 1) * 100) + '% damage for 3 turns.'; }
    if (kind === 'swift') { p.amount = 0.1; p.desc = 'Recharges your weapon instantly and restores 10% HP.'; }
    if (kind === 'blast') { p.power = r2(0.15 + L * 0.003, 0.01); p.desc = 'Explodes for ' + Math.round(p.power * 100) + '% of the enemy’s max HP.'; }
    D.POTIONS.push(p);
  }));
  D.POTION_MAX = 9;
  D.SUPPLIES = [
    { id: 'rest', name: 'Streak Shield', desc: 'Saves your streak when you miss a day. One is used per missed day. Hold up to 2.', cost: 300 },
  ];
  D.SHIELD_MAX = 2; D.SHIELD_EVERY = 7;   // Streak Shields: hold up to 2; a free one every 7 streak days

  // ---------- Hero stats ----------
  D.heroMaxHp = (lvl) => 50 + lvl * 10;
  D.heroAtk = (lvl) => 8 + lvl * 2;
  D.heroDef = (lvl) => Math.floor(lvl * 0.7);
  // Redhood Rival levels up with you: a creature from a world that opens at your level, a little tougher
  D.rivalStats = (lvl) => { const st = D.creatureStats('redhood', Math.max(0, (lvl - 1) * 0.65)); return { hp: Math.round(st.hp * 1.1), atk: Math.round(st.atk * 1.05), lvl: Math.max(1, lvl) }; };
  // Creature strength follows the WALKER: a world's creatures and guardian fight at your level (the tier of a world
  // that opens at your level), or at the world's own tier when that's higher. Old worlds never go soft and walkers past
  // the last world (level 70) keep meeting a fair fight up to level 80. Roaming bosses and the Rival also follow your
  // level (D.bossStats, D.rivalStats). Rewards use the same tier, so a tougher fight pays like one.
  D.walkerTier = (lvl) => Math.round((Math.max(1, lvl) - 1) * 0.65);
  D.worldTier = (w, lvl) => (w ? Math.max(w.open ? w.tier || 1 : w.tier || 0, D.walkerTier(lvl)) : 0);
  // 3.13.0: every creature, guardian and boss is tougher: +20% HP and +15% attack (rewards stay the same)
  D.FOE_HP = 1.2; D.FOE_ATK = 1.15;
  // 3.15.2: and never weaker than you: a creature has at least FOE_FLOOR.hp of your HP and hits for at least FOE_FLOOR.atk of
  // your Strike (after your shield's armor). Guardians use the boss floor. A mob shares the floor between its creatures.
  D.FOE_FLOOR = { hp: 1.1, atk: 0.8 }; D.BOSS_FLOOR = { hp: 1.3, atk: 0.9 };
  // 3.16.8: and the gap grows as you level. 0 at level 4, 1 at level 80: creatures go from 110% of your HP and 80% of your
  // Strike up to 150% and 105%; guardians and bosses from 130%/90% up to 180%/115%. The Rival ramps the same way (D.rivalEdge).
  D.levelRamp = (lvl) => Math.min(1, Math.max(0, (lvl - 4) / 76));
  D.foeFloor = (lvl, boss) => { const k = D.levelRamp(lvl), F = boss ? D.BOSS_FLOOR : D.FOE_FLOOR; return boss ? { hp: F.hp + 1.2 * k, atk: F.atk + 0.45 * k } : { hp: F.hp + 1.0 * k, atk: F.atk + 0.45 * k }; };
  D.creatureStats = (cid, tier, boss) => {
    const c = D.CREATURES[cid];
    const hp = Math.round(c.hp * (1 + 0.32 * tier) * (boss ? 1.9 : 1) * D.FOE_HP);
    const atk = Math.round(c.atk * (1 + 0.24 * tier) * (boss ? 1.25 : 1) * D.FOE_ATK);
    return { hp, atk, lvl: 1 + Math.round(tier / 0.65) + (boss ? 3 : 0) };   // roughly the level the world opens at
  };

  // ---------- Levels ----------
  // Pacing: XP to the next level = 120 + 40 × level^1.35 (early levels aren't free: a 1-mile walk is about level 2).
  // A steady ~1,250 XP a day (walking plus battles, quests and missions): about a month to level 20, 4–5 months to 50,
  // about 9 months to the last world (level 70, which also needs each world explored in turn) and under 2 years to 100.
  D.START_LEVEL = 4;   // Level 4 edition: new walkers begin at this level
  D.START_COINS = [2, 3, 4].reduce((n, l) => n + 10 * l, 0);   // the level-up coins for levels 2–4 (same as D.levelCoins)
  D.LEVEL_CAP = 80;   // walkers top out here (every world, walker and Worldkey opens by level 70)
  D.EPIC_MUSIC_LEVEL = 40;   // battles get the epic soundtrack from here
  D.xpToNext = (lvl) => Math.round(120 + 40 * Math.pow(lvl, 1.35));
  D.levelCoins = (lvl) => 10 * lvl;

  // ---------- Streaks ----------
  D.STREAK_MILESTONES = [{ days: 3, coins: 100 }, { days: 7, coins: 200 }, { days: 14, coins: 350 }, { days: 30, coins: 600 }, { days: 60, coins: 900 }, { days: 100, coins: 1500 }];
  D.STREAK_GOALS = [1000, 2500, 5000, 7500, 10000, 12500, 15000, 20000];   // the "Streak minimum" choices in Settings
  D.DAILY_GOALS = [2500, 5000, 7500, 10000, 12500, 15000, 20000, 25000, 30000];   // the "Daily goal" choices in Settings

  // ---------- Daily reward calendar (claim after walking 300 steps today) ----------
  D.DAILY_CAL = [{ coins: 50 }, { coins: 75, potion: 'tonic' }, { coins: 100 }, { coins: 125, potion: 'iron' }, { coins: 150 }, { coins: 200, potion: 'elixir' }, { rare: true }];
  D.DAILY_RARES = [];   // 3.5.1: pets are bought, so the rare day pays coins and an Elixir (G.dailyRewardAt)
  D.DAILY_MIN_STEPS = 300;

  // ---------- Daily tasks (3 per day, seeded by date) ----------
  D.DAILY_TASKS = [
    { id: 'walk500', kind: 'today_steps', target: 500, title: 'Walk 500 steps', reward: { coins: 25, xp: 30 }, always: true },
    { id: 'walk2k', kind: 'today_steps', target: 2000, title: 'Walk 2,000 steps', reward: { coins: 50, xp: 60 } },
    { id: 'walk4k', kind: 'today_steps', target: 4000, title: 'Walk 4,000 steps', reward: { coins: 80, xp: 100, potion: 'tonic' } },
    { id: 'enc2', kind: 'today_encounters', target: 2, title: 'Resolve 2 encounters', sub: 'Fights, crates, finds and travelers all count.', reward: { coins: 30, xp: 40 } },
    { id: 'battle1', kind: 'today_battles', target: 1, title: 'Win a battle', reward: { coins: 35, xp: 50 } },
    { id: 'chest1', kind: 'today_chests', target: 1, title: 'Open a supply crate', reward: { coins: 20, xp: 30 } },
    { id: 'km15', kind: 'today_meters', target: 1500, title: 'Cover 1.5 km', reward: { coins: 45, xp: 55 } },
  ];

  // ---------- Milestones (Missions → Field): long-term goals, two showing at a time, finish one to reveal the next.
  // They replaced the old Adventure tab; ids keep the old adventure ids so milestones already claimed stay claimed.
  // The old "Reach <world>" goals were dropped: the World tab's Next world card and the Worldkey cover them.
  D.MILESTONES = [
    { id: 'a_win1', kind: 'total_battles', target: 1, title: 'Win your first battle', reward: { xp: 120, potion: 'tonic' } },
    { id: 'a_finds3', kind: 'total_finds', target: 3, title: 'Find 3 artifacts', reward: { coins: 120, xp: 80 } },
    { id: 'a_weapon', kind: 'weapons', target: 2, title: 'Own 2 weapons', reward: { coins: 150, potion: 'iron' } },
    { id: 'a_boss1', kind: 'bosses', target: 1, title: 'Defeat a world guardian', reward: { coins: 300, potion: 'elixir' } },
    { id: 'a_win10', kind: 'total_battles', target: 10, title: 'Win 10 battles', reward: { coins: 300, xp: 200 } },
    { id: 'a_2km', kind: 'total_meters', target: 5000, title: 'Explore 5 km', reward: { coins: 200 } },
    { id: 'a_finds15', kind: 'total_finds', target: 15, title: 'Find 15 artifacts', reward: { coins: 400 } },
    { id: 'a_25k', kind: 'total_steps', target: 25000, title: 'Walk 25,000 steps in total', reward: { coins: 400, xp: 300 } },
    { id: 'a_boss3', kind: 'bosses', target: 3, title: 'Defeat 3 guardians', reward: { coins: 500 } },
    { id: 'a_win50', kind: 'total_battles', target: 50, title: 'Win 50 battles', reward: { coins: 800 } },
    { id: 'a_100k', kind: 'total_steps', target: 100000, title: 'Walk 100,000 steps in total', reward: { coins: 1200, xp: 800 } },
    { id: 'a_boss6', kind: 'bosses', target: 6, title: 'Defeat 6 guardians', reward: { coins: 900 } },
    { id: 'a_finds60', kind: 'total_finds', target: 60, title: 'Find 60 artifacts', reward: { coins: 1200 } },
    { id: 'a_win150', kind: 'total_battles', target: 150, title: 'Win 150 battles', reward: { coins: 1500 } },
    { id: 'a_boss18', kind: 'bosses', target: 18, title: 'Defeat 18 guardians', reward: { coins: 2500 } },
    { id: 'a_500k', kind: 'total_steps', target: 500000, title: 'Walk 500,000 steps in total', reward: { coins: 3000, xp: 3000 } },
    { id: 'a_bossall', kind: 'bosses', target: D.WORLDS.length, title: 'Defeat every guardian', reward: { coins: 5000 } },
  ];
  D.milestoneById = Object.fromEntries(D.MILESTONES.map((m) => [m.id, m]));

  // ---------- Achievements ----------
  D.ACHIEVEMENTS = [
    { id: 'first_steps', title: 'First Steps', desc: 'Take your first 500 steps.', stat: 'totalSteps', target: 500, reward: { coins: 25, xp: 25 } },
    { id: 'wanderer', title: 'Wanderer', desc: 'Walk 30,000 steps.', stat: 'totalSteps', target: 30000, reward: { coins: 150, xp: 150 } },
    { id: 'trekker', title: 'Trekker', desc: 'Walk 150,000 steps.', stat: 'totalSteps', target: 150000, reward: { coins: 400, xp: 400 } },
    { id: 'road_warrior', title: 'Road Warrior', desc: 'Walk 400,000 steps.', stat: 'totalSteps', target: 400000, reward: { coins: 800, xp: 800 } },
    { id: 'legend', title: 'Legend', desc: 'Walk 1,000,000 steps.', stat: 'totalSteps', target: 1000000, reward: { coins: 2000, xp: 2000 } },
    { id: 'big_day', title: 'Big Day', desc: 'Walk 20,000 steps in one day.', stat: 'bestDay', target: 20000, reward: { coins: 200, xp: 200 } },
    { id: 'explorer', title: 'Explorer', desc: 'Unlock 5 worlds.', stat: 'worldsUnlocked', target: 5, reward: { coins: 200 } },
    { id: 'globetrotter', title: 'Globetrotter', desc: 'Unlock 20 worlds.', stat: 'worldsUnlocked', target: 20, reward: { coins: 800 } },
    { id: 'cartographer', title: 'Cartographer', desc: 'Unlock all ' + D.WORLDS.length + ' worlds.', stat: 'worldsUnlocked', target: D.WORLDS.length, reward: { coins: 5000 } },
    { id: 'pathfinder', title: 'Pathfinder', desc: 'Fully explore 2 worlds.', stat: 'worldsExplored', target: 2, reward: { coins: 150 } },
    { id: 'brave', title: 'First Victory', desc: 'Win your first battle.', stat: 'battles', target: 1, reward: { xp: 60 } },
    { id: 'hunter', title: 'Battle-Hardened', desc: 'Win 75 battles.', stat: 'battles', target: 75, reward: { coins: 300 } },
    { id: 'champion', title: 'Champion', desc: 'Win 300 battles.', stat: 'battles', target: 300, reward: { coins: 1000 } },
    { id: 'slayer', title: 'Guardian Slayer', desc: 'Defeat a world guardian.', stat: 'bosses', target: 1, reward: { coins: 250 } },
    { id: 'warden', title: 'Warden', desc: 'Defeat 12 world guardians.', stat: 'bosses', target: 12, reward: { coins: 800 } },
    { id: 'arsenal', title: 'Arsenal', desc: 'Own 10 weapons.', stat: 'weapons', target: 10, reward: { coins: 400 } },
    { id: 'curious', title: 'Curious', desc: 'Resolve 30 encounters.', stat: 'encounters', target: 30, reward: { coins: 100 } },
    { id: 'collector', title: 'Collector', desc: 'Find 60 artifacts.', stat: 'finds', target: 60, reward: { coins: 300 } },
    { id: 'bestiary', title: 'Bestiary', desc: 'Defeat 20 different kinds of creatures.', stat: 'kinds', target: 20, reward: { coins: 600 } },
    { id: 'pack', title: 'Pack Leader', desc: 'Own 8 pets.', stat: 'pets', target: 8, reward: { coins: 250 } },
    { id: 'streak3', title: 'On a Roll', desc: 'Reach a 5-day streak.', stat: 'bestStreak', target: 5, reward: { xp: 100 } },
    { id: 'unstoppable', title: 'Unstoppable', desc: 'Reach a 60-day streak.', stat: 'bestStreak', target: 60, reward: { coins: 600 } },
    { id: 'level5', title: 'Seasoned', desc: 'Reach level 8.', stat: 'level', target: 8, reward: { coins: 100 } },
    { id: 'level10', title: 'Veteran', desc: 'Reach level 15.', stat: 'level', target: 15, reward: { coins: 300 } },
    { id: 'level20', title: 'Hero of the Roads', desc: 'Reach level 30.', stat: 'level', target: 30, reward: { coins: 1000 } },
    { id: 'shopper', title: 'Customer', desc: 'Buy 5 things.', stat: 'purchases', target: 5, reward: { xp: 50 } },
    // ---- the treasure-hunter set (pirate icons) ----
    // discovery: crates, coins and artifacts
    { id: 'chest10', title: 'Crate Cracker', desc: 'Open 30 crates on the road.', stat: 'chests', target: 30, reward: { coins: 100 } },
    { id: 'chest50', title: 'Treasure Hunter', desc: 'Open 150 crates on the road.', stat: 'chests', target: 150, reward: { coins: 400 } },
    { id: 'chest200', title: 'Hoard Keeper', desc: 'Open 600 crates on the road.', stat: 'chests', target: 600, reward: { coins: 1200 } },
    { id: 'coins1k', title: 'Doubloon', desc: 'Hold 3,000 coins at once.', stat: 'coins', target: 3000, reward: { xp: 150 } },
    { id: 'coins10k', title: 'Fortune', desc: 'Hold 30,000 coins at once.', stat: 'coins', target: 30000, reward: { xp: 800 } },
    { id: 'arts10', title: 'Relic Seeker', desc: 'Find 30 artifacts (copies count).', stat: 'artFinds', target: 30, reward: { coins: 150 } },
    { id: 'arts50', title: 'X Marks the Spot', desc: 'Find 150 artifacts (copies count).', stat: 'artFinds', target: 150, reward: { coins: 600 } },
    { id: 'finds60', title: 'Archivist', desc: 'Discover 120 different artifacts.', stat: 'finds', target: 120, reward: { coins: 900 } },
    { id: 'finds150', title: 'Curator', desc: 'Discover 250 different artifacts.', stat: 'finds', target: 250, reward: { coins: 2500 } },
    // exploring: worlds, distance, encounters
    { id: 'worlds5', title: 'Frontier', desc: 'Open 10 worlds.', stat: 'worldsUnlocked', target: 10, reward: { coins: 400 } },
    { id: 'explore3', title: 'Well Travelled', desc: 'Fully explore 8 worlds.', stat: 'worldsExplored', target: 8, reward: { coins: 400 } },
    { id: 'explore10', title: 'Atlas', desc: 'Fully explore 20 worlds.', stat: 'worldsExplored', target: 20, reward: { coins: 1500 } },
    { id: 'km10', title: 'Surveyor', desc: 'Walk 25 km.', stat: 'km', target: 25, reward: { coins: 150 } },
    { id: 'km42', title: 'True North', desc: 'Walk 75 km.', stat: 'km', target: 75, reward: { coins: 400 } },
    { id: 'km100', title: 'Navigator', desc: 'Walk 200 km.', stat: 'km', target: 200, reward: { coins: 800 } },
    { id: 'km1000', title: 'Long Haul', desc: 'Walk 1,500 km.', stat: 'km', target: 1500, reward: { coins: 5000 } },
    { id: 'enc50', title: 'Lookout', desc: 'Resolve 150 encounters.', stat: 'encounters', target: 150, reward: { coins: 300 } },
    { id: 'enc250', title: 'Eagle Eye', desc: 'Resolve 750 encounters.', stat: 'encounters', target: 750, reward: { coins: 1200 } },
    { id: 'steps1m', title: 'Captain', desc: 'Walk 3,000,000 steps.', stat: 'totalSteps', target: 3000000, reward: { coins: 6000, xp: 3000 } },
    // streaks
    { id: 'streak7', title: 'Anchored', desc: 'Reach a 14-day streak.', stat: 'bestStreak', target: 14, reward: { coins: 200 } },
    { id: 'streak14', title: 'Flag Bearer', desc: 'Reach a 30-day streak.', stat: 'bestStreak', target: 30, reward: { coins: 400 } },
    { id: 'streak100', title: 'Jolly Roger', desc: 'Reach a 150-day streak.', stat: 'bestStreak', target: 150, reward: { coins: 3000 } },
    // the Worldkey
    { id: 'wkopen1', title: 'Doorway', desc: 'Open a world with your Worldkey.', stat: 'portals', target: 1, reward: { coins: 150 } },
    { id: 'wkopen5', title: 'Keymaster', desc: 'Open 10 worlds with your Worldkey.', stat: 'portals', target: 10, reward: { coins: 700 } },
    { id: 'wkkeys3', title: 'Key Ring', desc: 'Own 5 Worldkeys.', stat: 'worldkeys', target: 5, reward: { coins: 500 } },
    { id: 'tuned5', title: 'Lamplighter', desc: 'Tune your Worldkey 10 times.', stat: 'tuned', target: 10, reward: { coins: 250 } },
    { id: 'forge1', title: 'First Spark', desc: 'Charge your Worldkey with an artifact.', stat: 'charged', target: 1, reward: { xp: 100 } },
    { id: 'forge10', title: 'Powder Keg', desc: 'Charge your Worldkey with 40 artifacts.', stat: 'charged', target: 40, reward: { coins: 500 } },
    { id: 'forge25', title: 'Demolitionist', desc: 'Charge your Worldkey with 150 artifacts.', stat: 'charged', target: 150, reward: { coins: 1200 } },
    // Merlin's eggs (walk to hatch)
    { id: 'egg1', title: 'Hatchling', desc: 'Walk an egg until it hatches.', stat: 'hatched', target: 1, reward: { xp: 100 } },
    { id: 'egg25', title: 'Egg Whisperer', desc: 'Hatch 25 eggs.', stat: 'hatched', target: 25, reward: { coins: 600 } },
    { id: 'egg100', title: 'Owl’s Apprentice', desc: 'Hatch 100 eggs.', stat: 'hatched', target: 100, reward: { coins: 3000 } },
    // battle
    { id: 'battles50', title: 'Cutlass', desc: 'Win 150 battles.', stat: 'battles', target: 150, reward: { coins: 500 } },
    { id: 'battles250', title: 'Sabre Master', desc: 'Win 750 battles.', stat: 'battles', target: 750, reward: { coins: 2500 } },
    { id: 'chainshot', title: 'Chain Shot', desc: 'Win 8 battles in one day.', stat: 'todayBattles', target: 8, reward: { coins: 300 } },
    { id: 'kinds25', title: 'Duelist', desc: 'Defeat 35 different kinds of creatures.', stat: 'kinds', target: 35, reward: { coins: 1000 } },
    { id: 'bosses3', title: 'Golden Blade', desc: 'Defeat 5 world guardians.', stat: 'bosses', target: 5, reward: { coins: 500 } },
    { id: 'bosses10', title: 'Siege Breaker', desc: 'Defeat 20 world guardians.', stat: 'bosses', target: 20, reward: { coins: 1500 } },
    { id: 'nemesis1', title: 'Boss Hunter', desc: 'Defeat a roaming boss.', stat: 'nemesis', target: 1, reward: { coins: 600 } },
    { id: 'nemesis6', title: 'Nightmare’s End', desc: 'Defeat all six roaming bosses.', stat: 'nemesis', target: 6, reward: { coins: 4000 } },
    { id: 'druid3', title: 'Hooked on Knowledge', desc: 'Answer 10 knowledge questions right (the Druid or Merlin).', stat: 'quizRight', target: 10, reward: { coins: 300 } },
    // gear
    { id: 'arsenal12', title: 'Armory', desc: 'Own 20 weapons.', stat: 'weapons', target: 20, reward: { coins: 700 } },
    { id: 'arsenal25', title: 'Quartermaster', desc: 'Own 40 weapons.', stat: 'weapons', target: 40, reward: { coins: 2000 } },
    { id: 'avatars5', title: 'Tricorn', desc: 'Own 8 walkers.', stat: 'avatars', target: 8, reward: { coins: 400 } },
    { id: 'avatars15', title: 'Masquerade', desc: 'Own 25 walkers.', stat: 'avatars', target: 25, reward: { coins: 1500 } },
  ];

  // ---------- Encounters ----------
  D.DRUID_LINES = ['A hooded druid steps out of the trees. “Knowledge is the oldest path. Walk it with me.”', 'The Druid blocks the path, staff raised. “Answer truly and pass. Answer wrongly and face me.”', '“Ah, a walker. Let us see what your mind carries besides your feet.”', 'Leaves swirl around a cloaked figure. “One question, walker. Only one.”'];
  D.EGG_LINES = ['Something glints in a nest beside the path.', 'An egg sits all alone in the grass, still warm.', 'Half-buried in leaves: an egg with a strange shell.', 'A bird circles overhead and drops something shiny.', 'There’s an egg wedged between two stones.'];
  D.BATTLE_LEVEL = 3;    // creatures, battles, guardians and the Druid only appear from this level
  D.FIGHT_CHANCE = 0.4;
  D.RIVAL_CHANCE = 0.35;   // 3.10.11: a fighting creature on a walk is Redhood Rival 35% of the time, in any world (was 22%)
  D.RIVAL_PITY = 4;        // ...and she always turns up if 4 fights have gone by without her (was 7)
  D.REMATCH_DAILY = 3;     // 3.10.12: World map rematches per day on worlds you have cleared (was 5), so XP and HP can't be farmed
  D.RIVAL_REMATCH = 0.25;  // a world Rematch is her a quarter of the time
  // mobs: from level D.MOB_LEVEL a fight can be 2–3 creatures. The ones behind the front are weaker and attack 60% of rounds.
  D.MOB_MAX = 3; D.MOB_LEVEL = 6; D.MOB_CHANCE = 0.18; D.MOB_HP = 0.6; D.MOB_ATK = 0.55; D.MOB_ACT = 0.6;
  // Redhood Rival's battle talk: her travels, and how you don't walk as much as she does.
  // {today} your steps today · {total} your lifetime steps · {streak} your streak · {world} where you are · {far} somewhere she's been
  D.RIVAL = { lines: {
    intro: ['Oh, it’s you. I crossed four worlds this week. How many steps today, {today}? Cute.', 'Back in {world}? I just walked here from {far}. Twice.', 'Hey, slowpoke! I lapped {world} three times while you were tying your shoes.', 'Fancy meeting you here. Well, not fancy. I’m everywhere. You’re… here.'],
    taunt: ['{today} steps today? I do that before breakfast.', 'Have you ever seen {far} at sunrise? No? Walk more.', 'I’ve worn out four pairs of boots this month. You’re still on your first, aren’t you?', 'A {streak}-day streak? Mine is older than your boots.', 'I walked across Glacier Bay on a dare. Barefoot. Mostly.', 'I don’t take rest days. I take scenic routes.', 'The snow in Teal Tundra crunches differently at night. You’d know if you walked at night.', 'My Worldkey begs me to slow down. Yours is probably bored.', '{total} steps in your whole life? That’s my month.', 'Every merchant from here to {far} knows my name. They’ve never heard of you.'],
    hurt: ['Okay, okay. You’ve been training. A little.', 'Not bad! Did you finally walk past your front door?', 'Ow! Fine, maybe you do walk sometimes.'],
    special: ['Try keeping up with THIS!', 'Ten thousand steps of momentum!', 'Feel the road in my legs!'],
    defeat: ['Fine, you win today. I’ll still out-walk you by tomorrow.', 'Huh. Maybe you DO walk. See you on the next road!', 'Lucky swing. I’m going for a walk to think about it. A long one.'],
    victory: ['Walk more, rival. I’ll be waiting at the next world.', 'Come find me when your legs catch up.', 'Rest up. I’ll do your steps for you. Kidding. Walk!'] } };   // a creature encounter is a fighting creature half the time
  // what turns up on the road. Merlin only comes when your nest has room; an egg goes straight into your nest.
  D.ENCOUNTER_WEIGHTS = [{ type: 'creature', w: 28 }, { type: 'chest', w: 20 }, { type: 'find', w: 16 }, { type: 'merchant', w: 11 }, { type: 'traveler', w: 13 }, { type: 'questgiver', w: 9 }, { type: 'merlin', w: 5 }, { type: 'egg', w: 6 }, { type: 'druid', w: 6 }, { type: 'nemesis', w: 3 }];
  D.CHEST_LINES = ['A supply crate sits half-buried in the dirt.', 'You spot a rusted footlocker by the road.', 'A crate with a faded star stencil. Still sealed.'];
  D.FIND_LINES = ['Something glints in the rubble.', 'A small object catches the light.', 'You notice something half-hidden by the path.'];
  D.MERCHANT_CHAT = ['Safe travels. The road is kinder to those who keep moving.', 'I’ve walked every world on this map. Your feet will get you there too.', 'Business is slow, but the view is good. Off you go.', 'Every step counts, walker. I count mine too.'];
  D.MERCHANT_LINES = ['A trader waves you over. “Tonics, fresh from the road.”', 'A merchant has set up camp. “I sell what keeps walkers alive.”'];
  D.TRAVELER_LINES = ['A traveler asks you to carry a message to the next camp.', 'A tired scout needs supplies delivered further down the road.', 'Someone hands you a sealed letter. “Keep walking, they’ll find you.”'];
  // 3.14.0: road people. A delivery is for someone you'll meet later on the road; quest-givers hand out quests that
  // go on Missions → Today → Quests. Their sprites are the three travelers (assets/npc/trader1–3).
  D.ROAD_NAMES = ['Mara', 'Tobin', 'Ilsa', 'Corwin', 'Petra', 'Bram', 'Nell', 'Osric', 'Wren', 'Hadley', 'Juno', 'Fenn', 'Rosalind', 'Ezra', 'Talia', 'Gideon'];
  D.ROAD_ROLES = ['the scout', 'the trader', 'the cartographer', 'the healer', 'the smith', 'the beekeeper', 'the ferryman', 'the lamplighter'];
  D.DELIVERY_ITEMS = ['a sealed letter', 'a bundle of maps', 'a vial of medicine', 'a small wrapped parcel', 'a seed pouch', 'a pair of mended boots'];
  D.RECIPIENT_LINES = ['“Is that from {from}? I’ve been waiting for days!”', '“You found me! {from} said a walker would come.”', '“{from}’s handwriting. Thank you, walker. Here, for your trouble.”', '“At last. The road delivers, after all.”'];
  D.DELIVERY_MAX = 4;   // deliveries and road quests together
  D.QUESTGIVER_LINES = ['{who} flags you down. “You look like someone who gets things done.”', '{who} steps out of the brush. “Walker! I could use a hand.”', '{who} leans on a signpost. “Got a job for you, if you’ve got the legs for it.”', '{who} calls out. “The road needs some help. Interested?”'];
  // quests a road NPC can offer: goal = what's counted from the moment you accept
  D.ROAD_QUESTS = [
    { goal: 'steps', n: [1200, 2500], title: 'Scout the road: walk {n} steps', reward: (n, l) => ({ coins: Math.round(n / 12) + l * 2, xp: Math.round(n / 25) + l * 3 }) },
    { goal: 'battles', n: [2, 4], title: 'Clear the road: win {n} battles', battle: true, reward: (n, l) => ({ coins: 30 * n + l * 3, xp: 30 * n + l * 4 }) },
    { goal: 'chests', n: [2, 3], title: 'Recover supplies: open {n} crates', reward: (n, l) => ({ coins: 25 * n + l * 2, xp: 20 * n + l * 3 }) },
    { goal: 'finds', n: [1, 2], title: 'Search the ruins: find {n} artifact{s}', reward: (n, l) => ({ coins: 45 * n + l * 3, xp: 35 * n + l * 3 }) },
    { goal: 'encounters', n: [4, 6], title: 'Check on the road: handle {n} encounters', reward: (n, l) => ({ coins: 12 * n + l * 2, xp: 14 * n + l * 3 }) },
  ];
})();
