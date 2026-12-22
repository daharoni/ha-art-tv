# The first hanging

The gallery contains 88 JPEGs and three locally drawn coastal prints. The first 15 museum works are centered on 4K mats. The 60 unmatted reproductions retain their original aspect ratios. Ten original prints are full-bleed 4K. Three 1080p stills accompany the living collection. Framed shows the whole composition. Fill screen crops proportionally to 16∶9, skipping the baked-in mats on the original museum set. The files have no labels baked into them. OK reveals the title.

The Art Institute of Chicago API flagged the Chicago selections as public domain. The Met record flagged its work as public domain. The two Wikimedia Commons file pages provide their source and public-domain notices. Links below go to the source records. tools/museum.json records exact download URLs and filenames.

| Work | Artist | Date | Source pixels | Image within 4K mat |
| --- | --- | --- | --- | --- |
| [Stacks of Wheat (End of Summer)](https://www.artic.edu/artworks/64818) | Claude Monet | 1890–91 | 3000 × 1773 | 3000 × 1773 |
| [Stacks of Wheat (End of Day, Autumn)](https://www.artic.edu/artworks/14624) | Claude Monet | 1890–91 | 3000 × 1954 | 2948 × 1920 |
| [Stack of Wheat (Snow Effect, Overcast Day)](https://www.artic.edu/artworks/16560) | Claude Monet | 1890–91 | 3000 × 2105 | 2736 × 1920 |
| [Stacks of Wheat (Sunset, Snow Effect)](https://www.artic.edu/artworks/81545) | Claude Monet | 1890–91 | 3000 × 1938 | 2972 × 1920 |
| [Stack of Wheat (Thaw, Sunset)](https://www.artic.edu/artworks/100191) | Claude Monet | 1890–91 | 3000 × 2088 | 2759 × 1920 |
| [Wheatfield with Crows](https://commons.wikimedia.org/wiki/File:Vincent_van_Gogh_-_Wheatfield_with_crows_-_Google_Art_Project.jpg) | Vincent van Gogh | 1890 | 3508 × 1669 | 3508 × 1669 |
| [Wheat Field with Cypresses](https://www.metmuseum.org/art/collection/search/436535) | Vincent van Gogh | 1889 | 4000 × 3184 | 2412 × 1920 |
| [The Poet's Garden](https://www.artic.edu/artworks/14586) | Vincent van Gogh | 1888 | 3001 × 2366 | 2435 × 1920 |
| [The Bedroom](https://www.artic.edu/artworks/28560) | Vincent van Gogh | 1889 | 3000 × 2348 | 2453 × 1920 |
| [Yellow–Red–Blue](https://commons.wikimedia.org/wiki/File:Kandinsky_-_Gelb-Rot-Blau,_1925.png) | Wassily Kandinsky | 1925 | 4000 × 2552 | 3009 × 1920 |
| [Landscape with Two Poplars](https://www.artic.edu/artworks/8980) | Vasily Kandinsky | 1912 | 3000 × 2364 | 2437 × 1920 |
| [Movement No. 10](https://www.artic.edu/artworks/90207) | Marsden Hartley | 1917 | 3000 × 2394 | 2406 × 1920 |
| [The Bull](https://www.artic.edu/artworks/61204) | Franz Marc | 1912 | 3000 × 1998 | 2883 × 1920 |
| [Landscape No. 3, Cash Entry Mines, New Mexico](https://www.artic.edu/artworks/65937) | Marsden Hartley | 1920 | 3000 × 2331 | 2471 × 1920 |
| [Farm near Duivendrecht](https://www.artic.edu/artworks/144467) | Piet Mondrian | c. 1916 | 3000 × 2383 | 2417 × 1920 |

**Soft signals** contains three original 16:9 prints. Undertow uses tidal lines against a vermilion sun. A door left open is built from nested arches. A very small star suspends a point of warm light inside two families of curves.

For an optional rebuild from a source-only checkout, use Node, curl, and @napi-rs/canvas. The normal app needs none of these. Rebuilding writes the named prints to `.local/art/` and overrides the matching collections at runtime. Preserve any custom replacements first.

```sh
npm install --no-save --no-package-lock @napi-rs/canvas
node tools/mount.cjs
node tools/signals.cjs
```

## Further along the coast

These 24 landscape images are the 3000-pixel-wide JPEGs served by the Art Institute of Chicago. Its API marked each record public domain when selected. [Source manifest](tools/landscapes.json) includes full titles, dates, image URLs and object pages. Display labels shorten some series titles.

**Fuji in blue** by Katsushika Hokusai

[Under the Wave off Kanagawa](https://www.artic.edu/artworks/24645) · [A Mild Breeze on a Fine Day](https://www.artic.edu/artworks/87005) · [Kajikazawa in Kai Province](https://www.artic.edu/artworks/18969) · [Ejiri in Suruga Province](https://www.artic.edu/artworks/24800) · [Tama River in Musashi Province](https://www.artic.edu/artworks/24790) · [Shower Below the Summit](https://www.artic.edu/artworks/87008)

**Snow and mist** by Utagawa Hiroshige

[Kanbara · Evening Snow](https://www.artic.edu/artworks/25613) · [Mishima · Morning Mist](https://www.artic.edu/artworks/10926) · [No. 32 · Seba](https://www.artic.edu/artworks/11054) · [Snow at Benzaiten Shrine in Inokashira Pond](https://www.artic.edu/artworks/19040) · [Snow at Akabane Bridge in Shiba](https://www.artic.edu/artworks/10932) · [No. 37 · Miyanokoshi](https://www.artic.edu/artworks/11050)

**Salt air** by Winslow Homer

[The Herring Net](https://www.artic.edu/artworks/25865) · [Stowing Sail](https://www.artic.edu/artworks/16831) · [Breaking Storm, Coast of Maine](https://www.artic.edu/artworks/16779) · [Fishing off Scarborough](https://www.artic.edu/artworks/16788) · [Two Boys Watching Schooners](https://www.artic.edu/artworks/16803) · [The Gulf Stream](https://www.artic.edu/artworks/16794)

**Monet • Water and light** by Claude Monet

[Water Lily Pond](https://www.artic.edu/artworks/97933) · [Waterloo Bridge, Sunlight Effect](https://www.artic.edu/artworks/20701) · [The Beach at Sainte-Adresse](https://www.artic.edu/artworks/14598) · [Charing Cross Bridge, London](https://www.artic.edu/artworks/16544) · [Boats on the Beach at Étretat](https://www.artic.edu/artworks/59927) · [The Petite Creuse River](https://www.artic.edu/artworks/81546)

**Night garden** is a set of three original botanical prints. Look for a pale moth over the alliums, the moon beside the bamboo trellis, and a broken reflection between the lotus pads. The seed stays fixed for each composition. Rebuild the three JPEGs with `node tools/night-garden.cjs "gallery/Night garden"` using the canvas dependency above. This overwrites the three named prints.

## Six widescreen collections

[Source manifest](tools/salon.json) includes dates, artists, original download URLs and museum or Commons records for all 36 works. The Art Institute of Chicago selections carry its public domain flag. National Gallery of Art, Washington images have openaccess=1 in its published image data. The Commons file pages document the four remaining reproductions. Composition VII is reduced to 3840 pixels wide for the TV. All preserve the original aspect ratio in Framed mode.

**Color in concert**

[Composition VIII](https://commons.wikimedia.org/wiki/File%3AKandinsky_-_Composition_8%2C_July_1923.jpg) · [Painting with Troika](https://www.artic.edu/artworks/8983) · [Composition VI](https://commons.wikimedia.org/wiki/File%3AKandinsky_-_Composition_VI%2C_1913%2C_%D0%93%D0%AD-9662.jpg) · [Houses at Murnau](https://www.artic.edu/artworks/129849) · [Composition VII](https://commons.wikimedia.org/wiki/File%3AComposition_VII_-_Wassily_Kandinsky%2C_GAC.jpg) · [Large Blue Horses](https://commons.wikimedia.org/wiki/File%3AFranz_Marc_-_Die_gro%C3%9Fen_blauen_Pferde_1911.jpg)

**Paris to the coast**

[The Harbor at Lorient](https://www.nga.gov/artworks/52192-harbor-lorient) · [The Place du Havre, Paris](https://www.artic.edu/artworks/81551) · [Boulevard Héloïse, Argenteuil](https://www.nga.gov/artworks/52226-boulevard-heloise-argenteuil) · [The Little Pond, Appledore](https://www.artic.edu/artworks/105462) · [Cliffs at Pourville](https://www.nga.gov/artworks/66425-cliffs-pourville) · [Seascape](https://www.artic.edu/artworks/81557)

**The great outdoors**

[Autumn - On the Hudson River](https://www.nga.gov/artworks/46474-autumn-hudson-river) · [Mount Corcoran](https://www.nga.gov/artworks/166428-mount-corcoran) · [El Rio de Luz (The River of Light)](https://www.nga.gov/artworks/50299-el-rio-de-luz-river-light) · [Lake Lucerne](https://www.nga.gov/artworks/71503-lake-lucerne) · [Niagara](https://www.nga.gov/artworks/166436-niagara) · [Newport Mountain, Mount Desert](https://www.nga.gov/artworks/126131-newport-mountain-mount-desert)

**The Grand Tour**

[The Dogana and Santa Maria della Salute, Venice](https://www.nga.gov/artworks/46089-dogana-and-santa-maria-della-salute-venice) · [The Porta Portello, Padua](https://www.nga.gov/artworks/46152-porta-portello-padua) · [The Gulf of Salerno](https://www.artic.edu/artworks/180711) · [Monte Pincio, Rome](https://www.artic.edu/artworks/45267) · [Approach to Venice](https://www.nga.gov/artworks/117-approach-venice) · [View of Lucerne](https://www.artic.edu/artworks/11442)

**Sunday by the river**

[Les Andelys, Côte d'Aval](https://www.artic.edu/artworks/122130) · [The Seine at Port-Marly, Piles of Sand](https://www.artic.edu/artworks/16633) · [A Sunday on La Grande Jatte — 1884](https://www.artic.edu/artworks/27992) · [Watering Place at Marly](https://www.artic.edu/artworks/37741) · [Final Study for "Bathers at Asnières"](https://www.artic.edu/artworks/20199) · [Fishing in Spring, the Pont de Clichy (Asnières)](https://www.artic.edu/artworks/109314)

**Color and form**

[The Last of New England—The Beginning of New Mexico](https://www.artic.edu/artworks/65925) · [Boats at Rest](https://www.artic.edu/artworks/121377) · [Te raau rahi (The Big Tree)](https://www.artic.edu/artworks/111062) · [Still Life No. 3](https://www.artic.edu/artworks/65940) · [The Bay of Marseille, Seen from L'Estaque](https://www.artic.edu/artworks/16487) · [Flower Clouds](https://www.artic.edu/artworks/76395)

## How the paint catches the light

Picture light is available on every work. Paint texture adds a small warm highlight and a cooler shadow on selected oils. The TV estimates brushwork from the photograph. The texture slider retains its value across collections. Start around 75%. The strongest strokes in *Watering Place at Marly* receive the full setting, while the softer dabs in *Seascape* receive 65% of it.

We compared widescreen crops with texture off, at 50% and at 100%. We left it off where the main effect was to illuminate paper, canvas weave, age cracks, flat geometry or atmospheric haze. The TV uses a collection and title list in `tv/app.js`. Unlisted works get only the broad light. No texture is drawn on the mat.

- **Color and form** · The Last of New England—The Beginning of New Mexico · Boats at Rest · Still Life No. 3 · The Bay of Marseille, Seen from L'Estaque
- **Color in concert** · Painting with Troika · Houses at Murnau · Composition VII
- **Modern masters** · Landscape with Two Poplars · Movement No. 10 · Farm near Duivendrecht
- **Monet • Haystacks** · Stacks of Wheat (End of Summer) · Stacks of Wheat (End of Day, Autumn) · Stack of Wheat (Snow Effect, Overcast Day) · Stacks of Wheat (Sunset, Snow Effect) · Stack of Wheat (Thaw, Sunset)
- **Monet • Water and light** · Water Lily Pond · The Beach at Sainte-Adresse · Boats on the Beach at Étretat · The Petite Creuse River
- **Paris to the coast** · The Place du Havre, Paris · The Little Pond, Appledore · Seascape
- **Salt air** · The Herring Net
- **Sunday by the river** · Les Andelys, Côte d'Aval · The Seine at Port-Marly, Piles of Sand · Watering Place at Marly · Final Study for ‘Bathers at Asnières’ · Fishing in Spring, the Pont de Clichy
- **Van Gogh** · Wheatfield with Crows · Wheat Field with Cypresses · The Poet's Garden · The Bedroom

## Future study · The tide book

Try a generative companion to Pacific coast. At breakfast the water just reaches a pale seam in the rock. Come back for coffee and a little more of the seam has slipped under. Keep the boat, headlands and paper grain fixed. Let only the waterline and a few reflected marks change.

Derive the scene from a seed and elapsed time so a returning TV can draw the right tide in one pass. Redraw sparsely while visible and stop completely when hidden. Offer a still edition. Compare two frames ten minutes apart and watch for a minute from the couch. The change should be discoverable in the pair and hard to catch in motion. This is a future experiment. All current prints remain still.


## Paper tides

Four original full-bleed 4K collages. Passage borrows the little sail from the collection picker. Apricot hour follows the last light between two headlands. A stone skips twice gives a red pebble a long green wake. The keeper folds the horizon into a beacon. Torn contours, ink lines, paper fibers and the short shadows beneath the cut shapes are seeded in `tools/paper.cjs`. Rebuild with `node tools/paper.cjs` and @napi-rs/canvas.

## Ideas for later

Personal photo collections may fit smaller dedicated picture frames. The current full-size displays prioritize art and temporary household notes.

## Tidelands

Three original 1920 × 1080 works follow a repeating local day. The long sandbar lets a strip of coral rise with an imagined tide. Over the kelp beds faces a terracotta cliff. An island keeps time hangs a luminous disk above a low rock. The water, land and paper marks use a fixed seed. The changing colors and reflections follow the local clock, without a location service or tide forecast.

The TV draws once per minute on a fresh poll while visible. Pause holds both the artwork and its clock. Resume catches up to local time. The normal collection interval still applies. Choose a longer interval to see more of the day. Rebuild the noon stills with `node tools/tidelands.cjs` and @napi-rs/canvas.

## Water and Weather

Sixteen waterfronts move from quiet water and bright sails through a squall to the Thames at dusk. See [the acquisition record](tools/weather.json) for titles, artists, media, dates, source links, image URLs, rights and checksums. Fourteen works come from the National Gallery of Art open access program and two public domain works from the Art Institute of Chicago. The originals keep their proportions. Nine paintings have individually scaled highlights. Watercolors, fog and twilight rely on the broad light.

## Painted hours

Three original clock-driven paintings in `tv/weather.js`. In *A bell in the fog* the sun slips over the arches of a viaduct. *Sails after rain* breaks reflected sails into small streaks of color. *Where the river bends* scatters lilies between the banks. Each minute the TV paints the sky and shoreline, reflects the banks in broken horizontal strips and samples the colors for 49,000 seeded brush marks. The arrangement holds as the light shifts. Rebuild the 1920 × 1080 fallback editions with `node tools/painted-hours.cjs` and @napi-rs/canvas.

The almanac in `tv/calendar.js` aligns the light with local sunrise and sunset. Seasonal change is strongest in *Where the river bends*. The water drops in summer, lilies bloom in spring and autumn warms the foliage. Local weather shapes the air and reflections.

### The monthly canvas

The fourth work in Painted hours begins with angular shores, translucent planes of light and a round sun. Each date adds strokes from a fixed sequence. Sails appear offshore and mooring posts on the quay. The length of each month determines the pace, including leap February. The fallback still shows the end of December 2026. Run `node tests/weather.cjs` to check the solar anchors and repeatability.
