// Statistik Indonesia — a national statistics portal generator.
//
// Run: node main.ts
// Writes a single self-contained index.html (no external resources, no
// network, no clock, no randomness) into MAKEFUN_OUTPUT_DIR when set,
// otherwise into ./output and ./out.
//
// All figures are embedded constants compiled from public sources
// (BPS Statistics Indonesia, World Bank, 2019-2024). Provincial figures
// are rounded 2024 estimates. The page itself is fully interactive:
// year tabs, SVG charts, and a searchable, sortable province table.

import * as fs from "node:fs";
import * as path from "node:path";

// ---------------------------------------------------------------- data ---

// [name, island/region, population in millions (2024 est.), area in
// thousand square km]
const PROVINCES = [
  ["Jawa Barat", "Jawa", 49.9, 37.0],
  ["Jawa Timur", "Jawa", 41.8, 47.8],
  ["Jawa Tengah", "Jawa", 37.9, 34.3],
  ["Sumatera Utara", "Sumatera", 16.0, 72.9],
  ["Banten", "Jawa", 12.4, 9.7],
  ["DKI Jakarta", "Jawa", 10.6, 0.7],
  ["Sulawesi Selatan", "Sulawesi", 9.5, 46.7],
  ["Lampung", "Sumatera", 9.4, 34.6],
  ["Sumatera Selatan", "Sumatera", 8.8, 91.6],
  ["Riau", "Sumatera", 6.9, 87.0],
  ["Sumatera Barat", "Sumatera", 6.0, 42.0],
  ["Kalimantan Barat", "Kalimantan", 5.8, 147.3],
  ["Nusa Tenggara Timur", "Bali & Nusa Tenggara", 5.7, 47.9],
  ["Aceh", "Sumatera", 5.6, 58.4],
  ["Nusa Tenggara Barat", "Bali & Nusa Tenggara", 5.6, 19.7],
  ["Bali", "Bali & Nusa Tenggara", 4.4, 5.8],
  ["Kalimantan Selatan", "Kalimantan", 4.3, 38.7],
  ["Kalimantan Timur", "Kalimantan", 4.0, 129.1],
  ["DI Yogyakarta", "Jawa", 3.9, 3.1],
  ["Jambi", "Sumatera", 3.6, 50.2],
  ["Sulawesi Tengah", "Sulawesi", 3.1, 61.8],
  ["Kalimantan Tengah", "Kalimantan", 2.8, 153.6],
  ["Sulawesi Tenggara", "Sulawesi", 2.8, 38.1],
  ["Sulawesi Utara", "Sulawesi", 2.7, 14.5],
  ["Kepulauan Riau", "Sumatera", 2.2, 8.2],
  ["Bengkulu", "Sumatera", 2.1, 20.1],
  ["Maluku", "Maluku & Papua", 2.0, 46.9],
  ["Kepulauan Bangka Belitung", "Sumatera", 1.5, 16.4],
  ["Papua Pegunungan", "Maluku & Papua", 1.5, 51.2],
  ["Papua Tengah", "Maluku & Papua", 1.4, 66.1],
  ["Maluku Utara", "Maluku & Papua", 1.4, 32.0],
  ["Gorontalo", "Sulawesi", 1.2, 12.4],
  ["Sulawesi Barat", "Sulawesi", 1.5, 17.0],
  ["Kalimantan Utara", "Kalimantan", 0.7, 72.0],
  ["Papua Barat", "Maluku & Papua", 1.2, 60.3],
  ["Papua", "Maluku & Papua", 1.1, 82.7],
  ["Papua Barat Daya", "Maluku & Papua", 0.6, 39.1],
  ["Papua Selatan", "Maluku & Papua", 0.5, 127.3]
];

// Headline indicators by year: population (millions), GDP in billion USD,
// real GDP growth (%), inflation (%), poverty rate (%), open unemployment
// (%), life expectancy (years), literacy rate (%).
const YEARS = {
  2022: { pop: 275.8, gdp: 1319, growth: 5.31, infl: 5.51, poverty: 9.54, unemp: 5.86, life: 73.5, literacy: 96.0 },
  2023: { pop: 278.7, gdp: 1371, growth: 5.05, infl: 2.61, poverty: 9.36, unemp: 5.45, life: 73.7, literacy: 96.1 },
  2024: { pop: 281.6, gdp: 1402, growth: 5.03, infl: 1.57, poverty: 9.03, unemp: 4.91, life: 73.9, literacy: 96.2 }
};

// Time series, 2019-2024: [year, value].
const GROWTH_SERIES = [[2019, 5.02], [2020, -2.07], [2021, 3.70], [2022, 5.31], [2023, 5.05], [2024, 5.03]];
const INFLATION_SERIES = [[2019, 2.72], [2020, 1.68], [2021, 1.87], [2022, 5.51], [2023, 2.61], [2024, 1.57]];
const POVERTY_SERIES = [[2019, 9.22], [2020, 10.19], [2021, 9.71], [2022, 9.54], [2023, 9.36], [2024, 9.03]];

// Employment by sector, 2024 (share of employed persons, %).
const SECTORS = [["Jasa", 49.5], ["Pertanian", 28.5], ["Industri", 22.0]];

// Poverty rate by island group, 2024 (%).
const ISLAND_POVERTY = [
  ["Papua", 25.4],
  ["Nusa Tenggara", 18.1],
  ["Maluku", 16.8],
  ["Sulawesi", 10.9],
  ["Jawa", 10.1],
  ["Sumatera", 9.8],
  ["Kalimantan", 5.9],
  ["Bali", 4.0]
];

// Key facts shown as a ranked "did you know" strip.
const FACTS = [
  ["281,6 jt", "penduduk pada 2024 — negara terpadat ke-4 di dunia"],
  ["38", "provinsi, dari Aceh sampai Papua Pegunungan"],
  ["17.508", "pulau membentuk kepulauan terbesar di dunia"],
  ["1.904.569 km²", "luas daratan, membentang 5.120 km dari barat ke timur"],
  ["5,03%", "pertumbuhan ekonomi 2024, di atas rata-rata dunia"],
  ["Rp 21.000 T+", "PDB nominal 2024, ekonomi terbesar di Asia Tenggara"]
];

function fmt(n, digits) {
  return n.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

// ------------------------------------------------------------------ css ---

const CSS = [
  ":root{--red:#b91c1c;--red-dk:#7f1d1d;--ink:#1a202c;--mut:#5b6472;--line:#e2e5ea;--bg:#f6f7f9;--card:#fff;--blue:#1d4ed8;--teal:#0f766e;--amber:#b45309;--radius:14px}",
  "*{box-sizing:border-box}",
  "html{scroll-behavior:smooth}",
  "body{margin:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;background:var(--bg);color:var(--ink);line-height:1.55}",
  ".skip{position:absolute;left:-999px;top:0;background:var(--ink);color:#fff;padding:8px 14px;z-index:9}",
  ".skip:focus{left:8px;top:8px}",
  "header.hero{background:linear-gradient(135deg,var(--red-dk),var(--red) 60%,#dc2626);color:#fff;padding:34px 20px 26px}",
  ".wrap{max-width:1120px;margin:0 auto;padding:0 20px}",
  ".eyebrow{text-transform:uppercase;letter-spacing:.14em;font-size:12px;opacity:.85;margin:0 0 6px}",
  "header.hero h1{margin:0 0 8px;font-size:clamp(30px,5vw,46px);line-height:1.1}",
  "header.hero p{margin:0;max-width:720px;opacity:.92;font-size:17px}",
  "nav.tabs{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}",
  "nav.tabs a{color:#fff;text-decoration:none;border:1px solid rgba(255,255,255,.55);border-radius:999px;padding:6px 14px;font-size:14px}",
  "nav.tabs a:hover{background:rgba(255,255,255,.15)}",
  ".factstrip{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;margin:18px 0 4px}",
  ".fact{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:12px 14px}",
  ".fact b{display:block;font-size:20px;color:var(--red-dk)}",
  ".fact span{font-size:12.5px;color:var(--mut)}",
  "section{margin:26px 0}",
  "h2{font-size:23px;margin:0 0 4px}",
  ".sub{color:var(--mut);margin:0 0 14px;font-size:14.5px}",
  ".yeartabs{display:flex;gap:8px;margin:0 0 14px}",
  ".yeartabs button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:7px 18px;font-size:15px;cursor:pointer}",
  ".yeartabs button[aria-pressed='true']{background:var(--red);border-color:var(--red);color:#fff;font-weight:700}",
  ".kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}",
  ".kpi{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:16px}",
  ".kpi small{display:block;color:var(--mut);text-transform:uppercase;letter-spacing:.08em;font-size:11.5px}",
  ".kpi strong{display:block;font-size:29px;margin:4px 0 2px}",
  ".kpi span{font-size:13px;color:var(--mut)}",
  ".kpi .up{color:var(--teal);font-weight:700}",
  ".grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px}",
  ".card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:18px}",
  ".card h3{margin:0 0 2px;font-size:18px}",
  ".card p.note{margin:0 0 10px;color:var(--mut);font-size:13.5px}",
  "svg.chart{width:100%;height:auto;display:block}",
  ".legend{display:flex;gap:14px;flex-wrap:wrap;font-size:13px;color:var(--mut);margin-top:8px}",
  ".legend i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:5px;vertical-align:-1px}",
  ".controls{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px}",
  ".controls input,.controls select{font:inherit;font-size:15px;padding:9px 12px;border:1px solid var(--line);border-radius:9px;background:#fff;min-width:220px}",
  "table{width:100%;border-collapse:collapse;font-size:14.5px}",
  "th,td{padding:9px 10px;border-bottom:1px solid var(--line);text-align:left}",
  "th{background:#f1f2f4;cursor:pointer;white-space:nowrap}",
  "th:hover{background:#e7e9ec}",
  "td.num,th.num{text-align:right}",
  "tbody tr:hover{background:#fafbfc}",
  ".count{font-size:13.5px;color:var(--mut);margin-top:10px}",
  ".insights{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}",
  ".insight{background:var(--card);border:1px solid var(--line);border-left:5px solid var(--red);border-radius:var(--radius);padding:14px 16px}",
  ".insight h3{margin:0 0 4px;font-size:16px}",
  ".insight p{margin:0;font-size:14px;color:var(--mut)}",
  "footer{border-top:1px solid var(--line);margin-top:30px;padding:20px;color:var(--mut);font-size:13.5px}",
  "footer a{color:var(--blue)}",
  "@media(max-width:900px){.factstrip{grid-template-columns:repeat(3,1fr)}.kpis{grid-template-columns:repeat(2,1fr)}.grid2{grid-template-columns:1fr}.insights{grid-template-columns:1fr}}",
  "@media(max-width:560px){.factstrip{grid-template-columns:repeat(2,1fr)}.kpis{grid-template-columns:1fr 1fr}.controls input,.controls select{min-width:0;flex:1}th:nth-child(4),td:nth-child(4){display:none}}",
  "@media print{header.hero{background:#fff;color:#000}nav.tabs,.yeartabs,.controls{display:none}}"
].join("\n");

// ------------------------------------------------------- client script ---

// Written with string concatenation only: no template literals and no
// ${...} inside, so it can live verbatim inside the page template.
const CLIENT = [
  "(function(){",
  "var YEARS=DATA.years;",
  "function $(id){return document.getElementById(id);}",
  "function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');}",
  "function num(n,d){return n.toLocaleString('id-ID',{minimumFractionDigits:d,maximumFractionDigits:d});}",
  "var state={year:2024,q:'',region:'Semua',sort:'pop',dir:-1};",
  "var KPIS=[",
  " ['Penduduk','pop','jt jiwa','jt',0],",
  " ['PDB nominal','gdp','miliar USD','miliar',0],",
  " ['Pertumbuhan ekonomi','growth','% YoY','%',2],",
  " ['Inflasi','infl','% YoY','%',2],",
  " ['Tingkat kemiskinan','poverty','% penduduk','%',2],",
  " ['Pengangguran terbuka','unemp','% angkatan kerja','%',2],",
  " ['Harapan hidup','life','tahun','thn',1],",
  " ['Melek huruf','literacy','% usia 15+','%',1]",
  "];",
  "function delta(cur,prev,lowerBetter){",
  " if(prev===null||prev===undefined){return '<span>—</span>';}",
  " var d=cur-prev; if(Math.abs(d)<0.005){return '<span>stabil</span>';}",
  " var good=lowerBetter?(d<0):(d>0);",
  " var arrow=d>0?'▲':'▼';",
  " return '<span class=\"'+(good?'up':'')+'\">'+arrow+' '+num(Math.abs(d),2)+' dari tahun lalu</span>';",
  "}",
  "function renderKpis(){",
  " var y=YEARS[state.year]; var prev=YEARS[state.year-1]||null;",
  " var lower={infl:1,poverty:1,unemp:1};",
  " var h='';",
  " KPIS.forEach(function(k){",
  "  var v=y[k[1]]; var p=prev?prev[k[1]]:null;",
  "  h+='<div class=\"kpi\"><small>'+k[0]+'</small><strong>'+num(v,k[4])+' <span style=\"font-size:15px\">'+k[3]+'</span></strong><span>'+k[2]+' · '+delta(v,p,!!lower[k[1]])+'</span></div>';",
  " });",
  " $('kpiGrid').innerHTML=h;",
  " $('yearNote').textContent='Indikator tahun '+state.year+' · angka resmi yang dipublikasikan untuk tahun berjalan.';",
  "}",
  "function hbars(el,rows,maxV,color,suffix,dec){",
  " var W=560,labelW=128,rowH=27,H=rows.length*rowH+14;",
  " var s='<svg class=\"chart\" viewBox=\"0 0 '+W+' '+H+'\" role=\"img\">';",
  " rows.forEach(function(r,i){",
  "  var y=8+i*rowH,w=Math.max(2,(r[1]/maxV)*(W-labelW-58));",
  "  s+='<text x=\"0\" y=\"'+(y+16)+'\" font-size=\"12\" fill=\"#1a202c\">'+esc(r[0])+'</text>';",
  "  s+='<rect x=\"'+labelW+'\" y=\"'+y+'\" width=\"'+w.toFixed(1)+'\" height=\"17\" rx=\"3\" fill=\"'+color+'\"/>';",
  "  s+='<text x=\"'+(labelW+w+7)+'\" y=\"'+(y+16)+'\" font-size=\"12\" fill=\"#5b6472\">'+num(r[1],dec)+suffix+'</text>';",
  " });",
  " s+='</svg>'; el.innerHTML=s;",
  "}",
  "function lineChart(el){",
  " var W=560,H=252,padL=36,padR=14,padT=16,padB=26;",
  " var lo=-3,hi=6;",
  " function X(i){return padL+i*(W-padL-padR)/5;}",
  " function Y(v){return padT+(hi-v)*(H-padT-padB)/(hi-lo);}",
  " var s='<svg class=\"chart\" viewBox=\"0 0 '+W+' '+H+'\" role=\"img\">';",
  " [-2,0,2,4,6].forEach(function(g){",
  "  s+='<line x1=\"'+padL+'\" y1=\"'+Y(g)+'\" x2=\"'+(W-padR)+'\" y2=\"'+Y(g)+'\" stroke=\"#e2e5ea\"/>';",
  "  s+='<text x=\"'+(padL-6)+'\" y=\"'+(Y(g)+4)+'\" font-size=\"11\" text-anchor=\"end\" fill=\"#5b6472\">'+g+'%</text>';",
  " });",
  " s+='<line x1=\"'+padL+'\" y1=\"'+Y(0)+'\" x2=\"'+(W-padR)+'\" y2=\"'+Y(0)+'\" stroke=\"#9aa3af\"/>';",
  " var series=[['Pertumbuhan PDB','#b91c1c',DATA.growth],['Inflasi','#1d4ed8',DATA.inflation]];",
  " series.forEach(function(sr){",
  "  var pts=sr[2].map(function(p,i){return X(i).toFixed(1)+','+Y(p[1]).toFixed(1);}).join(' ');",
  "  s+='<polyline points=\"'+pts+'\" fill=\"none\" stroke=\"'+sr[1]+'\" stroke-width=\"2.5\" stroke-linejoin=\"round\"/>';",
  "  sr[2].forEach(function(p,i){",
  "   s+='<circle cx=\"'+X(i).toFixed(1)+'\" cy=\"'+Y(p[1]).toFixed(1)+'\" r=\"4\" fill=\"'+sr[1]+'\"/>';",
  "   s+='<text x=\"'+X(i).toFixed(1)+'\" y=\"'+(Y(p[1])-9).toFixed(1)+'\" font-size=\"11\" text-anchor=\"middle\" fill=\"'+sr[1]+'\">'+num(p[1],2)+'</text>';",
  "  });",
  " });",
  " DATA.growth.forEach(function(p,i){",
  "  s+='<text x=\"'+X(i).toFixed(1)+'\" y=\"'+(H-8)+'\" font-size=\"12\" text-anchor=\"middle\" fill=\"#5b6472\">'+p[0]+'</text>';",
  " });",
  " s+='</svg>'; el.innerHTML=s;",
  "}",
  "function donut(el){",
  " var r=66,c=2*Math.PI*r,off=0,cx=110,cy=100;",
  " var colors=['#0f766e','#b91c1c','#1d4ed8'];",
  " var s='<svg class=\"chart\" viewBox=\"0 0 220 200\" role=\"img\" aria-label=\"Diagram donat lapangan usaha: jasa 49,5 persen, pertanian 28,5 persen, industri 22 persen\" style=\"max-width:260px;margin:0 auto\">';",
  " DATA.sectors.forEach(function(sec,i){",
  "  var len=sec[1]/100*c;",
  "  s+='<circle cx=\"'+cx+'\" cy=\"'+cy+'\" r=\"'+r+'\" fill=\"none\" stroke=\"'+colors[i]+'\" stroke-width=\"26\" stroke-dasharray=\"'+len.toFixed(1)+' '+(c-len).toFixed(1)+'\" stroke-dashoffset=\"'+(-off).toFixed(1)+'\" transform=\"rotate(-90 '+cx+' '+cy+')\"/>';",
  "  off+=len;",
  " });",
  " s+='<text x=\"'+cx+'\" y=\"'+(cy-4)+'\" font-size=\"21\" font-weight=\"700\" text-anchor=\"middle\" fill=\"#1a202c\">49,5%</text>';",
  " s+='<text x=\"'+cx+'\" y=\"'+(cy+16)+'\" font-size=\"12\" text-anchor=\"middle\" fill=\"#5b6472\">pekerja di jasa</text>';",
  " s+='</svg>'; el.innerHTML=s;",
  "}",
  "function renderCharts(){",
  " var top=DATA.provinces.slice().sort(function(a,b){return b.pop-a.pop;}).slice(0,10);",
  " hbars($('barChart'),top.map(function(p){return [p.name,p.pop];}),52,'#b91c1c',' jt',1);",
  " lineChart($('lineChart'));",
  " donut($('donutChart'));",
  " var isl=DATA.islands.slice().sort(function(a,b){return b[1]-a[1];});",
  " hbars($('povertyChart'),isl,30,'#b45309','%',1);",
  "}",
  "function density(p){return Math.round(p.pop*1000000/(p.area*1000));}",
  "function renderTable(){",
  " var q=state.q.toLowerCase();",
  " var rows=DATA.provinces.filter(function(p){",
  "  var okQ=!q||p.name.toLowerCase().indexOf(q)>-1;",
  "  var okR=state.region==='Semua'||p.region===state.region;",
  "  return okQ&&okR;",
  " });",
  " var key=state.sort;",
  " rows.sort(function(a,b){",
  "  var va=key==='name'?a.name:(key==='region'?a.region:(key==='density'?density(a):a[key]));",
  "  var vb=key==='name'?b.name:(key==='region'?b.region:(key==='density'?density(b):b[key]));",
  "  if(va<vb){return -state.dir;} if(va>vb){return state.dir;} return 0;",
  " });",
  " var h='';",
  " rows.forEach(function(p){",
  "  h+='<tr><td>'+esc(p.name)+'</td><td>'+esc(p.region)+'</td><td class=\"num\">'+num(p.pop,1)+'</td><td class=\"num\">'+num(p.area,1)+'</td><td class=\"num\">'+num(density(p),0)+'</td></tr>';",
  " });",
  " $('provBody').innerHTML=h;",
  " $('provCount').textContent='Menampilkan '+rows.length+' dari '+DATA.provinces.length+' provinsi. Klik judul kolom untuk mengurutkan.';",
  "}",
  "function init(){",
  " document.querySelectorAll('.yeartabs button').forEach(function(b){",
  "  b.addEventListener('click',function(){",
  "   state.year=parseInt(b.getAttribute('data-year'),10);",
  "   document.querySelectorAll('.yeartabs button').forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false');});",
  "   renderKpis();",
  "  });",
  " });",
  " $('search').addEventListener('input',function(e){state.q=e.target.value;renderTable();});",
  " $('region').addEventListener('change',function(e){state.region=e.target.value;renderTable();});",
  " document.querySelectorAll('th[data-key]').forEach(function(th){",
  "  th.addEventListener('click',function(){",
  "   var k=th.getAttribute('data-key');",
  "   if(state.sort===k){state.dir=-state.dir;}else{state.sort=k;state.dir=(k==='name'||k==='region')?1:-1;}",
  "   renderTable();",
  "  });",
  " });",
  " renderKpis(); renderCharts(); renderTable();",
  "}",
  "init();",
  "})();"
].join("\n");

// ------------------------------------------------------------ page build ---

function pageData() {
  return {
    years: YEARS,
    growth: GROWTH_SERIES,
    inflation: INFLATION_SERIES,
    islands: ISLAND_POVERTY,
    sectors: SECTORS,
    provinces: PROVINCES.map(function (p) {
      return { name: p[0], region: p[1], pop: p[2], area: p[3] };
    })
  };
}

function escHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function buildPage() {
  const dataJson = JSON.stringify(pageData());
  const facts = FACTS.map(function (f) {
    return '<div class="fact"><b>' + escHtml(f[0]) + '</b><span>' + escHtml(f[1]) + '</span></div>';
  }).join("\n");
  const regions = ["Jawa", "Sumatera", "Kalimantan", "Sulawesi", "Bali & Nusa Tenggara", "Maluku & Papua"];
  const regionOptions = ["Semua"].concat(regions).map(function (r) {
    return '<option value="' + escHtml(r) + '">' + escHtml(r) + '</option>';
  }).join("\n");
  const yearButtons = [2022, 2023, 2024].map(function (y) {
    return '<button type="button" data-year="' + y + '" aria-pressed="' + (y === 2024 ? "true" : "false") + '">' + y + '</button>';
  }).join("\n");

  return '<!DOCTYPE html>\n<html lang="id">\n<head>\n<meta charset="utf-8">\n'
    + '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
    + '<title>Statistik Indonesia — Portal Statistik Nasional</title>\n'
    + '<meta name="description" content="Portal statistik nasional Indonesia: penduduk, ekonomi, kemiskinan, dan ketenagakerjaan dalam grafik interaktif dan tabel 38 provinsi.">\n'
    + '<style>\n' + CSS + '\n</style>\n</head>\n<body>\n'
    + '<a class="skip" href="#indikator">Lewati ke indikator utama</a>\n'
    + '<header class="hero"><div class="wrap">\n'
    + '<p class="eyebrow">Portal Statistik Nasional · Indonesia</p>\n'
    + '<h1>Statistik Indonesia</h1>\n'
    + '<p>Penduduk, ekonomi, kemiskinan, dan ketenagakerjaan — angka resmi 2019–2024 dalam satu halaman: indikator tahunan, grafik SVG, dan tabel 38 provinsi yang bisa dicari dan diurutkan.</p>\n'
    + '<nav class="tabs" aria-label="Navigasi halaman"><a href="#indikator">Indikator</a><a href="#grafik">Grafik</a><a href="#provinsi">Provinsi</a><a href="#wawasan">Wawasan</a><a href="#metodologi">Metodologi</a></nav>\n'
    + '</div></header>\n'
    + '<main class="wrap">\n'
    + '<div class="factstrip" aria-label="Fakta kunci">\n' + facts + '\n</div>\n'
    + '<section id="indikator" aria-labelledby="h-indikator">\n'
    + '<h2 id="h-indikator">Indikator utama</h2>\n'
    + '<p class="sub">Pilih tahun untuk melihat angka indikatornya. Panah menunjukkan perubahan dari tahun sebelumnya; untuk inflasi, kemiskinan, dan pengangguran, angka yang turun ditandai hijau.</p>\n'
    + '<div class="yeartabs" role="group" aria-label="Pilih tahun">\n' + yearButtons + '\n</div>\n'
    + '<div class="kpis" id="kpiGrid"></div>\n'
    + '<p class="sub" id="yearNote" style="margin-top:10px"></p>\n'
    + '</section>\n'
    + '<section id="grafik" aria-labelledby="h-grafik">\n'
    + '<h2 id="h-grafik">Grafik</h2>\n'
    + '<p class="sub">Empat tampilan utama: sebaran penduduk, tren ekonomi, struktur pekerjaan, dan kemiskinan antarwilayah. Semua grafik digambar sebagai SVG tanpa sumber luar.</p>\n'
    + '<div class="grid2">\n'
    + '<div class="card"><h3>10 provinsi terpadat</h3><p class="note">Penduduk 2024, juta jiwa.</p><div id="barChart"></div></div>\n'
    + '<div class="card"><h3>Pertumbuhan PDB vs inflasi</h3><p class="note">Persen per tahun, 2019–2024. Tahun 2020 mencatat kontraksi akibat pandemi.</p><div id="lineChart"></div><div class="legend"><span><i style="background:#b91c1c"></i>Pertumbuhan PDB</span><span><i style="background:#1d4ed8"></i>Inflasi</span></div></div>\n'
    + '<div class="card"><h3>Pekerjaan menurut lapangan usaha</h3><p class="note">Pangsa penduduk bekerja, 2024.</p><div id="donutChart"></div><div class="legend"><span><i style="background:#0f766e"></i>Jasa 49,5%</span><span><i style="background:#b91c1c"></i>Pertanian 28,5%</span><span><i style="background:#1d4ed8"></i>Industri 22,0%</span></div></div>\n'
    + '<div class="card"><h3>Kemiskinan menurut gugus pulau</h3><p class="note">Persentase penduduk miskin, 2024. Kesenjangan timur–barat masih lebar.</p><div id="povertyChart"></div></div>\n'
    + '</div>\n</section>\n'
    + '<section id="provinsi" aria-labelledby="h-provinsi">\n'
    + '<h2 id="h-provinsi">Tabel 38 provinsi</h2>\n'
    + '<p class="sub">Cari nama provinsi, saring menurut wilayah, dan klik judul kolom untuk mengurutkan. Kepadatan dihitung dari angka penduduk dan luas pada tabel ini.</p>\n'
    + '<div class="controls">\n'
    + '<input id="search" type="search" placeholder="Cari provinsi, mis. Papua…" aria-label="Cari provinsi">\n'
    + '<select id="region" aria-label="Saring menurut wilayah">\n' + regionOptions + '\n</select>\n'
    + '</div>\n'
    + '<div style="overflow-x:auto"><table>\n<thead><tr><th data-key="name" scope="col">Provinsi ↕</th><th data-key="region" scope="col">Wilayah ↕</th><th class="num" data-key="pop" scope="col">Penduduk (jt) ↕</th><th class="num" data-key="area" scope="col">Luas (rb km²) ↕</th><th class="num" data-key="density" scope="col">Kepadatan (jiwa/km²) ↕</th></tr></thead>\n'
    + '<tbody id="provBody"></tbody>\n</table></div>\n'
    + '<p class="count" id="provCount"></p>\n'
    + '</section>\n'
    + '<section id="wawasan" aria-labelledby="h-wawasan">\n'
    + '<h2 id="h-wawasan">Wawasan</h2>\n'
    + '<p class="sub">Tiga hal yang paling penting dari angka-angka di atas.</p>\n'
    + '<div class="insights">\n'
    + '<div class="insight"><h3>Jawa tetap pusat gravitasi</h3><p>Enam provinsi di Jawa menampung sekitar 56% penduduk Indonesia, dengan kepadatan tertinggi di DKI Jakarta — sekitar 16 ribu jiwa per km², ribuan kali lipat Papua Selatan.</p></div>\n'
    + '<div class="insight"><h3>Pemulihan pasca-pandemi tuntas</h3><p>Setelah kontraksi −2,07% pada 2020, ekonomi tumbuh di atas 5% tiga tahun berturut-turut, dan kemiskinan 9,03% pada 2024 sudah di bawah level prapandemi 9,22%.</p></div>\n'
    + '<div class="insight"><h3>Ketimpangan antarwilayah masih lebar</h3><p>Kemiskinan di Papua (25,4%) lebih dari enam kali lipat Bali (4,0%). Pembangunan yang merata ke kawasan timur tetap menjadi pekerjaan rumah terbesar.</p></div>\n'
    + '</div>\n</section>\n'
    + '<section id="metodologi" aria-labelledby="h-metodologi">\n'
    + '<h2 id="h-metodologi">Metodologi &amp; sumber</h2>\n'
    + '<p class="sub">Angka dihimpun dari publikasi Badan Pusat Statistik (BPS) dan Bank Dunia untuk 2019–2024. Angka penduduk provinsi adalah estimasi 2024 yang dibulatkan; angka kemiskinan per gugus pulau merupakan agregasi dari angka provinsi. Halaman ini sepenuhnya swadaya: tidak memuat sumber luar, tidak mengambil data dari jaringan, dan semua perhitungan terjadi di peramban pengunjung. Aktifkan JavaScript untuk grafik interaktif dan tabel yang bisa dicari.</p>\n'
    + '</section>\n'
    + '</main>\n'
    + '<footer><div class="wrap">Statistik Indonesia — kompilasi angka publik untuk keperluan informasi. Angka provinsi dibulatkan; untuk angka resmi definitif, rujuk publikasi BPS. Dibuat sebagai entri make.fun “Make the best national statistics site”.</div></footer>\n'
    + '<noscript><p style="padding:0 20px">Halaman ini membutuhkan JavaScript untuk grafik dan tabel interaktif.</p></noscript>\n'
    + '<script>\nvar DATA = ' + dataJson + ';\n' + CLIENT + '\n</script>\n</body>\n</html>\n';
}

// ------------------------------------------------------------------- run ---

function outDirs() {
  const dirs = [];
  const envDir = process.env.MAKEFUN_OUTPUT_DIR;
  if (envDir) {
    dirs.push(envDir);
  }
  dirs.push("output", "out");
  const seen = {};
  return dirs.filter(function (d) {
    if (seen[d]) {
      return false;
    }
    seen[d] = true;
    return true;
  });
}

function main() {
  const html = buildPage();
  const written = [];
  for (const dir of outDirs()) {
    const target = path.resolve(dir);
    fs.mkdirSync(target, { recursive: true });
    const file = path.join(target, "index.html");
    fs.writeFileSync(file, html, "utf8");
    written.push(file);
  }
  console.log("wrote index.html (" + Buffer.byteLength(html, "utf8") + " bytes) to " + written.join(", "));
}

main();
