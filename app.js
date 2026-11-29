/* Pantalla de "Cuentas ICEFIRE" */
(function () {
  'use strict';
  var C = window.CUENTAS_CONFIG || {};
  var L = window.Logic, Store = window.Store;
  var S = {};
  var ui = { tab: 'members', form: {}, open: {}, unlocked: false, status: Store.status };
  try { ui.unlocked = sessionStorage.getItem('cuentas-admin') === '1'; } catch (e) { /* sin sessionStorage */ }

  var $ = function (id) { return document.getElementById(id); };
  var money = function (n) { return 'S/ ' + String(L.round2(Math.abs(n))); };
  var signed = function (n) { return (n > 0.005 ? '+' : n < -0.005 ? '−' : '') + money(n); };
  var cls = function (n) { return n > 0.005 ? 'pos' : n < -0.005 ? 'neg' : 'zero'; };
  var nameOf = function (id) { var m = (S.members || {})[id]; return m && m.name; };

  // ---------- ayudas para celular ----------
  var toastT;
  function toast(msg) {
    var t = $('toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 15); } catch (e) { /* */ } }
  // cuadro propio (reemplaza a prompt): cb(valor) solo si aceptan
  function ask(title, opts, cb) {
    opts = opts || {};
    var input = h('input', { type: opts.type || 'text', value: opts.value == null ? '' : opts.value, inputmode: opts.inputmode || null, step: opts.type === 'number' ? '0.5' : null, min: opts.type === 'number' ? '0' : null, autocomplete: 'off', 'aria-label': title });
    var close = function () { if (ov.parentNode) ov.parentNode.removeChild(ov); };
    var ok = function () { var v = input.value; close(); cb(v); };
    var ov = h('div', { class: 'sheet-ov', on: { click: function (e) { if (e.target === ov) close(); } } },
      h('div', { class: 'sheet' },
        h('b', null, title),
        opts.hint ? h('p', { class: 'hint' }, opts.hint) : null,
        input,
        h('div', { class: 'btnrow' },
          h('button', { class: 'btn', type: 'button', on: { click: close } }, 'Cancelar'),
          h('button', { class: 'btn fire', type: 'button', on: { click: ok } }, 'Aceptar'))));
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok(); });
    document.body.appendChild(ov);
    setTimeout(function () { input.focus(); input.select(); }, 50);
  }
  // compartir: hoja nativa del celular; si no hay, abre WhatsApp; si no, copia
  function shareOut(text) {
    if (navigator.share) { navigator.share({ text: text }).catch(function () { /* canceló */ }); return; }
    var url = 'https://wa.me/?text=' + encodeURIComponent(text);
    var w = window.open(url, '_blank');
    if (!w) {
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('📋 Copiado: pégalo en WhatsApp'); });
      else location.href = url;
    }
  }
  function stepper(f, key) {
    var out = h('output', { class: 'stepval' }, String(f[key]));
    var bump = function (d) { f[key] = Math.max(0, Math.min(9, f[key] + d)); out.textContent = String(f[key]); buzz(8); };
    return h('div', { class: 'stepper' },
      h('button', { class: 'step', type: 'button', 'aria-label': 'Quitar un set', on: { click: function () { bump(-1); } } }, '−'),
      out,
      h('button', { class: 'step', type: 'button', 'aria-label': 'Sumar un set', on: { click: function () { bump(1); } } }, '+'));
  }

  var MODE_TITLE = { tri: '🔺 Triangular (3 equipos)', cuad: '🔷 Cuadrangular (4 equipos)', duo: '🤝 Dúo (2 equipos)' };

  function append(e, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(e, x); }); return; }
    e.appendChild(typeof c === 'object' && c.nodeType ? c : document.createTextNode(String(c)));
  }
  function h(tag, attrs) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (k === 'class') e.className = v;
      else if (k === 'on') Object.keys(v).forEach(function (ev) { e.addEventListener(ev, v[ev]); });
      else if (v === true) e.setAttribute(k, '');
      else if (v !== false && v != null) e.setAttribute(k, v);
    });
    for (var i = 2; i < arguments.length; i++) append(e, arguments[i]);
    return e;
  }

  var canEdit = function () { return Store.mode === 'local' || !C.pin || ui.unlocked; };
  function edit(fn) {
    if (!canEdit()) { alert('Para editar entra como admin (botón 🔒 de arriba).'); render(); return; }
    fn();
  }

  // ---------- candado ----------
  function renderLock() {
    var b = $('lockBtn');
    var badge = $('modeBadge');
    badge.textContent = { local: '📱 Solo en este celular', vivo: '🟢 En vivo', conectando: '🟡 Conectando…' }[ui.status] || '';
    badge.className = 'badge' + (ui.status === 'vivo' ? ' vivo' : '');
    var bn = $('banner');
    if (Store.mode === 'local') { bn.hidden = false; bn.textContent = '⚠️ Todavía no tiene base de datos: lo que anotes se guarda solo en este celular y nadie más lo ve en vivo. Para activarla sigue el paso "Activar la base de datos en vivo" del LEEME (crear la base en Firebase y pegar los datos en config.js).'; } else bn.hidden = true;
    if (Store.mode === 'local' || !C.pin) { b.style.display = 'none'; return; }
    b.style.display = '';
    b.textContent = ui.unlocked ? '🔓 Admin' : '🔒 Solo ver';
  }
  $('lockBtn').addEventListener('click', function () {
    if (ui.unlocked) { ui.unlocked = false; try { sessionStorage.removeItem('cuentas-admin'); } catch (e) { /* */ } render(); return; }
    ask('PIN de admin', { type: 'password', inputmode: 'numeric' }, function (pin) {
      if (pin === String(C.pin)) { ui.unlocked = true; try { sessionStorage.setItem('cuentas-admin', '1'); } catch (e) { /* */ } render(); } else toast('PIN incorrecto');
    });
  });

  // ---------- integrantes ----------
  $('mAdd').addEventListener('click', function () {
    edit(function () {
      var names = L.cleanNames($('mNames').value);
      var have = {};
      L.membersList(S).forEach(function (m) { have[m.name.toLowerCase()] = 1; });
      var nuevos = names.filter(function (n) { return !have[n.toLowerCase()]; });
      if (!nuevos.length) { alert('No hay nombres nuevos para agregar.'); return; }
      var t = Date.now(), obj = {};
      nuevos.forEach(function (name, i) { obj[Store.newId()] = { name: name, lvl: 3, here: true, mw: 0, ml: 0, late: false, t: t + i }; });
      Store.update('members', obj);
      $('mNames').value = '';
    });
  });

  // sets anotados a mano: cada uno guarda la apuesta con la que se anotó
  function addAdj(m, t) { Store.push('members/' + m.id + '/adj', { t: t, fee: L.cfg(S).fee, at: Date.now() }); }
  function undoAdj(m, t) {
    var adj = m.adj || {}, last = null;
    Object.keys(adj).forEach(function (k) { if (adj[k].t === t && (!last || (adj[k].at || 0) >= (adj[last].at || 0))) last = k; });
    if (last) Store.remove('members/' + m.id + '/adj/' + last);
    else if (t === 'w' && m.mw > 0) Store.inc('members/' + m.id + '/mw', -1);
    else if (t === 'l' && m.ml > 0) Store.inc('members/' + m.id + '/ml', -1);
  }
  // tardanza: el monto se pone por persona (no es fijo)
  function toggleLate(m, s) {
    ask(s.late ? 'Tardanza de ' + m.name + ' (0 para quitarla)' : '¿Cuánto paga de tardanza ' + m.name + '? (S/)',
      { type: 'number', inputmode: 'decimal', value: s.late ? s.lateAmt : L.cfg(S).late }, function (txt) {
        var v = Math.max(0, parseFloat(String(txt).replace(',', '.')) || 0);
        Store.update('members/' + m.id, v > 0 ? { late: true, lateAmt: v } : { late: false, lateAmt: 0 });
        toast(v > 0 ? '⏰ Tardanza ' + money(v) : 'Tardanza quitada');
      });
  }
  // barra para poner la apuesta por set (o la tardanza sugerida): botones 3, 5, 10 o el monto que quieras
  function stakeBar(key) {
    var cur = L.cfg(S)[key];
    var label = key === 'fee' ? 'Apuesta por set' : 'Tardanza sugerida';
    var row = h('div', { class: 'chips admin-only' });
    [3, 5, 10].forEach(function (v) {
      row.appendChild(h('button', { class: 'chip' + (cur === v ? ' on' : ''), type: 'button', on: { click: function () { edit(function () { Store.set('config/' + key, v); }); } } }, 'S/ ' + v));
    });
    row.appendChild(h('input', { type: 'number', min: 0, step: '0.5', value: cur, 'aria-label': label, on: { change: function (e) { var v = Math.max(0, parseFloat(e.target.value) || 0); edit(function () { Store.set('config/' + key, v); }); } } }));
    return h('div', { class: 'card stake' },
      h('div', { class: 'stake-top' }, h('b', null, label + ': ' + money(cur)),
        h('span', { class: 'hint' }, key === 'fee' ? 'Se guarda con cada partido que registres desde ahora; los anteriores no cambian.' : 'Al marcar una tardanza puedes poner otro monto para esa persona.')),
      row);
  }

  function removeMember(m) {
    if (!confirm('¿Quitar a ' + m.name + '? Sus partidos ya jugados dejarán de contar en las cuentas.')) return;
    L.MODES.forEach(function (mode) {
      var teams = L.teamsOf(S, mode);
      if (teams.some(function (t) { return t.ids.indexOf(m.id) >= 0; })) {
        teams.forEach(function (t) { t.ids = t.ids.filter(function (x) { return x !== m.id; }); });
        saveTeams(mode, teams);
      }
    });
    Store.remove('members/' + m.id);
  }

  function renderMembers() {
    var box = $('mList');
    box.innerHTML = '';
    var mem = L.membersList(S), st = L.computeStats(S), c = L.cfg(S);
    box.appendChild(h('p', { class: 'hint' }, mem.length + ' integrantes · apuesta actual ' + money(c.fee) + ' por set'));
    if (!mem.length) box.appendChild(h('p', { class: 'empty' }, 'Todavía no hay integrantes. Agrega los nombres arriba.'));
    mem.forEach(function (m, i) {
      var s = st[m.id];
      var lvl = h('select', { 'aria-label': 'Nivel de ' + m.name, on: { change: function (e) { var v = +e.target.value; edit(function () { Store.set('members/' + m.id + '/lvl', v); }); } } },
        [1, 2, 3, 4, 5].map(function (n) { return h('option', { value: n, selected: (m.lvl || 3) === n }, '★' + n); }));
      var here = h('input', { type: 'checkbox', checked: m.here !== false, 'aria-label': 'Juega hoy: ' + m.name, on: { change: function (e) { var v = e.target.checked; edit(function () { Store.set('members/' + m.id + '/here', v); }); } } });
      var card = h('div', { class: 'card member' },
        h('div', { class: 'top' }, h('span', { class: 'hint' }, i + 1), h('b', null, m.name), lvl,
          h('label', { class: 'hint', style: 'display:flex;align-items:center;gap:.25rem;margin:0' }, here, 'juega'),
          h('button', { class: 'btn small danger admin-only', type: 'button', 'aria-label': 'Quitar a ' + m.name, on: { click: function () { edit(function () { removeMember(m); }); } } }, '✕')),
        h('div', { class: 'sets' },
          h('span', null, 'Ganados ', h('b', { class: 'pos' }, s.w), ' · Perdidos ', h('b', { class: 'neg' }, s.l)),
          h('button', { class: 'btn small admin-only', type: 'button', on: { click: function () { edit(function () { addAdj(m, 'w'); }); } } }, '+ G'),
          h('button', { class: 'btn small admin-only', type: 'button', disabled: s.manualW <= 0, on: { click: function () { edit(function () { undoAdj(m, 'w'); buzz(10); }); } } }, '− G'),
          h('button', { class: 'btn small admin-only', type: 'button', on: { click: function () { edit(function () { addAdj(m, 'l'); }); } } }, '+ P'),
          h('button', { class: 'btn small admin-only', type: 'button', disabled: s.manualL <= 0, on: { click: function () { edit(function () { undoAdj(m, 'l'); buzz(10); }); } } }, '− P'),
          h('button', { class: 'btn small admin-only' + (s.late ? ' late-on' : ''), type: 'button', on: { click: function () { edit(function () { toggleLate(m, s); }); } } }, s.late ? '⏰ Tardanza ' + money(s.lateAmt) : '⏰ Tardanza'),
          h('b', { class: 'money ' + cls(s.net), style: 'margin-left:auto' }, signed(s.net))));
      box.appendChild(card);
    });
  }

  // ---------- equipos y partidos ----------
  function saveTeams(mode, teams) {
    var o = {};
    teams.forEach(function (t, i) { o[i] = { name: t.name, ids: t.ids }; });
    Store.set('modes/' + mode + '/teams', o);
  }
  function assign(mode, id, idx) {
    var teams = L.teamsOf(S, mode);
    teams.forEach(function (t) { t.ids = t.ids.filter(function (x) { return x !== id; }); });
    if (idx >= 0) teams[idx].ids.push(id);
    saveTeams(mode, teams);
  }
  function balance(mode) {
    var pl = L.membersList(S).filter(function (m) { return m.here !== false; });
    var n = L.MODE_N[mode];
    if (pl.length < n * 2) { alert('Necesitas al menos ' + (n * 2) + ' integrantes marcados como "juega" (pestaña Integrantes).'); return; }
    var groups = L.balanceTeams(pl, n), teams = L.teamsOf(S, mode);
    teams.forEach(function (t, i) { t.ids = groups[i]; });
    saveTeams(mode, teams);
  }

  var NAME_IDEAS = ['Fuego 🔥', 'Hielo ❄️', 'Aire 🌪️', 'Tierra 🌿', 'Rayo ⚡', 'Lava 🌋', 'Océano 🌊', 'Sol ☀️', 'Luna 🌙', 'Tigres 🐯', 'Lobos 🐺', 'Águilas 🦅'];
  function renameTeam(mode, i, raw) {
    var teams = L.teamsOf(S, mode);
    var v = String(raw || '').trim().slice(0, 24) || L.DEFAULT_NAMES[mode][i];
    var dup = teams.some(function (t, k) { return k !== i && t.name.toLowerCase() === v.toLowerCase(); });
    if (dup) { alert('Ya hay otro equipo con el nombre "' + v + '". Ponle uno distinto.'); render(); return; }
    Store.set('modes/' + mode + '/teams/' + i + '/name', v);
  }
  function teamNames(mode, teams) {
    var c = h('div', { class: 'card admin-only teamnames-card' });
    var listId = 'ideas-' + mode;
    c.appendChild(h('div', { class: 'mlabel' }, '✏️ Nombres de los equipos de hoy'));
    var grid = h('div', { class: 'teamnames' });
    teams.forEach(function (t, i) {
      grid.appendChild(h('label', null, 'Equipo ' + (i + 1),
        h('input', { value: t.name, maxlength: 24, list: listId, placeholder: L.DEFAULT_NAMES[mode][i], on: { focus: function (e) { e.target.select(); }, change: function (e) { var v = e.target.value; edit(function () { renameTeam(mode, i, v); }); } } })));
    });
    c.appendChild(grid);
    c.appendChild(h('datalist', { id: listId }, NAME_IDEAS.map(function (n) { return h('option', { value: n }); })));
    c.appendChild(h('button', { class: 'btn small ghost', type: 'button', on: { click: function () {
      edit(function () {
        var pool = NAME_IDEAS.slice().sort(function () { return Math.random() - 0.5; });
        var o = {};
        teams.forEach(function (t, i) { o[i] = { name: pool[i], ids: t.ids }; });
        Store.set('modes/' + mode + '/teams', o);
      });
    } } }, '🎲 Nombres al azar'));
    return c;
  }

  function teamSetup(mode, teams, mem) {
    var d = h('details', { class: 'card setup', open: !!ui.open[mode] });
    d.addEventListener('toggle', function () { ui.open[mode] = d.open; });
    d.appendChild(h('summary', null, '👥 Equipos y jugadores (' + teams.map(function (t) { return t.ids.length; }).join(' · ') + ')'));
    d.appendChild(h('button', { class: 'btn block admin-only', type: 'button', on: { click: function () { edit(function () { balance(mode); }); } } }, '⚖️ Repartir parejo a los que juegan hoy'));
    var rows = h('div', { class: 'assign' });
    mem.forEach(function (m) {
      var cur = -1;
      teams.forEach(function (t, i) { if (t.ids.indexOf(m.id) >= 0) cur = i; });
      var sel = h('select', { 'aria-label': 'Equipo de ' + m.name, on: { change: function (e) { var v = +e.target.value; edit(function () { assign(mode, m.id, v); }); } } },
        h('option', { value: -1, selected: cur < 0 }, '— no juega'),
        teams.map(function (t, i) { return h('option', { value: i, selected: cur === i }, t.name); }));
      rows.appendChild(h('div', { class: 'arow' }, h('span', null, m.name + ' ★' + (m.lvl || 3)), sel));
    });
    if (!mem.length) rows.appendChild(h('p', { class: 'empty' }, 'Primero agrega integrantes en la pestaña 👥.'));
    d.appendChild(rows);
    return d;
  }

  function saveGame(mode, a, b, f, extra) {
    if (f.sa === f.sb) { alert('No puede haber empate: un equipo debe ganar más sets.'); return; }
    var teams = L.teamsOf(S, mode);
    if (!teams[a].ids.length || !teams[b].ids.length) { alert('Primero pon jugadores en los dos equipos (👥 Equipos y jugadores).'); return; }
    var g = { a: a, b: b, na: teams[a].name, nb: teams[b].name, sa: f.sa, sb: f.sb, fee: L.cfg(S).fee, ia: teams[a].ids, ib: teams[b].ids, at: Date.now() };
    if (extra) Object.keys(extra).forEach(function (k) { g[k] = extra[k]; });
    Store.push('modes/' + mode + '/games', g);
    f.sa = 0; f.sb = 0;
    buzz(25); toast('✅ Partido guardado');
  }

  function matchCard(mode, teams, formKey, a, b, label, extra) {
    var f = ui.form[formKey] || (ui.form[formKey] = { sa: 0, sb: 0 });
    var who = function (t) { return t.ids.map(nameOf).filter(Boolean).join(', ') || 'sin jugadores'; };
    var side = function (t) { return h('div', { class: 'side' }, h('b', null, t.name), h('small', null, who(t))); };
    var sel = function (key) { return stepper(f, key); };
    return h('div', { class: 'card match' },
      h('div', { class: 'mlabel' }, label),
      h('div', { class: 'vs' }, side(teams[a]), h('b', null, 'VS'), side(teams[b])),
      h('div', { class: 'sets-in admin-only' }, sel('sa'), h('b', null, '–'), sel('sb')),
      h('button', { class: 'btn fire block admin-only', type: 'button', on: { click: function () { edit(function () { saveGame(mode, a, b, f, extra); }); } } }, 'Guardar partido'));
  }

  function renderMode(mode) {
    var box = $('p-' + mode);
    box.innerHTML = '';
    var teams = L.teamsOf(S, mode), games = L.gamesOf(S, mode), mem = L.membersList(S);
    box.appendChild(h('h2', null, MODE_TITLE[mode]));
    box.appendChild(stakeBar('fee'));
    box.appendChild(teamNames(mode, teams));
    box.appendChild(teamSetup(mode, teams, mem));

    if (mode === 'tri') {
      var t = L.triNext(games);
      box.appendChild(matchCard('tri', teams, 'tri', t.cur[0], t.cur[1], '⏳ Espera: ' + teams[t.wait].name + ' · nadie juega 3 seguidos', null));
    } else if (mode === 'cuad') {
      var q = L.quadNext(games);
      box.appendChild(h('p', { class: 'round' }, 'Vuelta ' + q.vuelta + ' · Ronda ' + (q.pos + 1) + '/3 · ' + ['A-B y C-D', 'ganadores vs ganadores y perdedores vs perdedores', 'los cruces que faltan'][q.pos]));
      [0, 1].forEach(function (c) {
        var fx = q.fx[c], done = q.done[c];
        var label = q.pos === 1 ? (c === 0 ? 'Cancha 1 · Ganadores' : 'Cancha 2 · Perdedores') : 'Cancha ' + (c + 1) + (q.pos === 2 ? ' · cruce que falta' : '');
        if (done) box.appendChild(h('div', { class: 'card done' }, label + ': ✅ ' + (done.na || teams[done.a].name) + ' ' + done.sa + '–' + done.sb + ' ' + (done.nb || teams[done.b].name)));
        else box.appendChild(matchCard('cuad', teams, 'cuad' + c, fx[0], fx[1], label, { round: q.round, court: c }));
      });
    } else {
      box.appendChild(matchCard('duo', teams, 'duo', 0, 1, 'Partido', null));
    }

    if (games.length) {
      box.appendChild(h('button', { class: 'btn ghost block admin-only', type: 'button', on: { click: function () {
        edit(function () { if (confirm('¿Deshacer el último partido?')) Store.remove('modes/' + mode + '/games/' + games[games.length - 1].id); });
      } } }, '↩️ Deshacer último partido'));
      box.appendChild(h('p', { class: 'lastgames' }, 'Últimos: ' + games.slice(-8).reverse().map(function (g) {
        return (mode === 'cuad' && g.round != null ? 'R' + (g.round + 1) + ' ' : '') + (g.na || teams[g.a].name) + ' ' + g.sa + '–' + g.sb + ' ' + (g.nb || teams[g.b].name) + (g.fee != null ? ' [S/' + g.fee + ']' : '');
      }).join(' · ')));
      var tb = h('table', null, h('tr', null, h('th', null, 'Equipo'), h('th', null, 'PJ'), h('th', null, 'G'), h('th', null, 'P'), h('th', null, 'Sets')));
      L.teamTable(S, mode).forEach(function (r) {
        tb.appendChild(h('tr', null, h('td', null, r.name), h('td', null, r.pj), h('td', { class: 'pos' }, r.g), h('td', { class: 'neg' }, r.p), h('td', null, r.sf + '–' + r.sc)));
      });
      box.appendChild(h('div', { class: 'card' }, tb));
    }
  }

  // ---------- cuentas ----------
  function shareText() {
    var mem = L.membersList(S), st = L.computeStats(S), c = L.cfg(S);
    var rows = mem.slice().sort(function (a, b) { return st[b.id].net - st[a.id].net; }).map(function (m) {
      var s = st[m.id], n = s.net;
      return (n > 0.005 ? '🟢' : n < -0.005 ? '🔴' : '⚪') + ' *' + m.name + '* · ' + s.w + 'G/' + s.l + 'P' + (s.late ? ' · ⏰ tardanza ' + money(s.lateAmt) : '') + ' ➔ *' + (n > 0.005 ? 'GANA ' + money(n) : n < -0.005 ? 'DEBE ' + money(n) : 'S/ 0') + '*';
    });
    var bal = {};
    mem.forEach(function (m) { bal[m.id] = st[m.id].net; });
    var pays = L.settle(bal).pays.map(function (p) { return '• ' + nameOf(p.from) + ' → ' + nameOf(p.to) + ': ' + money(p.amount); });
    return '🏐🔥❄️ *ICEFIRE · CUENTAS*\n💰 Apuesta actual por set: ' + money(c.fee) + '\n\n' + rows.join('\n') + (pays.length ? '\n\n*Quién le paga a quién:*\n' + pays.join('\n') : '');
  }

  function renderCuentas() {
    var box = $('p-cuentas');
    box.innerHTML = '';
    var mem = L.membersList(S), st = L.computeStats(S), c = L.cfg(S);
    box.appendChild(h('h2', null, '💰 Cuentas'));
    box.appendChild(h('p', { class: 'hint' }, 'Cada set ganado suma y cada set perdido resta la apuesta que estaba puesta cuando se jugó. La tardanza resta el monto que le pusiste a cada persona. Cuentan los partidos de los 3 modos y los sets anotados a mano.'));
    box.appendChild(stakeBar('fee'));
    box.appendChild(stakeBar('late'));

    if (!mem.length) { box.appendChild(h('p', { class: 'empty' }, 'Todavía no hay integrantes.')); return; }
    var sorted = mem.slice().sort(function (a, b) { return st[b.id].net - st[a.id].net || a.name.localeCompare(b.name); });
    var tb = h('table', null, h('tr', null, h('th', null, 'Integrante'), h('th', null, 'G'), h('th', null, 'P'), h('th', null, '⏰'), h('th', null, 'Total')));
    sorted.forEach(function (m) {
      var s = st[m.id];
      tb.appendChild(h('tr', null, h('td', null, m.name), h('td', { class: 'pos' }, s.w), h('td', { class: 'neg' }, s.l), h('td', null, s.late ? '✅' : ''), h('td', { class: 'money ' + cls(s.net) }, signed(s.net))));
    });
    box.appendChild(h('div', { class: 'card' }, tb));

    var bal = {};
    mem.forEach(function (m) { bal[m.id] = st[m.id].net; });
    var r = L.settle(bal);
    var pays = h('div', { class: 'card pays' }, h('b', null, 'Quién le paga a quién'));
    if (!r.pays.length) pays.appendChild(h('p', { class: 'hint' }, 'Todavía no hay nada que pagar.'));
    r.pays.forEach(function (p) { pays.appendChild(h('p', null, h('b', null, nameOf(p.from)), ' le paga ' + money(p.amount) + ' a ', h('b', null, nameOf(p.to)))); });
    if (Math.abs(r.net) > 0.005) pays.appendChild(h('p', { class: 'hint' }, r.net < 0 ? money(r.net) + ' de deuda sin quien cobre (tardanzas o equipos de distinto tamaño): quedan para la caja.' : money(r.net) + ' a favor sin quien pague (equipos de distinto tamaño).'));
    box.appendChild(pays);

    box.appendChild(h('button', { class: 'btn fire block', type: 'button', on: { click: function () { shareOut(shareText()); } } }, 'Enviar cuentas a WhatsApp 💬'));
    box.appendChild(h('button', { class: 'btn block admin-only', type: 'button', on: { click: function () {
      edit(function () {
        if (!confirm('¿Empezar nueva jornada? Se borran los partidos, los sets anotados y las tardanzas. Se quedan los integrantes.')) return;
        var limpiar = confirm('¿Los equipos de mañana serán otros? Aceptar = también limpiar nombres y jugadores de los equipos. Cancelar = dejarlos como están.');
        L.MODES.forEach(function (mode) { Store.remove('modes/' + mode + '/games'); if (limpiar) Store.remove('modes/' + mode + '/teams'); });
        mem.forEach(function (m) { Store.update('members/' + m.id, { mw: 0, ml: 0, late: false, lateAmt: 0, adj: null }); });
        ui.form = {};
      });
    } } }, '🧹 Nueva jornada (deja los integrantes)'));
    box.appendChild(h('button', { class: 'btn danger block admin-only', type: 'button', on: { click: function () {
      edit(function () { if (confirm('¿BORRAR TODO (integrantes, equipos y cuentas)? No se puede deshacer.')) { Store.reset(); ui.form = {}; } });
    } } }, '🗑️ Borrar todo'));
  }

  // ---------- cuenta aparte ----------
  function numField(value, label, max, onSet) {
    return h('input', { type: 'number', min: 0, max: max, step: label.indexOf('S/') >= 0 ? '0.5' : '1', inputmode: 'decimal', value: value, 'aria-label': label,
      on: { focus: function (e) { e.target.select(); }, change: function (e) { var v = Math.min(max, Math.max(0, parseFloat(String(e.target.value).replace(',', '.')) || 0)); edit(function () { onSet(v); }); } } });
  }
  function aparteShare() {
    var people = L.apartePeople(S), st = L.aparteStats(S), fee = L.aparteFee(S);
    var rows = people.slice().sort(function (a, b) { return st[b.id].net - st[a.id].net; }).map(function (p) {
      var s = st[p.id], n = s.net;
      return (n > 0.005 ? '🟢' : n < -0.005 ? '🔴' : '⚪') + ' *' + p.name + '* · ' + s.w + 'G/' + s.l + 'P' + (s.late > 0 ? ' · ⏰ ' + money(s.late) : '') + ' ➔ *' + (n > 0.005 ? 'GANA ' + money(n) : n < -0.005 ? 'DEBE ' + money(n) : 'S/ 0') + '*';
    });
    var bal = {}; people.forEach(function (p) { bal[p.id] = st[p.id].net; });
    var nm = function (id) { var q = people.filter(function (x) { return x.id === id; })[0]; return q && q.name; };
    var pays = L.settle(bal).pays.map(function (p) { return '• ' + nm(p.from) + ' → ' + nm(p.to) + ': ' + money(p.amount); });
    var gs = L.aparteGroupStats(S).filter(function (g) { return g.id; }).map(function (g) {
      return (g.net > 0.005 ? '🟢' : g.net < -0.005 ? '🔴' : '⚪') + ' *' + g.name + '* (' + g.members.join(', ') + ') · ' + g.w + 'G/' + g.l + 'P ➔ *' + (g.net > 0.005 ? 'GANAN ' + money(g.net) : g.net < -0.005 ? 'PIERDEN ' + money(g.net) : 'S/ 0') + '*';
    });
    return '🧾 *Cuenta aparte ICEFIRE* (S/ ' + fee + ' por set)\n\n' + rows.join('\n') + (gs.length ? '\n\n*Por grupo*\n' + gs.join('\n') : '') + (pays.length ? '\n\n*Quién paga a quién*\n' + pays.join('\n') : '');
  }
  function renderAparte() {
    var box = $('p-aparte');
    box.innerHTML = '';
    var people = L.apartePeople(S), st = L.aparteStats(S), fee = L.aparteFee(S);
    box.appendChild(h('h2', null, '🧾 Cuenta aparte'));
    box.appendChild(h('p', { class: 'hint' }, 'Pon a todos los asistentes y escribe sus sets ganados, perdidos y tardanza. Va por separado: no se mezcla con los partidos de los equipos ni con 💰 Cuentas.'));

    var chips = h('div', { class: 'chips admin-only' });
    [3, 5, 10].forEach(function (v) {
      chips.appendChild(h('button', { class: 'chip' + (fee === v ? ' on' : ''), type: 'button', on: { click: function () { edit(function () { Store.set('aparte/fee', v); }); } } }, 'S/ ' + v));
    });
    chips.appendChild(numField(fee, 'Apuesta por set (S/)', 10000, function (v) { Store.set('aparte/fee', v); }));
    box.appendChild(h('div', { class: 'card stake' }, h('div', { class: 'stake-top' }, h('b', null, 'Apuesta por set: ' + money(fee))), chips));

    var groups = L.aparteGroups(S);
    var gcard = h('div', { class: 'card admin-only' }, h('h2', null, 'Grupos (equipos conformados)'),
      h('p', { class: 'hint' }, 'Crea los grupos y asigna a cada asistente su grupo; abajo verás cuánto gana o pierde cada grupo en total.'));
    groups.forEach(function (g) {
      gcard.appendChild(h('div', { class: 'grow' },
        h('input', { value: g.name, maxlength: 24, 'aria-label': 'Nombre del grupo', on: { focus: function (e) { e.target.select(); }, change: function (e) {
          var v = e.target.value.trim().slice(0, 24); edit(function () {
            if (!v || groups.some(function (x) { return x.id !== g.id && x.name.toLowerCase() === v.toLowerCase(); })) { alert('Pon un nombre distinto y que no esté vacío.'); render(); return; }
            Store.set('aparte/groups/' + g.id + '/name', v);
          });
        } } }),
        h('button', { class: 'btn small danger', type: 'button', 'aria-label': 'Quitar grupo ' + g.name, on: { click: function () {
          edit(function () {
            if (!confirm('¿Quitar el grupo "' + g.name + '"? Sus integrantes quedan sin grupo.')) return;
            people.forEach(function (p) { if (p.g === g.id) Store.remove('aparte/people/' + p.id + '/g'); });
            Store.remove('aparte/groups/' + g.id);
          });
        } } }, '✕')));
    });
    gcard.appendChild(h('button', { class: 'btn', type: 'button', on: { click: function () {
      edit(function () {
        ask('Nombre del grupo', { value: 'Grupo ' + (groups.length + 1) }, function (txt) {
        var v = String(txt || '').trim().slice(0, 24);
        if (!v) return;
        if (groups.some(function (x) { return x.name.toLowerCase() === v.toLowerCase(); })) { alert('Ya existe un grupo con ese nombre.'); return; }
        Store.set('aparte/groups/' + Store.newId(), { name: v, t: Date.now() });
        });
      });
    } } }, '➕ Nuevo grupo'));
    box.appendChild(gcard);

    var ta = h('textarea', { rows: 3, placeholder: 'Nombres de los asistentes (uno por línea o separados por coma). Sirve pegar la lista de WhatsApp.' });
    var add = function (names) {
      var have = {}; people.forEach(function (p) { have[p.name.toLowerCase()] = 1; });
      var nuevos = names.filter(function (n) { return !have[n.toLowerCase()]; });
      if (!nuevos.length) { alert('No hay nombres nuevos para agregar.'); return false; }
      var t = Date.now(), o = {};
      nuevos.forEach(function (name, i) { o[Store.newId()] = { name: name, w: 0, l: 0, late: 0, t: t + i }; });
      Store.update('aparte/people', o);
      return true;
    };
    box.appendChild(h('div', { class: 'card admin-only' },
      h('h2', null, 'Agregar asistentes'), ta,
      h('div', { class: 'btnrow' },
        h('button', { class: 'btn fire', type: 'button', on: { click: function () { edit(function () { if (add(L.cleanNames(ta.value))) ta.value = ''; }); } } }, 'Agregar'),
        h('button', { class: 'btn', type: 'button', on: { click: function () {
          edit(function () { add(L.membersList(S).filter(function (m) { return m.here !== false; }).map(function (m) { return m.name; })); });
        } } }, '📥 Traer los que juegan hoy'))));

    var gname = function (p) { var g = groups.filter(function (x) { return x.id === p.g; })[0]; return g ? g.name : ''; };
    if (!people.length) box.appendChild(h('p', { class: 'empty' }, 'Todavía no hay asistentes en la cuenta aparte.'));
    people.forEach(function (p, i) {
      var s = st[p.id];
      box.appendChild(h('div', { class: 'card member' },
        h('div', { class: 'top' }, h('span', { class: 'hint' }, i + 1), h('b', null, p.name),
          h('b', { class: 'money ' + cls(s.net), style: 'margin-left:auto' }, signed(s.net)),
          h('button', { class: 'btn small danger admin-only', type: 'button', 'aria-label': 'Quitar a ' + p.name, on: { click: function () { edit(function () { if (confirm('¿Quitar a ' + p.name + ' de la cuenta aparte?')) Store.remove('aparte/people/' + p.id); }); } } }, '✕')),
        h('div', { class: 'sets' }, 'Ganados ', h('b', { class: 'pos' }, s.w), ' · Perdidos ', h('b', { class: 'neg' }, s.l), s.late > 0 ? h('span', null, ' · ⏰ Tardanza ' + money(s.late)) : null, gname(p) ? h('span', { class: 'hint' }, ' · 👥 ' + gname(p)) : null),
        h('div', { class: 'agrid admin-only' },
          h('label', null, 'Ganados', numField(s.w, 'Sets ganados de ' + p.name, 999, function (v) { Store.set('aparte/people/' + p.id + '/w', Math.round(v)); })),
          h('label', null, 'Perdidos', numField(s.l, 'Sets perdidos de ' + p.name, 999, function (v) { Store.set('aparte/people/' + p.id + '/l', Math.round(v)); })),
          h('label', null, 'Tardanza S/', numField(s.late, 'Tardanza S/ de ' + p.name, 10000, function (v) { Store.set('aparte/people/' + p.id + '/late', v); }))),
        groups.length ? h('label', { class: 'gsel admin-only' }, 'Grupo',
          h('select', { 'aria-label': 'Grupo de ' + p.name, on: { change: function (e) { var v = e.target.value; edit(function () { if (v) Store.set('aparte/people/' + p.id + '/g', v); else Store.remove('aparte/people/' + p.id + '/g'); }); } } },
            h('option', { value: '', selected: !gname(p) }, '— sin grupo'),
            groups.map(function (g) { return h('option', { value: g.id, selected: p.g === g.id }, g.name); }))) : null));
    });

    if (people.length) {
      var tb = h('table', null, h('tr', null, h('th', null, 'Integrante'), h('th', null, 'G'), h('th', null, 'P'), h('th', null, '⏰'), h('th', null, 'Total')));
      people.slice().sort(function (a, b) { return st[b.id].net - st[a.id].net; }).forEach(function (p) {
        var s = st[p.id];
        tb.appendChild(h('tr', null, h('td', null, p.name), h('td', { class: 'pos' }, s.w), h('td', { class: 'neg' }, s.l), h('td', null, s.late > 0 ? money(s.late) : ''), h('td', { class: 'money ' + cls(s.net) }, signed(s.net))));
      });
      box.appendChild(h('div', { class: 'card' }, tb));
      if (groups.length) {
        var gc = h('div', { class: 'card' }, h('h2', null, '👥 Cuánto gana o pierde cada grupo'));
        L.aparteGroupStats(S).forEach(function (g) {
          gc.appendChild(h('div', { class: 'gline' },
            h('div', { class: 'top' }, h('b', null, g.name), h('b', { class: 'money ' + cls(g.net), style: 'margin-left:auto' }, (g.net > 0.005 ? 'Ganan ' : g.net < -0.005 ? 'Pierden ' : '') + money(g.net))),
            h('small', { class: 'hint' }, (g.members.join(', ') || 'sin integrantes') + ' · ' + g.w + 'G/' + g.l + 'P' + (g.late > 0 ? ' · ⏰ ' + money(g.late) : ''))));
        });
        box.appendChild(gc);
      }
      var bal = {}; people.forEach(function (p) { bal[p.id] = st[p.id].net; });
      var nm = function (id) { var q = people.filter(function (x) { return x.id === id; })[0]; return q && q.name; };
      var r = L.settle(bal), pays = h('div', { class: 'card' }, h('h2', null, 'Quién le paga a quién'));
      if (!r.pays.length) pays.appendChild(h('p', { class: 'empty' }, 'Nadie debe nada.'));
      r.pays.forEach(function (p) { pays.appendChild(h('p', null, h('b', null, nm(p.from)), ' le paga ' + money(p.amount) + ' a ', h('b', null, nm(p.to)))); });
      var lates = people.reduce(function (t, p) { return t + st[p.id].late; }, 0);
      if (lates > 0) pays.appendChild(h('p', { class: 'hint' }, 'Tardanzas: ' + money(lates) + ' en total (se descuentan a cada uno y no van a otro jugador).'));
      box.appendChild(pays);
      box.appendChild(h('button', { class: 'btn fire block', type: 'button', on: { click: function () { shareOut(aparteShare()); } } }, 'Enviar cuenta aparte a WhatsApp 💬'));
      box.appendChild(h('button', { class: 'btn danger block admin-only', type: 'button', on: { click: function () {
        edit(function () { if (confirm('¿Limpiar la cuenta aparte? Se borran los asistentes y sus sets. No se puede deshacer.')) Store.remove('aparte'); });
      } } }, '🧹 Limpiar cuenta aparte'));
    }
  }

  // ---------- general ----------
  function render() {
    document.body.classList.toggle('locked', !canEdit());
    renderLock();
    renderMembers();
    L.MODES.forEach(renderMode);
    renderAparte();
    renderCuentas();
  }
  function showTab(name) {
    ui.tab = name;
    try { localStorage.setItem('cuentas-tab', name); } catch (e) { /* */ }
    Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) { b.classList.toggle('active', b.getAttribute('data-tab') === name); });
    Array.prototype.forEach.call(document.querySelectorAll('.panel'), function (p) { p.classList.toggle('active', p.id === 'p-' + name); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) {
    b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); window.scrollTo(0, 0); });
  });
  try { var _t = localStorage.getItem('cuentas-tab'); if (_t && document.querySelector('#tabs [data-tab="' + _t + '"]')) showTab(_t); } catch (e) { /* */ }
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) navigator.serviceWorker.register('sw.js').catch(function () { /* */ });
  Store.onStatus(function (st) { ui.status = st; renderLock(); });
  Store.onState(function (s) { S = s || {}; render(); });
})();
