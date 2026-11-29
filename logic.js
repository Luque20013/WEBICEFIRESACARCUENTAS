/* Lógica pura de las cuentas (sin pantalla). Se usa en el navegador y se prueba en Node. */
(function (root) {
  'use strict';
  var MODES = ['tri', 'cuad', 'duo'];
  var MODE_N = { tri: 3, cuad: 4, duo: 2 };
  var DEFAULT_NAMES = {
    tri: ['Fuego 🔥', 'Hielo ❄️', 'Aire 🌪️'],
    cuad: ['Fuego 🔥', 'Hielo ❄️', 'Aire 🌪️', 'Tierra 🌿'],
    duo: ['Dúo A', 'Dúo B']
  };
  var num = function (v, d) { return typeof v === 'number' && isFinite(v) ? v : d; };
  var round2 = function (n) { return Math.round(n * 100) / 100; };
  // Firebase devuelve a veces objetos {0:..,1:..} en lugar de arreglos
  var list = function (v) {
    if (Array.isArray(v)) return v.filter(function (x) { return x != null; });
    if (v && typeof v === 'object') return Object.keys(v).sort(function (a, b) { return Number(a) - Number(b); }).map(function (k) { return v[k]; });
    return [];
  };

  // "1️⃣ 🔥 Tostin", "Juan 💸", "Leo, Hugo" -> ['Tostin','Juan','Leo','Hugo']
  function cleanNames(text) {
    var seen = {}, out = [];
    String(text || '').split(/[\n,;]+/).forEach(function (x) {
      var n = x.replace(/[^\p{L}\p{N}\s.'-]/gu, '').replace(/^[\d\s.)-]+/, '').replace(/\s+/g, ' ').trim().slice(0, 24);
      var k = n.toLowerCase();
      if (n && !seen[k]) { seen[k] = 1; out.push(n); }
    });
    return out;
  }

  function cfg(state) {
    var c = (state && state.config) || {};
    return { fee: num(c.fee, 3), late: num(c.late, 3) };
  }

  function membersList(state) {
    var m = (state && state.members) || {};
    return Object.keys(m).map(function (id) { return Object.assign({ id: id }, m[id]); })
      .filter(function (x) { return x && x.name; })
      .sort(function (a, b) { return (a.t || 0) - (b.t || 0) || String(a.name).localeCompare(String(b.name)); });
  }

  function teamsOf(state, mode) {
    var raw = (((state || {}).modes || {})[mode] || {}).teams || {};
    return Array.from({ length: MODE_N[mode] }, function (_, i) {
      var t = raw[i] || {};
      return { name: t.name || DEFAULT_NAMES[mode][i], ids: list(t.ids) };
    });
  }

  function gamesOf(state, mode) {
    var g = (((state || {}).modes || {})[mode] || {}).games || {};
    return Object.keys(g).map(function (id) {
      var x = g[id];
      return { id: id, a: num(x.a, 0), b: num(x.b, 1), sa: num(x.sa, 0), sb: num(x.sb, 0), fee: typeof x.fee === 'number' ? x.fee : null, na: x.na || null, nb: x.nb || null, ia: list(x.ia), ib: list(x.ib), at: num(x.at, 0), round: x.round, court: x.court };
    }).sort(function (x, y) { return x.at - y.at; });
  }

  // Reparto parejo: mismo número de jugadores y nivel total parecido
  function balanceTeams(players, n) {
    var T = [], tot = [];
    for (var i = 0; i < n; i++) { T.push([]); tot.push(0); }
    players.slice().sort(function (a, b) { return (b.lvl || 3) - (a.lvl || 3); }).forEach(function (p) {
      var min = Math.min.apply(null, T.map(function (t) { return t.length; }));
      var best = -1;
      T.forEach(function (t, k) {
        if (t.length !== min) return;
        if (best < 0 || tot[k] < tot[best]) best = k;
      });
      T[best].push(p.id); tot[best] += (p.lvl || 3);
    });
    return T;
  }

  // Sets ganados/perdidos por integrante y total a cobrar/pagar.
  // Cada partido guarda la apuesta (fee) con la que se jugó, así cambiar la apuesta después no altera los partidos viejos.
  // La tardanza es un monto por persona (lateAmt). Los sets anotados a mano (adj) también guardan su apuesta.
  function computeStats(state) {
    var c = cfg(state), out = {};
    membersList(state).forEach(function (m) {
      var o = { w: 0, l: 0, money: 0, manualW: 0, manualL: 0, pj: 0, late: !!m.late, lateAmt: 0 };
      if (m.late) o.lateAmt = typeof m.lateAmt === 'number' ? m.lateAmt : c.late;
      var adj = m.adj || {};
      Object.keys(adj).forEach(function (k) {
        var a = adj[k], f = typeof a.fee === 'number' ? a.fee : c.fee;
        if (a.t === 'w') { o.w++; o.manualW++; o.money += f; } else if (a.t === 'l') { o.l++; o.manualL++; o.money -= f; }
      });
      // datos de versiones anteriores (contadores sin apuesta propia)
      var lw = num(m.mw, 0), ll = num(m.ml, 0);
      o.w += lw; o.l += ll; o.manualW += lw; o.manualL += ll; o.money += (lw - ll) * c.fee;
      out[m.id] = o;
    });
    MODES.forEach(function (mode) {
      gamesOf(state, mode).forEach(function (g) {
        var f = g.fee != null ? g.fee : c.fee;
        g.ia.forEach(function (id) { if (out[id]) { out[id].w += g.sa; out[id].l += g.sb; out[id].pj++; out[id].money += (g.sa - g.sb) * f; } });
        g.ib.forEach(function (id) { if (out[id]) { out[id].w += g.sb; out[id].l += g.sa; out[id].pj++; out[id].money += (g.sb - g.sa) * f; } });
      });
    });
    Object.keys(out).forEach(function (id) { out[id].net = round2(out[id].money - out[id].lateAmt); });
    return out;
  }

  // Quién le paga a quién (con la menor cantidad de pagos). 'net' > 0 = sobra, < 0 = falta cobrar
  function settle(bal) {
    var debt = [], cred = [];
    Object.keys(bal).forEach(function (id) {
      var v = bal[id];
      if (v < -0.005) debt.push({ id: id, v: -v }); else if (v > 0.005) cred.push({ id: id, v: v });
    });
    debt.sort(function (a, b) { return b.v - a.v; }); cred.sort(function (a, b) { return b.v - a.v; });
    var pays = [], i = 0, j = 0;
    while (i < debt.length && j < cred.length) {
      var m = Math.min(debt[i].v, cred[j].v);
      if (m > 0.005) pays.push({ from: debt[i].id, to: cred[j].id, amount: round2(m) });
      debt[i].v -= m; cred[j].v -= m;
      if (debt[i].v <= 0.005) i++;
      if (cred[j].v <= 0.005) j++;
    }
    var net = Object.keys(bal).reduce(function (t, id) { return t + bal[id]; }, 0);
    return { pays: pays, net: round2(net) };
  }

  // Triangular: el que gana se queda, pero nadie juega más de 'max' partidos seguidos
  function triNext(games, max) {
    max = max || 2;
    var cur = [0, 1], wait = 2, c = [0, 0, 0];
    games.forEach(function (g) {
      c[g.a]++; c[g.b]++;
      var win = g.sa > g.sb ? g.a : g.b, lose = win === g.a ? g.b : g.a;
      if (c[win] >= max) { cur = [lose, wait]; wait = win; } else { cur = [win, wait]; wait = lose; }
      c[wait] = 0;
    });
    return { cur: cur, wait: wait };
  }

  // Cuadrangular: vueltas de 3 rondas. R1: A-B y C-D. R2: ganadores vs ganadores y perdedores vs perdedores. R3: los cruces que faltan.
  function quadNext(games) {
    var has = function (r, c) { return games.find(function (g) { return g.round === r && g.court === c; }); };
    var round = 0;
    while (has(round, 0) && has(round, 1)) round++;
    var pos = round % 3;
    var winner = function (g) { return g.sa > g.sb ? g.a : g.b; };
    var loser = function (g) { return g.sa > g.sb ? g.b : g.a; };
    var fx = function (c) {
      if (pos === 0) return c === 0 ? [0, 1] : [2, 3];
      if (pos === 1) {
        var p0 = has(round - 1, 0), p1 = has(round - 1, 1);
        return c === 0 ? [winner(p0), winner(p1)] : [loser(p0), loser(p1)];
      }
      var played = [has(round - 2, 0), has(round - 2, 1), has(round - 1, 0), has(round - 1, 1)].map(function (g) { return [g.a, g.b]; });
      var left = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]].filter(function (p) {
        return !played.some(function (q) { return (q[0] === p[0] && q[1] === p[1]) || (q[0] === p[1] && q[1] === p[0]); });
      });
      return left[c];
    };
    return { round: round, pos: pos, vuelta: Math.floor(round / 3) + 1, fx: [fx(0), fx(1)], done: [has(round, 0) || null, has(round, 1) || null] };
  }

  // Tabla por equipo de un modo
  function teamTable(state, mode) {
    // Se agrupa por el nombre con el que se jugó cada partido (los equipos no siempre son los mismos)
    var teams = teamsOf(state, mode), by = {}, order = [];
    var get = function (name) {
      if (!by[name]) { by[name] = { name: name, pj: 0, g: 0, p: 0, sf: 0, sc: 0 }; order.push(name); }
      return by[name];
    };
    teams.forEach(function (t) { get(t.name); });
    gamesOf(state, mode).forEach(function (g) {
      var ta = teams[g.a], tb = teams[g.b];
      if (!ta || !tb) return;
      var A = get(g.na || ta.name), B = get(g.nb || tb.name);
      A.pj++; B.pj++; A.sf += g.sa; A.sc += g.sb; B.sf += g.sb; B.sc += g.sa;
      if (g.sa > g.sb) { A.g++; B.p++; } else { B.g++; A.p++; }
    });
    return order.map(function (n) { return by[n]; }).filter(function (r) { return r.pj > 0; })
      .sort(function (x, y) { return y.g - x.g || (y.sf - y.sc) - (x.sf - x.sc) || y.sf - x.sf; });
  }

  // ---- Cuenta aparte: lista propia de asistentes con sets ganados/perdidos y tardanza escritos a mano.
  // No se mezcla con los partidos de los equipos ni con las cuentas de Integrantes.
  function apartePeople(state) {
    var p = ((state || {}).aparte || {}).people || {};
    return Object.keys(p).map(function (id) { return Object.assign({ id: id }, p[id]); })
      .filter(function (x) { return x && x.name; })
      .sort(function (a, b) { return (a.t || 0) - (b.t || 0) || String(a.name).localeCompare(String(b.name)); });
  }
  function aparteFee(state) { return num((((state || {}).aparte) || {}).fee, cfg(state).fee); }
  function aparteStats(state) {
    var fee = aparteFee(state), out = {};
    apartePeople(state).forEach(function (p) {
      var w = Math.max(0, num(p.w, 0)), l = Math.max(0, num(p.l, 0)), late = Math.max(0, num(p.late, 0));
      out[p.id] = { w: w, l: l, late: late, money: round2((w - l) * fee), net: round2((w - l) * fee - late) };
    });
    return out;
  }

  // Grupos (equipos conformados) de la cuenta aparte: suman lo que ganan o pierden sus integrantes
  function aparteGroups(state) {
    var g = ((state || {}).aparte || {}).groups || {};
    return Object.keys(g).map(function (id) { return { id: id, name: g[id] && g[id].name, t: (g[id] && g[id].t) || 0 }; })
      .filter(function (x) { return x.name; })
      .sort(function (a, b) { return a.t - b.t || String(a.name).localeCompare(String(b.name)); });
  }
  function aparteGroupStats(state) {
    var st = aparteStats(state), by = {}, out = [];
    var mk = function (id, name) { return { id: id, name: name, members: [], w: 0, l: 0, late: 0, money: 0, net: 0 }; };
    aparteGroups(state).forEach(function (g) { by[g.id] = mk(g.id, g.name); out.push(by[g.id]); });
    var none = mk('', 'Sin grupo');
    apartePeople(state).forEach(function (p) {
      var t = p.g && by[p.g] ? by[p.g] : none, s = st[p.id];
      t.members.push(p.name); t.w += s.w; t.l += s.l; t.late += s.late; t.money += s.money; t.net += s.net;
    });
    if (none.members.length) out.push(none);
    out.forEach(function (t) { t.money = round2(t.money); t.net = round2(t.net); t.late = round2(t.late); });
    return out.sort(function (a, b) { return b.net - a.net; });
  }

  var API = { MODES: MODES, MODE_N: MODE_N, DEFAULT_NAMES: DEFAULT_NAMES, cleanNames: cleanNames, cfg: cfg, membersList: membersList, teamsOf: teamsOf, gamesOf: gamesOf, balanceTeams: balanceTeams, computeStats: computeStats, settle: settle, triNext: triNext, quadNext: quadNext, teamTable: teamTable, apartePeople: apartePeople, aparteFee: aparteFee, aparteStats: aparteStats, aparteGroups: aparteGroups, aparteGroupStats: aparteGroupStats, round2: round2, list: list };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Logic = API;
})(typeof window !== 'undefined' ? window : this);
