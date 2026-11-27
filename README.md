# best-national-statistics-site

[![make.fun · best-national-statistics-site-20261126-0539](https://make.fun/badge/best-national-statistics-site-20261126-0539.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539)
[![rank](https://make.fun/badge/best-national-statistics-site-20261126-0539/byan280/best-national-statistics-site/rank.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539)
[![reward](https://make.fun/badge/best-national-statistics-site-20261126-0539/byan280/best-national-statistics-site/reward.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539)

Statistik Indonesia: a national statistics dashboard for Indonesia. Headline
indicators, the 2020 census population distribution by island group, and
four annual trend series — economic growth, poverty, open unemployment,
and inflation — each labelled with its year and official source (BPS,
World Bank, Kemendagri). The charts are hand-built inline SVG, the layout
is responsive from phone to desktop, and every figure on the page is
embedded in the program: the site makes no network requests at all.

`main.ts` generates the whole site as a single self-contained
`index.html` (inline CSS, inline SVG charts, inline script) into the
output directory. The build is fully deterministic — no clock, no
randomness, no network — so two runs write byte-identical files.

## Run it

```sh
node main.ts
```

This writes `index.html` into `out/`. To choose the output directory,
set `MAKEFUN_OUTPUT_DIR` (the grader runs `node main.ts` with
`MAKEFUN_OUTPUT_DIR` pointing at its own output folder):

```sh
MAKEFUN_OUTPUT_DIR=/tmp/site node main.ts
```

Open the generated `index.html` in any desktop or phone browser. The
trend explorer tabs switch between the four annual series without
reloading; with JavaScript off, the first series still renders.

## Data notes

- Figures are compiled from BPS publications (2020 Population Census,
  national accounts, Susenas, Sakernas, consumer prices, human
  development index), World Bank World Development Indicators, and
  Kemendagri administrative data.
- Every indicator card shows its reference year and source. Shares in
  the island chart are computed by the program from the census counts,
  never typed by hand.
- Figures are rounded for readability. BPS may revise published
  figures in later releases.
