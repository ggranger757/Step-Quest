# Credits

## Art

All pixel art comes from free asset packs by **CraftPix.net** and is used under the CraftPix free license: https://craftpix.net/file-licenses/

- Post-apocalyptic pixel art backgrounds (4 scenes): worlds Rust Hollow, Verdant Ruins, Moonlit Carnival, Dead Line Metro. The night variants Ashfall Hollow and Phantom Line were recolored from the pack's "Pale" versions.
- Free Post-Apocalypse Pixel Art Backgrounds for Game Projects: Wasteland Outpost, Stilt Woods, Broken Highway, Frozen Siege.
- 4 Free Seamless Nature Pixel Backgrounds: Ember Moor, Glacier Bay, Palm Coast, Ashen Peaks.
- Free Pixel Art Abandoned Places Background Collection: Dust Gulch, Rusted Playground, Hollow Village, Shrine of Pines.
- New_Worlds pack:
  - CraftPix Free Pixel Art Street 2D Backgrounds: Graffiti Alley, Main Street, Cinema District, Old Town.
  - CraftPix Free Pixel Art Fantasy 2D Battlegrounds: Statue Fields, Dragon Hall, Jungle Shrine, Crypt Grounds.
  - Luis Zuno (ansimuz) packs: Fort of Illusion, Neon Boulevard (Miami Synth), Specimen Lab (Scifi Lab), Iron Works (Industrial), Bulkhead Depths, Cold Corridors. License: free for personal and commercial use.
  - Abandoned Valley by Misoshiru Studio (free for personal and commercial use).
  - Parallax Forest by Dawid Fornal (PixelFranek): Grey Pines (free for personal and commercial use, no redistribution as a standalone asset).
  - Pine Hills, Pixel Night Forest (Moonlit Forest), Night Forest (Teal Wood) and Parallax Cave (Crystal Cavern): no license file was included. Confirm their terms before you ship commercially.
  - Artifacts in the new worlds reuse the More Assets shields, potion flasks and pet-rock pebbles.
- Worlds added in 3.3 (built by `tools/add_new_worlds.py`):
  - Duskfall Range (replaces Canopy Vale): the Mountain Dusk parallax layers (supplied as a Godot project). No license file was included. Confirm its terms before you ship commercially.
  - Sunken Ruins (replaces Leeward Shore): Underwater Diving by Luis Zuno (ansimuz): background, coral, ruins, seabed tiles and plants. Public domain.
  - Dusk Metropolis: Futuristic City Parallax by Dawid Fornal (PixelFranek). Free for personal and commercial use, no redistribution as a standalone asset. Its three artifact icons (`art/z1-z3`) are original pixel art drawn for the game.
- Desert enemy sprites (Snake, Hyena, Scorpio, Vulture, Mummy, Deceased): encounters, battles and pets.
- Plant creature sprites (Snapjaw, Bulb Spitter, Grinbloom), Free Swamp Bosses (Centipede, Turtle, Bloater) and Free Forest Bosses (Thornbeast, Brute, Torchbearer): battles and guardians.
- Character sprite sheets (avatars and traders):
  - Free Raider Sprite Sheets: Scavenger, Outrider, Marauder
  - Free Wizard Sprite Sheets: Wandering Mage, Ember Mage, Storm Mage
  - Free Ninja Sprite Sheets: Kunoichi, Wandering Monk, Hidden Farmer
  - Free Gangster Character Sprite Sheets: Fixer, Courier, Boss
  - Free Skeleton Sprite Sheets: Bone Archer, Bone Lancer, Bone Knight
  - Free City Trader Character Sprite Sheets: the merchants and travelers
  - New walker packs: Biker, Punk and Cyborg; ten city walkers; two Satyrs
  - Knight & Ranger (human_knight, human_ranger GIF sprites): idle, attack and hurt come from the pack (the Ranger was replaced in 2.11 by the newer human_ranger upload, which adds a death animation; rebuild with `tools/replace_ranger.py`); their walk cycles were generated from the idle frames for Step Quest. No license file was included: confirm the terms before shipping commercially.
  - Animal sprites (dogs, cats, rats, birds): pets
  - Elemental eggs (3.3.3): the supplied animated egg sheet (5 families × 10 colors). No license file was included. Confirm its terms before you ship commercially.
  - Onyx (3.3.1): the cat pixel asset pack (walk, attack and hurt), scaled to 48px frames. No license file was included. Confirm its terms before you ship commercially.
- More Assets pack: woodland animal sprites (Fox, Hare, Deer, Boar, Black Grouse) and Pet Rocks (pets), potion icons, and three icon sets used for the 108 artifacts and the 26 achievement badges.

## Pets and walkers 3

- **Chaos Monsters** icon pack by CraftPix.net (CraftPix free license: https://craftpix.net/file-licenses/): all 50 icons (48 plus the 2 bonus) are pets (`assets/pet/cm1..cm50.png`, built by `tools/add_pets_walkers.py`).
- **Bandits** by Sven: Highway Bandit and Bandit Chief (mirrored to face right). See the pack's EULA.
- **EVil Wizard 2**, **Fantasy Warrior**, **Medieval Warrior Pack** and **Wizard Pack** by LuizMelo (CC0): Hex Warlock, Blade Dancer, Man-at-Arms and Arcanist.
- The same upload's **Martial Hero 2** was already in the game as the Ronin, so it was not added twice.

## Weapons pack 2

- **Weapons.zip** (icon sheets): swords, knives, axes, maces, spears, staves, bows, throwing knives and shields. 60 icons were cut out of the sheets and are used as the melee, ranged and shield weapons (`assets/wi/`). No license file was included: confirm the terms before shipping commercially.
- **Weapons_2.zip** (BinbunVFX magic projectiles, a Godot 3D effects pack): it contains shaders and materials but no images, so its three projectile shapes (orb, wave, javelin) were redrawn as pixel art in its four colour schemes, read from its material files (`assets/wp/spell_*`).

## Belts

- **Free Belt RPG Pixel Art Icons** by CraftPix.net (CraftPix free license: https://craftpix.net/file-licenses/): all 48 belt icons are Defense gear in the Shop, worn in the shield slot (`assets/wi/bt_*.png`, cropped by `tools/add_belts.py`).

## Magic item icons

- The Ring, Spellbook, Lucky Clover and Explorer's Backpack icons (`assets/mg/ring|book|clover|backpack.png`) were redrawn by hand as 16x16 pixel art for Step Quest (`tools/redraw_magic4.py`), using the colour palette and outline of the other magic icons, so the whole set looks consistent. They replace the smooth pictures that were supplied with the project.

## Weapons and sounds

Weapon projectiles, explosions and their sound effects come from the "projectiles" pack supplied with the project (Throwing Star, Poison Leaf, Fireball, Spark Bomb, Frost Lash, Prickler, Asteroid, Mirror Orb, Blue Flame, Dread Ghost, Luna, Nova, Benny). That folder had no license file: confirm its license before you ship commercially. Sounds were trimmed and converted to mono MP3.

The UI icons (coins, chests, artifacts and so on) were drawn in code for this project (`js/01-icons.js`).

## Sound effects and music (2.7)

The action sounds, the welcome song and the battle music in `assets/sfx/` and `assets/music/` were supplied by the project owner for Step Quest (converted and trimmed by `tools/prep_sounds.py`). Confirm their license before shipping commercially. The level-40+ battle themes are "Redemption" (Terra Symphonia) and "Cold Fire" (Evgeny Bardyuzha), as supplied; check the stock-music license covers an app.

## Software

- [Capacitor](https://capacitorjs.com) (MIT) and [@capgo/capacitor-health](https://github.com/Cap-go/capacitor-health) (see each package for its license) for the installed app's step sync. They are installed by `npm install` in `native/` and are not bundled in this repository.

## Fonts

Bundled in `assets/fonts/` (Latin subset, WOFF) under the SIL Open Font License 1.1. The license texts are included next to the fonts:

- Jersey 10
- Pixelify Sans
- Silkscreen

## Bosses

Roaming boss sprites supplied by the project owner: Demon Slime (boss_demon_slime_FREE), the ram-skulled final boss strip, Dark Fairy (full version, both phases and spirits), "Daddy" golem sheets, Bringer of Death, and Evil Wizard 3 (projectile included). Check each pack's license (several include a License.txt) before shipping commercially.

## Neon City world

The Neon City parallax world (`assets/bg/neoncity`, rebuilt by `tools/add_neon_city_world.py`) is built from the supplied NeonCity pixel-art skyline: the original towers, sky and rooftops, extended into a long seamless loop with generated filler buildings in the same palette. Its three artifact icons (`art/y1-y3`) are original pixel art drawn for the game.

## Duels nearby: QR codes (3.6.0)

- `js/vendor/qrcode.js`: QR Code Generator for JavaScript by Kazuhiko Arase (kazuhikoarase/qrcode-generator), MIT License. See `js/vendor/LICENSE-qrcode-generator.txt`. "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
- `js/vendor/jsqr.js`: jsQR by Cosmo Wolfe (cozmo/jsQR), Apache License 2.0. See `js/vendor/LICENSE-jsqr.txt`. Used only where the browser has no built-in barcode reader.

## Battle music (3.14.1–3.14.2)
- `assets/music/battle_default.mp3`, `battle_1.mp3`, `battle_4.mp3`: supplied by the Step Quest owner.
- 10 original tracks composed and synthesized for Step Quest with `tools/make_music.py` (no samples):
  dark synthwave: Night Shift, Cold Signal, Glass Hours, Velvet Static, Afterimage (`dw_*.mp3`);
  cyberpunk chiptune: Chrome District, Data Heist, Neon Dungeon, Byte Runner, Overclock (`cp_*.mp3`).
