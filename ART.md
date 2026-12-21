# The first hanging

The repository includes 18 ready-to-display 3840 × 2160 JPEGs under `gallery/`. The app also draws three coastal prints locally. The museum reproductions are shown whole at their native size or reduced to fit the mat. The files have no labels baked into them. OK reveals the title.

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
