# Chalker

In pub darts, the person keeping score is the chalker. This one counts 301,
501, 701 — or any start score you type in — dart by dart: no accounts, no
server, no ads — a static page that keeps everything in your browser's local
storage.

Built as plain TypeScript with no UI framework. The whole thing ships as about
20 kB of HTML, CSS and JS.

## Running it

```sh
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
npm run preview  # serve the built site
npm run check    # typecheck only
```

`dist/` is a folder of static files. Drop it on any host — GitHub Pages,
Netlify, Cloudflare Pages, a directory on your own server. The build uses
relative paths, so it works from a subfolder too.

### GitHub Pages

Push to `main` and the included workflow (`.github/workflows/deploy.yml`)
builds and publishes automatically. In the repository, go to
**Settings → Pages → Source** and pick **GitHub Actions** once.

## How the counting works

- **Leg** — one game from 501 (or 301/701, or a custom score) down to exactly
  zero.
- **Best of 5** — first player to win 3 legs takes the match.
- **Double out** — the winning dart must land in a double, including the bull.
  Going below zero, or landing exactly on 1, is a **bust**: the visit scores
  nothing and the score goes back to where the player started the turn.
- A **visit** is three darts. You tap each dart as it lands, so a checkout in
  two darts is recorded as two darts and the averages stay honest.

The suggested checkout under the big number is the shortest route home,
preferring the doubles players actually like finishing on.

## Layout

```
src/
  engine.ts     the rules: visits, busts, legs, undo, stats
  checkout.ts   checkout route finder
  storage.ts    localStorage: match in progress, past results, last setup
  dom.ts        a small element builder
  views/        setup, match, history
  style.css     tokens and every style
```

`engine.ts` and `checkout.ts` are pure functions with no DOM access, so they
can be exercised directly with `node --experimental-strip-types`.

## License

[Zero-clause BSD](LICENSE.md). Take it, change it, ship it, sell it — no
attribution needed, no strings.
