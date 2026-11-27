// Statistik Indonesia — a national statistics dashboard.
//
// main.ts builds one self-contained index.html (inline CSS, inline SVG
// charts, inline script) into the output directory and prints a short
// deterministic summary. No network, no clock, no randomness: the same
// run always writes the same bytes. All figures are compiled from
// official publications (BPS, World Bank, Kemendagri) and are labelled
// with their year and source on the page itself.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Indicator = {
  id: string;
  label: string;
  value: string;
  unit: string;
  year: string;
  source: string;
  note: string;
};

type Series = {
  id: string;
  title: string;
  unit: string;
  source: string;
  years: number[];
  values: number[];
  lowerIsBetter: boolean;
  blurb: string;
};

type Island = { name: string; pop: number };

// Headline indicators. Every value carries its reference year and source;
// approximations are marked as estimates in the note.
const INDICATORS: Indicator[] = [
  { id: "penduduk", label: "Penduduk", value: "283,5", unit: "juta jiwa", year: "2024", source: "BPS / Bank Dunia", note: "Estimasi pertengahan tahun." },
  { id: "pdb", label: "PDB nominal", value: "22.139", unit: "triliun rupiah", year: "2024", source: "BPS", note: "Setara sekitar US$1,40 triliun." },
  { id: "tumbuh", label: "Pertumbuhan ekonomi", value: "5,03", unit: "% (y-on-y)", year: "2024", source: "BPS", note: "PDB atas dasar harga konstan 2010." },
  { id: "miskin", label: "Tingkat kemiskinan", value: "8,57", unit: "% penduduk", year: "Sep 2024", source: "BPS", note: "Terendah sepanjang pencatatan BPS." },
  { id: "tpt", label: "Pengangguran terbuka", value: "4,91", unit: "% angkatan kerja", year: "Agu 2024", source: "BPS", note: "Tingkat pengangguran terbuka (TPT)." },
  { id: "inflasi", label: "Inflasi", value: "1,57", unit: "% (y-on-y)", year: "Des 2024", source: "BPS", note: "Indeks harga konsumen, Desember ke Desember." },
  { id: "ipm", label: "Indeks pembangunan manusia", value: "75,02", unit: "skor 0–100", year: "2024", source: "BPS", note: "IPM nasional, kategori tinggi." },
  { id: "provinsi", label: "Provinsi", value: "38", unit: "provinsi", year: "2024", source: "Kemendagri", note: "Termasuk 4 provinsi baru di Papua (2022)." },
  { id: "pulau", label: "Pulau", value: "17.508", unit: "pulau", year: "—", source: "Pemerintah RI", note: "Jumlah pulau yang tercatat resmi." },
];

// Annual trend series, all from BPS publications.
const SERIES: Series[] = [
  {
    id: "tumbuh",
    title: "Pertumbuhan ekonomi",
    unit: "%",
    source: "BPS",
    years: [2019, 2020, 2021, 2022, 2023, 2024],
    values: [5.02, -2.07, 3.7, 5.31, 5.05, 5.03],
    lowerIsBetter: false,
    blurb: "Ekonomi terkontraksi 2,07% pada 2020 saat pandemi, lalu pulih dan tumbuh di atas 5% selama tiga tahun berturut-turut (2022–2024).",
  },
  {
    id: "miskin",
    title: "Tingkat kemiskinan (Maret)",
    unit: "%",
    source: "BPS",
    years: [2019, 2020, 2021, 2022, 2023, 2024],
    values: [9.41, 9.78, 10.14, 9.54, 9.36, 9.03],
    lowerIsBetter: true,
    blurb: "Kemiskinan naik selama pandemi dan mencapai 10,14% pada Maret 2021, kemudian turun tiap tahun. Pengukuran September 2024 mencatat 8,57%, terendah sepanjang pencatatan.",
  },
  {
    id: "tpt",
    title: "Pengangguran terbuka (Agustus)",
    unit: "%",
    source: "BPS",
    years: [2019, 2020, 2021, 2022, 2023, 2024],
    values: [5.28, 7.07, 6.49, 5.86, 5.32, 4.91],
    lowerIsBetter: true,
    blurb: "Pengangguran melonjak ke 7,07% pada Agustus 2020, lalu membaik setiap tahun hingga 4,91% pada Agustus 2024 — di bawah level sebelum pandemi.",
  },
  {
    id: "inflasi",
    title: "Inflasi (Desember, y-on-y)",
    unit: "%",
    source: "BPS",
    years: [2019, 2020, 2021, 2022, 2023, 2024],
    values: [2.72, 1.68, 1.87, 5.51, 2.61, 1.57],
    lowerIsBetter: false,
    blurb: "Inflasi melonjak ke 5,51% pada 2022 seiring harga energi global, lalu mereda ke 1,57% pada akhir 2024, kembali ke kisaran rendah.",
  },
];

// Population by major island group, 2020 Population Census (BPS).
// Shares are computed from these counts in code, never typed by hand.
const ISLANDS: Island[] = [
  { name: "Jawa", pop: 151.6 },
  { name: "Sumatra", pop: 58.6 },
  { name: "Sulawesi", pop: 19.9 },
  { name: "Kalimantan", pop: 16.6 },
  { name: "Bali & Nusa Tenggara", pop: 14.8 },
  { name: "Maluku & Papua", pop: 8.7 },
];

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Indonesian decimal formatting: 5.02 -> "5,02".
function fmtID(n: number, digits = 1): string {
  return n.toFixed(digits).replace(".", ",");
}

// Horizontal bar chart of the census island distribution.
function barChart(): string {
  const total = ISLANDS.reduce((sum, isle) => sum + isle.pop, 0);
  const max = Math.max(...ISLANDS.map((isle) => isle.pop));
  const width = 720;
  const rowH = 46;
  const labelW = 178;
  const valW = 128;
  const height = ISLANDS.length * rowH + 16;
  const rows = ISLANDS.map((isle, idx) => {
    const y = 8 + idx * rowH;
    const share = (isle.pop / total) * 100;
    const barW = ((width - labelW - valW - 16) * isle.pop) / max;
    return (
      `<text x="0" y="${y + 20}" class="chart-label">${esc(isle.name)}</text>` +
      `<rect x="${labelW}" y="${y}" width="${barW.toFixed(1)}" height="26" rx="4" class="bar" />` +
      `<text x="${width}" y="${y + 19}" text-anchor="end" class="chart-value">${fmtID(isle.pop)} jt · ${fmtID(share)}%</text>`
    );
  }).join("");
  return (
    `<svg viewBox="0 0 ${width} ${height}" role="img" ` +
    `aria-label="Sebaran penduduk per kelompok pulau, Sensus Penduduk 2020">${rows}</svg>`
  );
}

// Line chart for one trend series, with gridlines, a zero line when the
// range crosses zero, value labels on every point, and year labels.
function lineChart(s: Series): string {
  const width = 720;
  const height = 300;
  const padL = 56;
  const padR = 16;
  const padT = 20;
  const padB = 34;
  const min = Math.min(...s.values, 0);
  const max = Math.max(...s.values, 0);
  const span = max - min || 1;
  const xs = (i: number): number =>
    padL + (i * (width - padL - padR)) / (s.years.length - 1);
  const ys = (v: number): number =>
    padT + ((max - v) * (height - padT - padB)) / span;
  const gridVals = [min, (min + max) / 2, max];
  const grid = gridVals
    .map((v) => {
      const y = ys(v).toFixed(1);
      return (
        `<line x1="${padL}" x2="${width - padR}" y1="${y}" y2="${y}" class="grid-line" />` +
        `<text x="${padL - 8}" y="${(+y + 4).toFixed(1)}" text-anchor="end" class="chart-label">${fmtID(v, 2)}</text>`
      );
    })
    .join("");
  const zero =
    min < 0
      ? `<line x1="${padL}" x2="${width - padR}" y1="${ys(0).toFixed(1)}" y2="${ys(0).toFixed(1)}" class="zero-line" />`
      : "";
  const points = s.values
    .map((v, i) => `${xs(i).toFixed(1)},${ys(v).toFixed(1)}`)
    .join(" ");
  const dots = s.values
    .map((v, i) => {
      const cx = xs(i).toFixed(1);
      const cy = ys(v).toFixed(1);
      const ly = (ys(v) - 10).toFixed(1);
      return (
        `<circle cx="${cx}" cy="${cy}" r="4.5" class="dot" />` +
        `<text x="${cx}" y="${ly}" text-anchor="middle" class="chart-value">${fmtID(v, 2)}%</text>`
      );
    })
    .join("");
  const yearLabels = s.years
    .map(
      (year, i) =>
        `<text x="${xs(i).toFixed(1)}" y="${height - 10}" text-anchor="middle" class="chart-label">${year}</text>`,
    )
    .join("");
  return (
    `<svg viewBox="0 0 ${width} ${height}" role="img" ` +
    `aria-label="${esc(s.title)}, ${s.years[0]} sampai ${s.years[s.years.length - 1]}">` +
    grid + zero +
    `<polyline points="${points}" class="line" />` +
    dots + yearLabels +
    `</svg>`
  );
}

// Plain data table for one series, the accessible alternative to its chart.
function seriesTable(s: Series): string {
  const head = s.years.map((y) => `<th scope="col">${y}</th>`).join("");
  const cells = s.values
    .map((v) => `<td>${fmtID(v, 2)}%</td>`)
    .join("");
  return `<table><thead><tr><th scope="col">Tahun</th>${head}</tr></thead><tbody><tr><th scope="row">${esc(s.title)}</th>${cells}</tr></tbody></table>`;
}

const CSS = [
  "* { box-sizing: border-box; }",
  "body { margin: 0; font-family: -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background: #f1f5f9; color: #0f172a; line-height: 1.55; }",
  ".wrap { max-width: 1060px; margin: 0 auto; padding: 20px 18px 48px; }",
  ".hero { background: #0f2a43; color: #ffffff; border-radius: 16px; padding: 34px 30px; }",
  ".hero h1 { margin: 0 0 8px; font-size: 40px; line-height: 1.15; }",
  ".hero p { margin: 0; color: #cbd5e1; max-width: 660px; font-size: 17px; }",
  ".hero .strip { margin-top: 20px; display: flex; flex-wrap: wrap; gap: 8px; }",
  ".hero .strip span { background: rgba(255,255,255,.12); border: 1px solid rgba(255,255,255,.25); padding: 6px 12px; border-radius: 999px; font-size: 13px; }",
  ".nav { display: flex; flex-wrap: wrap; gap: 16px; margin: 18px 2px 0; }",
  ".nav a { color: #0f766e; font-weight: 600; text-decoration: none; }",
  "h2 { font-size: 24px; margin: 34px 0 6px; }",
  ".lede { color: #475569; margin: 0 0 16px; }",
  ".cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; }",
  ".card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px 18px; }",
  ".card .label { font-size: 13px; color: #64748b; text-transform: uppercase; letter-spacing: .04em; }",
  ".card .value { font-size: 36px; font-weight: 800; line-height: 1.1; margin: 6px 0 2px; }",
  ".card .value small { font-size: 16px; font-weight: 600; color: #475569; }",
  ".card .meta { font-size: 13px; color: #64748b; }",
  ".card .note { font-size: 13px; color: #475569; margin: 8px 0 0; }",
  ".panel { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; }",
  ".panel svg { width: 100%; height: auto; display: block; }",
  ".tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }",
  ".tab { border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 999px; padding: 8px 14px; font-size: 14px; cursor: pointer; }",
  ".tab.active { background: #0f2a43; color: #ffffff; border-color: #0f2a43; }",
  ".blurb { color: #334155; margin: 14px 0 0; }",
  "details { margin-top: 14px; }",
  "summary { cursor: pointer; color: #0f766e; font-weight: 600; }",
  "table { border-collapse: collapse; width: 100%; margin-top: 10px; font-size: 14px; }",
  "th, td { border: 1px solid #e2e8f0; padding: 7px 10px; text-align: right; }",
  "th:first-child, td:first-child { text-align: left; }",
  "thead th { background: #f8fafc; }",
  ".highlights { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }",
  ".hl { background: #ffffff; border: 1px solid #e2e8f0; border-left: 5px solid #b45309; border-radius: 12px; padding: 16px 18px; }",
  ".hl h3 { margin: 0 0 6px; font-size: 17px; }",
  ".hl p { margin: 0; color: #475569; font-size: 14px; }",
  ".sources { font-size: 14px; color: #475569; }",
  ".sources li { margin-bottom: 6px; }",
  "footer { margin-top: 36px; color: #64748b; font-size: 13px; }",
  ".chart-label { fill: #64748b; font-size: 13px; }",
  ".chart-value { fill: #0f172a; font-size: 13px; font-weight: 600; }",
  ".bar { fill: #0f766e; }",
  ".line { fill: none; stroke: #b45309; stroke-width: 2.5; }",
  ".dot { fill: #b45309; }",
  ".grid-line { stroke: #e2e8f0; stroke-width: 1; }",
  ".zero-line { stroke: #94a3b8; stroke-width: 1; stroke-dasharray: 5 4; }",
  "@media (max-width: 640px) { .hero h1 { font-size: 30px; } .hero { padding: 24px 20px; } .card .value { font-size: 30px; } }",
].join("\n");

function indicatorCards(): string {
  return INDICATORS.map(
    (ind) =>
      `<article class="card"><div class="label">${esc(ind.label)}</div>` +
      `<div class="value">${esc(ind.value)} <small>${esc(ind.unit)}</small></div>` +
      `<div class="meta">${esc(ind.year)} · ${esc(ind.source)}</div>` +
      `<p class="note">${esc(ind.note)}</p></article>`,
  ).join("\n");
}

function trendSection(): string {
  const first = SERIES[0];
  const tabs = SERIES.map(
    (s) =>
      `<button type="button" class="tab${s.id === first.id ? " active" : ""}" data-id="${s.id}" onclick="showSeries('${s.id}')">${esc(s.title)}</button>`,
  ).join("\n");
  return (
    `<section id="tren"><h2>Tren 2019–2024</h2>` +
    `<p class="lede">Empat rangkaian tahunan dari publikasi BPS. Pilih indikator untuk melihat grafiknya; angka lengkap tersedia di bawah grafik.</p>` +
    `<div class="panel"><div class="tabs">${tabs}</div>` +
    `<div id="trend-chart">${lineChart(first)}</div>` +
    `<p class="blurb" id="trend-blurb">${esc(first.blurb)}</p>` +
    `<details><summary>Lihat angka lengkap</summary><div id="trend-table">${seriesTable(first)}</div></details>` +
    `</div></section>`
  );
}

function highlightsSection(): string {
  const items = [
    {
      title: "Pulih dari kontraksi",
      text: "Ekonomi menyusut 2,07% pada 2020, tahun pertama pandemi. Tiga tahun berikutnya pertumbuhan kembali di atas 5%: 5,31% pada 2022, 5,05% pada 2023, dan 5,03% pada 2024.",
    },
    {
      title: "Kemiskinan di titik terendah",
      text: "Tingkat kemiskinan sempat naik ke 10,14% pada Maret 2021, lalu turun setiap tahun. Pengukuran September 2024 mencatat 8,57% — terendah sepanjang pencatatan BPS.",
    },
    {
      title: "Pengangguran membaik",
      text: "Tingkat pengangguran terbuka mencapai 7,07% pada Agustus 2020 dan membaik tiap tahun hingga 4,91% pada Agustus 2024, lebih rendah dari level sebelum pandemi (5,28% pada 2019).",
    },
  ];
  const cards = items
    .map(
      (item) =>
        `<article class="hl"><h3>${esc(item.title)}</h3><p>${esc(item.text)}</p></article>`,
    )
    .join("\n");
  return (
    `<section id="sorotan"><h2>Sorotan</h2>` +
    `<p class="lede">Tiga cerita dari angka-angka di atas.</p>` +
    `<div class="highlights">${cards}</div></section>`
  );
}

function aboutSection(): string {
  return (
    `<section id="tentang"><h2>Tentang data</h2><div class="panel sources">` +
    `<p>Seluruh angka di situs ini tertanam di dalam program dan tidak diambil dari jaringan saat situs berjalan. Angka dibulatkan untuk dibaca; BPS dapat merevisi angka dalam publikasi berikutnya.</p>` +
    `<ul>` +
    `<li><strong>BPS (Badan Pusat Statistik):</strong> Sensus Penduduk 2020, produk domestik bruto, Survei Sosial Ekonomi Nasional (kemiskinan), Sakernas (pengangguran), dan indeks harga konsumen (inflasi) serta indeks pembangunan manusia.</li>` +
    `<li><strong>Bank Dunia:</strong> World Development Indicators — estimasi penduduk 2024.</li>` +
    `<li><strong>Kemendagri:</strong> jumlah provinsi, termasuk empat provinsi baru di Papua yang dibentuk pada 2022.</li>` +
    `</ul>` +
    `<p>Sebaran penduduk dihitung dari jumlah per kelompok pulau pada Sensus Penduduk 2020 (total 270,2 juta jiwa); persentase dihitung oleh program dari angka-angka tersebut.</p>` +
    `</div></section>`
  );
}

function buildPage(): string {
  const charts: Record<string, string> = {};
  const tables: Record<string, string> = {};
  const blurbs: Record<string, string> = {};
  for (const s of SERIES) {
    charts[s.id] = lineChart(s);
    tables[s.id] = seriesTable(s);
    blurbs[s.id] = s.blurb;
  }
  const script = [
    "var CHARTS = " + JSON.stringify(charts) + ";",
    "var TABLES = " + JSON.stringify(tables) + ";",
    "var BLURBS = " + JSON.stringify(blurbs) + ";",
    "function showSeries(id) {",
    "  document.getElementById('trend-chart').innerHTML = CHARTS[id];",
    "  document.getElementById('trend-table').innerHTML = TABLES[id];",
    "  document.getElementById('trend-blurb').textContent = BLURBS[id];",
    "  var buttons = document.querySelectorAll('.tab');",
    "  for (var i = 0; i < buttons.length; i++) {",
    "    buttons[i].classList.toggle('active', buttons[i].getAttribute('data-id') === id);",
    "  }",
    "}",
  ].join("\n");
  return (
    `<!DOCTYPE html>\n<html lang="id">\n<head>\n<meta charset="utf-8">\n` +
    `<meta name="viewport" content="width=device-width, initial-scale=1">\n` +
    `<title>Statistik Indonesia — Data Nasional</title>\n` +
    `<meta name="description" content="Indikator utama, sebaran penduduk, dan tren statistik nasional Indonesia dari sumber resmi.">\n` +
    `<style>\n${CSS}\n</style>\n</head>\n<body>\n<div class="wrap">\n` +
    `<header class="hero"><h1>Statistik Indonesia</h1>` +
    `<p>Angka-angka utama tentang Indonesia — penduduk, ekonomi, kemiskinan, pengangguran, dan inflasi — dari sumber resmi, dijelaskan dengan jernih.</p>` +
    `<div class="strip"><span>38 provinsi</span><span>17.508 pulau</span><span>270,2 juta jiwa (Sensus 2020)</span><span>Data terakhir: 2024</span></div></header>\n` +
    `<nav class="nav"><a href="#indikator">Indikator</a><a href="#sebaran">Sebaran penduduk</a><a href="#tren">Tren</a><a href="#sorotan">Sorotan</a><a href="#tentang">Tentang data</a></nav>\n` +
    `<section id="indikator"><h2>Indikator utama</h2>` +
    `<p class="lede">Sembilan angka yang merangkum kondisi Indonesia hari ini.</p>` +
    `<div class="cards">\n${indicatorCards()}\n</div></section>\n` +
    `<section id="sebaran"><h2>Sebaran penduduk</h2>` +
    `<p class="lede">Jawa dihuni lebih dari separuh penduduk Indonesia. Data: Sensus Penduduk 2020, BPS.</p>` +
    `<div class="panel">${barChart()}</div></section>\n` +
    `${trendSection()}\n` +
    `${highlightsSection()}\n` +
    `${aboutSection()}\n` +
    `<footer>Statistik Indonesia — dibuat untuk bounty make.fun &ldquo;Make the best national statistics site&rdquo;. Sumber: BPS, Bank Dunia, Kemendagri.</footer>\n` +
    `</div>\n<script>\n${script}\n</script>\n</body>\n</html>\n`
  );
}

function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? join(process.cwd(), "out");
  mkdirSync(outDir, { recursive: true });
  const html = buildPage();
  writeFileSync(join(outDir, "index.html"), html, "utf8");
  console.log(`wrote index.html (${html.length} bytes)`);
}

main();
