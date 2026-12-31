# In-Motion Copenhagen

Interactive site for the strategic vision: a 3D cube of Copenhagen 2050, a project statement and a field of key data.

```bash
npm install
npm run dev
```

`npm run build` writes a static site to `dist/`, which any static host can serve.

| What | Where |
| --- | --- |
| Texts, data and images | `src/content.ts`, `index.html` |
| Image files | `public/images` (`name.webp` and a 400 px `name-thumb.webp`) |
| Cube, camera and transitions | `src/scene.ts` |
| Tile "loading" effect | `src/shaders.ts` |
| Menu that turns black or white | `src/nav.ts` |
| Floating words | `src/keywords.ts` |

The six current images are placeholders taken from the project report (five speculative images made with AI and one photo by the author). Replace them with originals at least 2560 px wide.

## Publishing

Every push to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/deploy.yml`). In the repository settings, Pages must use **GitHub Actions** as its source.

## Loading screen

`src/loader.ts` shows the real download progress of the images while the bikes swap on every beat.
The two bikes are modelled in `src/bikes.ts`. To add more, drop `.glb` files in `src/bikes/`
(facing +x, ideally under 1 MB each): they join by themselves. The size is `--bike` in `src/style.css`.
