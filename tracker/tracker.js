/* India Agricultural Electricity & Irrigation Tracker — interactive views.
   Reads ./data/data.csv and ./data/indicators.csv; no external libraries. */
(function () {
  'use strict';
  var BASE = (document.currentScript && document.currentScript.dataset.base) || '/tracker/';
  var C = { green: '#1F7A4D', amber: '#C27A1E', ink: '#1A1C1A', ink2: '#4a565c', muted: '#6b7177', faint: '#9a9382', rule: '#C9C3B0', nodata: '#EDE7D7', surface: '#FAF8F1' };
  // One-hue sequential ramps (light -> dark)
  var RAMP_G = ['#DCEBE1', '#B2D4BE', '#7FB596', '#4B9369', '#1F7A4D', '#0F5533'];
  var RAMP_A = ['#F6E7D0', '#EBC892', '#D9A04F', '#C27A1E', '#9A5A10', '#6E3D06'];

  var THEMES = [
    { id: 'elec', name: 'Farm electricity (CEA, 2023-24)', ids: ['ag_elec_gwh', 'ag_elec_share_pct', 'pumpsets_energised', 'ag_kwh_per_pumpset'] },
    { id: 'pumps', name: 'Pumps by energy source (Minor Irrigation Census, 2017-18)', ids: ['mi_diesel_share_pct', 'mi_gw_electric_pumps', 'mi_gw_diesel_pumps', 'mi_gw_solar_pumps', 'mi_sw_electric_pumps', 'mi_sw_diesel_pumps'] },
    { id: 'kusum', name: 'PM-KUSUM solar pumps (MNRE, to Dec 2025)', ids: ['kusum_b_installed', 'kusum_b_sanctioned', 'kusum_b_installed_pct_of_sanctioned', 'kusum_c_solarised', 'kusum_c_sanctioned_fls', 'kusum_c_sanctioned_ips', 'kusum_c_solarised_pct_of_sanctioned'] },
    { id: 'gw', name: 'Groundwater (CGWB, 2024)', ids: ['gw_stage_extraction_pct', 'gw_units_overexploited', 'gw_units_critical', 'gw_units_total', 'gw_irrigation_extraction_bcm'] }
  ];
  var SMALL_UT = { 'IN-AN': 1, 'IN-CH': 1, 'IN-DH': 1, 'IN-DL': 1, 'IN-LD': 1, 'IN-PY': 1 };
  var RATIO = { ag_elec_share_pct: 1, ag_kwh_per_pumpset: 1, mi_diesel_share_pct: 1, kusum_b_installed_pct_of_sanctioned: 1, kusum_c_solarised_pct_of_sanctioned: 1, gw_stage_extraction_pct: 1 };
  // Schematic tile grid (column, row). Tiles are equal-size squares: they show position, not area or boundaries.
  var TILES = {
    'IN-JK': [2, 0, 'J&K'], 'IN-LA': [3, 0, 'LA'],
    'IN-CH': [0, 1, 'CH'], 'IN-PB': [1, 1, 'PB'], 'IN-HP': [2, 1, 'HP'], 'IN-UK': [3, 1, 'UK'],
    'IN-RJ': [0, 2, 'RJ'], 'IN-HR': [1, 2, 'HR'], 'IN-DL': [2, 2, 'DL'], 'IN-UP': [3, 2, 'UP'], 'IN-BR': [4, 2, 'BR'], 'IN-SK': [5, 2, 'SK'], 'IN-AR': [7, 2, 'AR'],
    'IN-GJ': [0, 3, 'GJ'], 'IN-MP': [1, 3, 'MP'], 'IN-CG': [2, 3, 'CG'], 'IN-JH': [3, 3, 'JH'], 'IN-WB': [4, 3, 'WB'], 'IN-ML': [5, 3, 'ML'], 'IN-AS': [6, 3, 'AS'], 'IN-NL': [7, 3, 'NL'],
    'IN-DH': [0, 4, 'DH'], 'IN-MH': [1, 4, 'MH'], 'IN-TG': [2, 4, 'TG'], 'IN-OD': [3, 4, 'OD'], 'IN-TR': [5, 4, 'TR'], 'IN-MZ': [6, 4, 'MZ'], 'IN-MN': [7, 4, 'MN'],
    'IN-GA': [0, 5, 'GA'], 'IN-KA': [1, 5, 'KA'], 'IN-AP': [2, 5, 'AP'],
    'IN-LD': [0, 6, 'LD'], 'IN-KL': [1, 6, 'KL'], 'IN-TN': [2, 6, 'TN'], 'IN-PY': [3, 6, 'PY'], 'IN-AN': [5, 6, 'AN']
  };

  var D = { rows: [], ind: {}, byInd: {}, names: {}, india: {} };
  var S = { ind: 'ag_elec_gwh', state: 'IN-PB', uts: false, view: 'chart' };

  // ---------- utils ----------
  function $(s) { return document.querySelector(s); }
  function el(tag, attrs, kids) {
    var svg = /^(svg|g|rect|text|line|circle|path|title|pattern)$/.test(tag);
    var n = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
    for (var k in (attrs || {})) { if (attrs[k] != null) n.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function parseCSV(t) {
    var rows = [], row = [], f = '', q = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f.length || row.length) { row.push(f); rows.push(row); }
    var h = rows.shift();
    return rows.filter(function (r) { return r.length > 1; }).map(function (r) { var o = {}; h.forEach(function (k, j) { o[k] = r[j]; }); return o; });
  }
  function fmtCount(v) {
    var a = Math.abs(v);
    if (a >= 1e7) return (v / 1e7).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' crore';
    if (a >= 1e5) return (v / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' lakh';
    return v.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }
  function fmt(v, id, long) {
    if (v == null || isNaN(v)) return '—';
    var u = D.ind[id] ? D.ind[id].unit : '';
    if (u === '%') return v.toLocaleString('en-IN', { maximumFractionDigits: 1 }) + '%';
    if (u === 'GWh') return v.toLocaleString('en-IN', { maximumFractionDigits: v < 10 ? 2 : 0 }) + (long ? ' GWh' : '');
    if (u === 'bcm') return v.toLocaleString('en-IN', { maximumFractionDigits: 2 }) + (long ? ' bcm' : '');
    if (u === 'kWh per pumpset') return v.toLocaleString('en-IN', { maximumFractionDigits: 0 }) + (long ? ' kWh' : '');
    return fmtCount(v);
  }
  function niceTicks(max) {
    var raw = max / 4, mag = Math.pow(10, Math.floor(Math.log10(raw || 1))), f = raw / mag;
    var step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag, t = [];
    for (var v = step; v <= max * 1.0001; v += step) t.push(v);
    return t;
  }
  function prettyYear(y) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(y || '');
    if (!m) return y;
    return 'as on ' + (+m[3]) + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+m[2] - 1] + ' ' + m[1];
  }
  function shortName(n) { return n.replace('Dadra and Nagar Haveli and Daman and Diu', 'DNH & Daman Diu').replace('Andaman and Nicobar Islands', 'Andaman & Nicobar').replace('Jammu and Kashmir and Ladakh', 'J&K and Ladakh').replace('Jammu and Kashmir', 'J&K'); }
  var tip;
  function showTip(html, e) { tip.innerHTML = html; tip.style.opacity = 1; moveTip(e); }
  function moveTip(e) {
    var x = e.clientX + 14, y = e.clientY + 14, w = tip.offsetWidth, h = tip.offsetHeight;
    if (x + w > window.innerWidth - 8) x = e.clientX - w - 14;
    if (y + h > window.innerHeight - 8) y = e.clientY - h - 14;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function hideTip() { tip.style.opacity = 0; }
  function tipHTML(r, id) {
    var ind = D.ind[id];
    return '<b>' + esc(r.state) + '</b><span class="v">' + esc(fmt(r.value, id, true)) + '</span>' + esc(ind.name) +
      (r.rank ? '<span class="m">Rank ' + r.rank + ' of ' + r.of + ' · ' + esc(prettyYear(r.year)) + ' · ' + esc(r.source_id) + '</span>' : '<span class="m">' + esc(prettyYear(r.year)) + ' · ' + esc(r.source_id) + '</span>') +
      (/not meaningful|derived/.test(r.note) ? '<span class="m">' + esc(r.note.split('; ').filter(function (x) { return /not meaningful|derived/.test(x); }).join('; ')) + '</span>' : '');
  }

  // ---------- data ----------
  function rowsFor(id, withUT) {
    var list = (D.byInd[id] || []).filter(function (r) { return r.code !== 'IN' && r.value != null && (withUT || !SMALL_UT[r.code]); });
    list.sort(function (a, b) { return b.value - a.value; });
    list.forEach(function (r, i) { r.rank = i + 1; r.of = list.length; });
    return list;
  }
  function valueForTile(id, code) {
    var list = D.byInd[id] || [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i].code;
      if (c === code || (c.indexOf(';') > -1 && c.split(';').indexOf(code) > -1)) return list[i];
    }
    return null;
  }
  function bins(id, vals) {
    if (id === 'gw_stage_extraction_pct') return { ramp: [RAMP_A[0], RAMP_A[2], RAMP_A[3], RAMP_A[5]], cuts: [70, 90, 100], labels: ['Safe (≤70%)', 'Semi-critical (70–90%)', 'Critical (90–100%)', 'Over-exploited (>100%)'] };
    var v = vals.slice().sort(function (a, b) { return a - b; }), k = Math.min(5, v.length), cuts = [];
    for (var i = 1; i < k; i++) cuts.push(v[Math.floor(i * v.length / k)]);
    cuts = cuts.filter(function (c, i) { return i === 0 || c !== cuts[i - 1]; });
    var ramp = /^gw_/.test(id) ? RAMP_A : RAMP_G;
    var r = ramp.slice(ramp.length - cuts.length - 1);
    var labels = [];
    for (var j = 0; j <= cuts.length; j++) {
      var lo = j === 0 ? v[0] : cuts[j - 1], hi = j === cuts.length ? v[v.length - 1] : cuts[j];
      labels.push(fmt(lo, id) + ' – ' + fmt(hi, id));
    }
    return { ramp: r, cuts: cuts, labels: labels };
  }
  function colorOf(b, v) { var i = 0; while (i < b.cuts.length && v > b.cuts[i]) i++; return b.ramp[i]; }
  function inkOn(hex) { var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, bl = n & 255; return (0.299 * r + 0.587 * g + 0.114 * bl) > 150 ? C.ink : '#fff'; }

  // ---------- explorer ----------
  function drawExplorer() {
    var id = S.ind, ind = D.ind[id], list = rowsFor(id, S.uts);
    var india = D.india[id];
    $('#ex-title').textContent = ind.name;
    $('#ex-meta').textContent = ind.unit + ' · ' + (list[0] ? prettyYear(list[0].year) : '') + ' · source ' + ind.source_ids + (india ? ' · India: ' + fmt(india.value, id, true) : '');
    $('#ex-caveat').innerHTML = '<b>Definition.</b> ' + esc(ind.definition) + '<br><b>Read with care.</b> ' + esc(ind.caveats.replace(/see gaps\.md/g, 'see the methodology page'));
    drawTiles(id);
    if (S.view === 'chart') { $('#ex-bars').style.display = ''; $('#ex-table').style.display = 'none'; drawBars(id, list, india); }
    else { $('#ex-bars').style.display = 'none'; $('#ex-table').style.display = ''; drawTable(id, list); }
  }
  function drawTiles(id) {
    var host = $('#ex-map'); host.innerHTML = '';
    var all = (D.byInd[id] || []).filter(function (r) { return r.code !== 'IN' && r.value != null; });
    var b = bins(id, all.map(function (r) { return r.value; }));
    var T = 46, G = 4, W = 8 * (T + G), H = 7 * (T + G);
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Tile grid of Indian states coloured by ' + D.ind[id].name });
    Object.keys(TILES).forEach(function (code) {
      var t = TILES[code], r = valueForTile(id, code), fill = r ? colorOf(b, r.value) : C.nodata;
      var g = el('g', { class: 'tile' + (code === S.state ? ' sel' : ''), tabindex: 0 });
      g.appendChild(el('rect', { x: t[0] * (T + G), y: t[1] * (T + G), width: T, height: T, rx: 2, fill: fill }));
      g.appendChild(el('text', { x: t[0] * (T + G) + T / 2, y: t[1] * (T + G) + T / 2 + 4, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 500, fill: r ? inkOn(fill) : C.faint }, [t[2]]));
      var name = D.names[code] || code;
      g.addEventListener('mousemove', function (e) { showTip(r ? tipHTML(Object.assign({}, r, { rank: rankOf(id, r), of: rowsFor(id, S.uts).length }), id) : '<b>' + esc(name) + '</b><span class="m">No data for this indicator</span>', e); });
      g.addEventListener('mouseleave', hideTip);
      g.addEventListener('click', function () { selectState(code); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter') selectState(code); });
      svg.appendChild(g);
    });
    host.appendChild(svg);
    var lg = $('#ex-legend'); lg.innerHTML = '';
    b.ramp.forEach(function (c, i) { lg.appendChild(el('span', {}, [el('span', { class: 'sw', style: 'background:' + c }), b.labels[i]])); });
    lg.appendChild(el('span', {}, [el('span', { class: 'sw', style: 'background:' + C.nodata }), 'No data']));
  }
  function rankOf(id, r) { var l = rowsFor(id, S.uts); for (var i = 0; i < l.length; i++) if (l[i].code === r.code) return l[i].rank; return null; }
  function drawBars(id, list, india) {
    var host = $('#ex-bars'); host.innerHTML = '';
    var W = Math.max(320, host.clientWidth || 640), rowH = 22, top = 8, labW = Math.min(170, W * 0.36), right = 70;
    var H = top + list.length * rowH + 26;
    var max = Math.max.apply(null, list.map(function (r) { return r.value; }).concat(india && RATIO[S.ind] ? [india.value] : [0]));
    var x = function (v) { return labW + (W - labW - right) * (v / (max || 1)); };
    var svg = el('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'States ranked by ' + D.ind[id].name });
    // recessive gridlines
    niceTicks(max).forEach(function (tv) {
      var gx = x(tv);
      svg.appendChild(el('line', { x1: gx, x2: gx, y1: top, y2: H - 22, stroke: C.rule, 'stroke-width': 1 }));
      svg.appendChild(el('text', { x: gx, y: H - 6, 'text-anchor': 'middle', 'font-size': 11, fill: C.faint }, [fmt(tv, id)]));
    });
    svg.appendChild(el('line', { x1: labW, x2: labW, y1: top, y2: H - 22, stroke: '#cfc8b6', 'stroke-width': 1 }));
    list.forEach(function (r, i) {
      var y = top + i * rowH, sel = r.code === S.state || (r.code.indexOf(';') > -1 && r.code.split(';').indexOf(S.state) > -1);
      var g = el('g', { class: 'row' + (sel ? ' sel' : '') });
      g.appendChild(el('rect', { class: 'hit', x: 0, y: y, width: W, height: rowH, fill: 'transparent' }));
      g.appendChild(el('text', { class: 'lbl', x: labW - 10, y: y + rowH / 2 + 4, 'text-anchor': 'end', 'font-size': 12.5, fill: C.ink2 }, [shortName(r.state)]));
      var w = Math.max(1, x(r.value) - labW), bh = 12, by = y + (rowH - bh) / 2, rr = Math.min(2, w);
      g.appendChild(el('path', { d: 'M' + labW + ',' + by + 'h' + (w - rr) + 'a' + rr + ',' + rr + ' 0 0 1 ' + rr + ',' + rr + 'v' + (bh - 2 * rr) + 'a' + rr + ',' + rr + ' 0 0 1 -' + rr + ',' + rr + 'h-' + (w - rr) + 'z', fill: sel ? C.ink : (/^gw_/.test(id) ? C.amber : C.green) }));
      if (i < 3 || sel) g.appendChild(el('text', { x: x(r.value) + 6, y: y + rowH / 2 + 4, 'font-size': 12, fill: C.ink, 'font-weight': sel ? 600 : 400 }, [fmt(r.value, id)]));
      g.addEventListener('mousemove', function (e) { showTip(tipHTML(r, id), e); });
      g.addEventListener('mouseleave', hideTip);
      g.addEventListener('click', function () { selectState(r.code.split(';')[0]); });
      svg.appendChild(g);
    });
    if (india && RATIO[id]) {
      var ix = x(india.value);
      svg.appendChild(el('line', { x1: ix, x2: ix, y1: top - 4, y2: H - 22, stroke: C.amber, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }));
      var lx = ix + 5 > W - 80 ? ix - 5 : ix + 5;
      svg.appendChild(el('text', { x: lx, y: H - 24, 'text-anchor': ix + 5 > W - 80 ? 'end' : 'start', 'font-size': 11, fill: C.amber, 'font-weight': 600 }, ['India ' + fmt(india.value, id)]));
    }
    host.appendChild(svg);
  }
  function drawTable(id, list) {
    var host = $('#ex-table'); host.innerHTML = '';
    var t = el('table', { class: 'dt' });
    t.innerHTML = '<thead><tr><th class="num">#</th><th>State / UT</th><th class="num">' + esc(D.ind[id].unit) + '</th><th>Year</th><th>Note</th></tr></thead>';
    var tb = el('tbody');
    list.forEach(function (r) { tb.insertAdjacentHTML('beforeend', '<tr><td class="num">' + r.rank + '</td><td class="st">' + esc(r.state) + '</td><td class="num">' + esc(fmt(r.value, id)) + '</td><td>' + esc(prettyYear(r.year)) + '</td><td class="note">' + esc(r.note) + '</td></tr>'); });
    var ind = D.india[id];
    if (ind) tb.insertAdjacentHTML('beforeend', '<tr><td></td><td class="st"><b>India</b></td><td class="num"><b>' + esc(fmt(ind.value, id)) + '</b></td><td>' + esc(ind.year) + '</td><td class="note">' + esc(ind.note) + '</td></tr>');
    t.appendChild(tb); host.appendChild(t);
  }

  // ---------- state profile ----------
  function drawProfile() {
    var code = S.state, host = $('#pf-table'); host.innerHTML = '';
    $('#pf-name').textContent = D.names[code] || code;
    var t = el('table', { class: 'dt' });
    t.innerHTML = '<thead><tr><th>Indicator</th><th class="num">Value</th><th class="num">Rank</th><th class="num">India</th><th>Year</th></tr></thead>';
    var tb = el('tbody');
    THEMES.forEach(function (th) {
      tb.insertAdjacentHTML('beforeend', '<tr class="grp"><td colspan="5">' + esc(th.name) + '</td></tr>');
      th.ids.forEach(function (id) {
        if (!D.ind[id]) return;
        var r = valueForTile(id, code), all = rowsFor(id, true), rk = null;
        if (r) all.forEach(function (x) { if (x.code === r.code) rk = x.rank + ' / ' + x.of; });
        var combined = r && r.code.indexOf(';') > -1 ? ' <span class="note">(J&amp;K and Ladakh combined)</span>' : '';
        tb.insertAdjacentHTML('beforeend', '<tr><td class="st">' + esc(D.ind[id].name) + combined + '</td><td class="num">' + (r ? esc(fmt(r.value, id, true)) : '<span class="note">no data</span>') + '</td><td class="num">' + (rk || '—') + '</td><td class="num">' + (D.india[id] ? esc(fmt(D.india[id].value, id, true)) : '—') + '</td><td class="note">' + (r ? esc(r.year) : '') + '</td></tr>');
      });
    });
    t.appendChild(tb); host.appendChild(t);
  }
  function selectState(code) {
    S.state = code; $('#pf-select').value = code; writeHash();
    drawExplorer(); drawProfile(); drawScatter(); drawDiesel();
  }

  // ---------- story 1: groundwater vs farm electricity ----------
  function drawScatter() {
    var host = $('#sc-chart'); host.innerHTML = '';
    var pts = [];
    (D.byInd.gw_stage_extraction_pct || []).forEach(function (g) {
      if (g.code === 'IN' || SMALL_UT[g.code]) return;
      var e = (D.byInd.ag_elec_gwh || []).filter(function (r) { return r.code === g.code; })[0];
      if (e && e.value > 0) pts.push({ code: g.code, state: g.state, x: g.value, y: e.value });
    });
    var W = Math.max(320, host.clientWidth || 560), H = 380, L = 64, R = 16, T = 14, B = 44;
    var xmax = 170, ymax = Math.ceil(Math.max.apply(null, pts.map(function (p) { return p.y; })) / 10000) * 10000;
    var X = function (v) { return L + (W - L - R) * Math.min(v, xmax) / xmax; }, Y = function (v) { return T + (H - T - B) * (1 - v / ymax); };
    var svg = el('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Scatter of groundwater stage of extraction against farm electricity use by state' });
    for (var gx = 0; gx <= xmax; gx += 25) {
      svg.appendChild(el('line', { x1: X(gx), x2: X(gx), y1: T, y2: H - B, stroke: C.rule }));
      svg.appendChild(el('text', { x: X(gx), y: H - B + 16, 'text-anchor': 'middle', 'font-size': 11, fill: C.faint }, [gx + '%']));
    }
    for (var gy = 0; gy <= ymax; gy += 10000) {
      svg.appendChild(el('line', { x1: L, x2: W - R, y1: Y(gy), y2: Y(gy), stroke: C.rule }));
      svg.appendChild(el('text', { x: L - 8, y: Y(gy) + 4, 'text-anchor': 'end', 'font-size': 11, fill: C.faint }, [gy.toLocaleString('en-IN')]));
    }
    svg.appendChild(el('text', { x: (L + W - R) / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 12, fill: C.ink2 }, ['Stage of groundwater extraction, 2024 (CGWB)']));
    svg.appendChild(el('text', { x: 14, y: (T + H - B) / 2, transform: 'rotate(-90 14 ' + (T + H - B) / 2 + ')', 'text-anchor': 'middle', 'font-size': 12, fill: C.ink2 }, ['Farm electricity, GWh, 2023-24 (CEA)']));
    svg.appendChild(el('line', { x1: X(100), x2: X(100), y1: T, y2: H - B, stroke: C.amber, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }));
    var narrow = W - R - X(100) < 170;
    svg.appendChild(el('text', { x: narrow ? X(100) - 6 : X(100) + 6, y: T + 12, 'text-anchor': narrow ? 'end' : 'start', 'font-size': 11, fill: C.amber, 'font-weight': 600 }, [narrow ? 'Pumping exceeds recharge →' : 'Pumping exceeds recharge →']));
    pts.sort(function (a, b) { return a.y - b.y; }).forEach(function (p) {
      var over = p.x > 100, sel = p.code === S.state, g = el('g', { class: 'row' });
      g.appendChild(el('circle', { cx: X(p.x), cy: Y(p.y), r: 14, fill: 'transparent' }));
      g.appendChild(el('circle', { cx: X(p.x), cy: Y(p.y), r: sel ? 7 : 5.5, fill: sel ? C.ink : (over ? C.amber : C.green), stroke: C.surface, 'stroke-width': 2 }));
      var nearR = X(p.x) > W - 110;
      if ((W < 520 ? p.y > 25000 : p.y > 15000) || over || sel) g.appendChild(el('text', { x: nearR ? X(p.x) - 9 : X(p.x) + 9, 'text-anchor': nearR ? 'end' : 'start', y: Y(p.y) + 4, 'font-size': 11.5, fill: C.ink, 'font-weight': sel ? 600 : 400 }, [shortName(p.state)]));
      g.addEventListener('mousemove', function (e) { showTip('<b>' + esc(p.state) + '</b><span class="m">Groundwater extraction ' + fmt(p.x, 'gw_stage_extraction_pct') + ' of recharge</span><span class="m">Farm electricity ' + fmt(p.y, 'ag_elec_gwh', true) + '</span>', e); });
      g.addEventListener('mouseleave', hideTip);
      g.addEventListener('click', function () { selectState(p.code); });
      svg.appendChild(g);
    });
    host.appendChild(svg);
  }

  // ---------- story 2: diesel pumps vs off-grid solar pumps ----------
  function drawDiesel() {
    var host = $('#ds-chart'); host.innerHTML = '';
    var get = function (id, code) { var r = (D.byInd[id] || []).filter(function (x) { return x.code === code; })[0]; return r ? r.value : 0; };
    var codes = {};
    (D.byInd.mi_gw_diesel_pumps || []).forEach(function (r) { if (r.code !== 'IN') codes[r.code] = r.state; });
    (D.byInd.kusum_b_installed || []).forEach(function (r) { if (r.code !== 'IN') codes[r.code] = r.state; });
    var rows = Object.keys(codes).map(function (c) { return { code: c, state: codes[c], d: get('mi_gw_diesel_pumps', c) + get('mi_sw_diesel_pumps', c), s: get('kusum_b_installed', c) }; });
    rows.sort(function (a, b) { return Math.max(b.d, b.s) - Math.max(a.d, a.s); });
    rows = rows.slice(0, 12);
    var topS = rows.reduce(function (a, b) { return b.s > a.s ? b : a; }, rows[0]);
    var W = Math.max(320, host.clientWidth || 560), labW = Math.min(140, W * 0.3), right = 64, rowH = 34, T = 6;
    var H = T + rows.length * rowH + 26, max = Math.max.apply(null, rows.map(function (r) { return Math.max(r.d, r.s); }));
    var X = function (v) { return labW + (W - labW - right) * v / max; };
    var svg = el('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Diesel irrigation pumps (2017-18) and PM-KUSUM Component B solar pumps installed (Dec 2025) by state' });
    niceTicks(max).forEach(function (tv) {
      svg.appendChild(el('line', { x1: X(tv), x2: X(tv), y1: T, y2: H - 22, stroke: C.rule }));
      svg.appendChild(el('text', { x: X(tv), y: H - 6, 'text-anchor': 'middle', 'font-size': 11, fill: C.faint }, [fmtCount(tv)]));
    });
    svg.appendChild(el('line', { x1: labW, x2: labW, y1: T, y2: H - 22, stroke: '#cfc8b6' }));
    rows.forEach(function (r, i) {
      var y = T + i * rowH, sel = r.code === S.state, g = el('g', { class: 'row' + (sel ? ' sel' : '') });
      g.appendChild(el('rect', { class: 'hit', x: 0, y: y, width: W, height: rowH, fill: 'transparent' }));
      g.appendChild(el('text', { class: 'lbl', x: labW - 10, y: y + rowH / 2 + 4, 'text-anchor': 'end', 'font-size': 12.5, fill: C.ink2 }, [shortName(r.state)]));
      [[r.d, C.amber, 0], [r.s, C.green, 1]].forEach(function (b) {
        var w = Math.max(1, X(b[0]) - labW), bh = 11, by = y + 5 + b[2] * (bh + 2), rr = Math.min(2, w);
        g.appendChild(el('path', { d: 'M' + labW + ',' + by + 'h' + (w - rr) + 'a' + rr + ',' + rr + ' 0 0 1 ' + rr + ',' + rr + 'v' + (bh - 2 * rr) + 'a' + rr + ',' + rr + ' 0 0 1 -' + rr + ',' + rr + 'h-' + (w - rr) + 'z', fill: b[1] }));
      });
      if (i === 0 || sel || r === topS) {
        g.appendChild(el('text', { x: X(r.d) + 6, y: y + 14, 'font-size': 11, fill: C.ink }, [fmtCount(r.d)]));
        g.appendChild(el('text', { x: X(r.s) + 6, y: y + 27, 'font-size': 11, fill: C.ink }, [fmtCount(r.s)]));
      }
      g.addEventListener('mousemove', function (e) { showTip('<b>' + esc(r.state) + '</b><span class="m">Diesel irrigation pumps, 2017-18: ' + fmtCount(r.d) + '</span><span class="m">PM-KUSUM B solar pumps installed, Dec 2025: ' + fmtCount(r.s) + '</span>', e); });
      g.addEventListener('mouseleave', hideTip);
      g.addEventListener('click', function () { selectState(r.code); });
      svg.appendChild(g);
    });
    host.appendChild(svg);
  }

  // ---------- wiring ----------
  function writeHash() { history.replaceState(null, '', '#' + 'ind=' + S.ind + '&state=' + S.state); }
  function readHash() {
    var h = location.hash.slice(1).split('&').reduce(function (o, kv) { var p = kv.split('='); o[p[0]] = decodeURIComponent(p[1] || ''); return o; }, {});
    if (h.ind && D.ind[h.ind]) S.ind = h.ind;
    if (h.state && TILES[h.state]) S.state = h.state;
  }
  function stats() {
    var g = function (id) { return D.india[id] ? D.india[id].value : null; };
    var set = function (k, v) { var n = document.querySelector('[data-stat="' + k + '"]'); if (n) n.textContent = v; };
    set('elec', (g('ag_elec_gwh') / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' lakh GWh');
    set('elec-share', fmt(g('ag_elec_share_pct'), 'ag_elec_share_pct'));
    set('pumps', fmtCount(g('pumpsets_energised')));
    set('solar', fmtCount((g('kusum_b_installed') || 0) + (g('kusum_c_solarised') || 0)));
    set('ox', g('gw_units_overexploited').toLocaleString('en-IN'));
    set('units', g('gw_units_total').toLocaleString('en-IN'));
  }
  function init(dataTxt, indTxt) {
    parseCSV(indTxt).forEach(function (r) { D.ind[r.indicator_id] = r; });
    parseCSV(dataTxt).forEach(function (r) {
      var v = r.value === '' ? null : parseFloat(r.value);
      var row = { state: r.state, code: r.state_code, id: r.indicator_id, year: r.year, value: v, unit: r.unit, source_id: r.source_id, note: r.note || '' };
      (D.byInd[row.id] = D.byInd[row.id] || []).push(row);
      if (row.code === 'IN') D.india[row.id] = row;
      if (row.code.indexOf(';') < 0 && row.code !== 'IN') D.names[row.code] = row.state;
    });
    readHash();
    // indicator select
    var sel = $('#ex-ind');
    THEMES.forEach(function (th) {
      var og = el('optgroup', { label: th.name });
      th.ids.forEach(function (id) { if (D.ind[id]) og.appendChild(el('option', { value: id }, [D.ind[id].name])); });
      sel.appendChild(og);
    });
    sel.value = S.ind;
    sel.addEventListener('change', function () { S.ind = sel.value; writeHash(); drawExplorer(); });
    $('#ex-uts').addEventListener('change', function (e) { S.uts = e.target.checked; drawExplorer(); });
    document.querySelectorAll('#ex-view button').forEach(function (b) {
      b.addEventListener('click', function () {
        S.view = b.dataset.v;
        document.querySelectorAll('#ex-view button').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
        drawExplorer();
      });
    });
    var ps = $('#pf-select');
    Object.keys(D.names).sort(function (a, b) { return D.names[a].localeCompare(D.names[b]); }).forEach(function (c) { ps.appendChild(el('option', { value: c }, [D.names[c]])); });
    ps.value = S.state;
    ps.addEventListener('change', function () { selectState(ps.value); });
    stats();
    drawExplorer(); drawProfile(); drawScatter(); drawDiesel();
    var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(function () { drawExplorer(); drawScatter(); drawDiesel(); }, 150); });
  }
  document.addEventListener('DOMContentLoaded', function () {
    tip = el('div', { class: 'tk-tip', role: 'tooltip' }); document.body.appendChild(tip);
    Promise.all([fetch(BASE + 'data/data.csv').then(function (r) { return r.text(); }), fetch(BASE + 'data/indicators.csv').then(function (r) { return r.text(); })])
      .then(function (t) { init(t[0], t[1]); })
      .catch(function (e) { var m = $('#tk-error'); if (m) { m.style.display = ''; m.textContent = 'Could not load the data (' + e.message + '). The CSV files can still be downloaded below.'; } });
  });
})();
