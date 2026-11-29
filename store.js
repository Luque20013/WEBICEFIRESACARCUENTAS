/* Guardado de datos: en este celular (localStorage) o en la nube (Firebase Realtime Database). Misma API en ambos. */
(function () {
  'use strict';
  var C = window.CUENTAS_CONFIG || {};
  var fb = C.firebase || {};
  var useCloud = !!(fb.apiKey && fb.databaseURL && window.firebase);
  var subs = [], state = {};
  var emit = function () { subs.forEach(function (f) { f(state); }); };
  var parts = function (p) { return String(p || '').split('/').filter(Boolean); };
  var clone = function (o) { return o == null ? o : JSON.parse(JSON.stringify(o)); };
  var API = { mode: useCloud ? 'nube' : 'local' };
  API.onState = function (f) { subs.push(f); f(state); };
  var statusSubs = [];
  API.status = useCloud ? 'conectando' : 'local';
  API.onStatus = function (f) { statusSubs.push(f); f(API.status); };
  var setStatus = function (st) { API.status = st; statusSubs.forEach(function (f) { f(st); }); };

  if (!useCloud) {
    var KEY = 'cuentas-icefire-v1';
    try { state = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { state = {}; }
    var save = function () { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* sin espacio */ } emit(); };
    var getPath = function (p) {
      var o = state, ks = parts(p);
      for (var i = 0; i < ks.length; i++) { if (o == null || typeof o !== 'object') return undefined; o = o[ks[i]]; }
      return o;
    };
    var setPath = function (p, val) {
      var ks = parts(p);
      if (!ks.length) { state = val == null ? {} : clone(val); return; }
      var o = state;
      for (var i = 0; i < ks.length - 1; i++) {
        if (o[ks[i]] == null || typeof o[ks[i]] !== 'object') o[ks[i]] = {};
        o = o[ks[i]];
      }
      if (val == null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = clone(val);
    };
    API.newId = function () { return 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
    API.set = function (p, v) { setPath(p, v); save(); };
    API.update = function (p, obj) { Object.keys(obj).forEach(function (k) { setPath(p + '/' + k, obj[k]); }); save(); };
    API.push = function (p, v) { var id = API.newId(); setPath(p + '/' + id, v); save(); return id; };
    API.remove = function (p) { setPath(p, null); save(); };
    API.inc = function (p, d) { var v = getPath(p); setPath(p, (typeof v === 'number' ? v : 0) + d); save(); };
    API.reset = function () { state = {}; save(); };
  } else {
    firebase.initializeApp(fb);
    var root = firebase.database().ref(C.rootPath || 'cuentas');
    firebase.database().ref('.info/connected').on('value', function (snap) { setStatus(snap.val() ? 'vivo' : 'conectando'); });
    var warn = function (e) { console.error(e); alert('No se pudo guardar: ' + (e && e.message)); };
    firebase.auth().signInAnonymously().then(function () {
      root.on('value', function (snap) { state = snap.val() || {}; emit(); },
        function (err) { alert('No se pudo leer la base de datos: ' + err.message + '\nRevisa las reglas y que el acceso anónimo esté activado.'); });
    }).catch(function (err) { alert('No se pudo iniciar sesión anónima: ' + err.message); });
    var ref = function (p) { return p ? root.child(p) : root; };
    API.newId = function () { return root.push().key; };
    API.set = function (p, v) { ref(p).set(v == null ? null : v).catch(warn); };
    API.update = function (p, obj) { ref(p).update(obj).catch(warn); };
    API.push = function (p, v) { var r = ref(p).push(); r.set(v).catch(warn); return r.key; };
    API.remove = function (p) { ref(p).remove().catch(warn); };
    API.inc = function (p, d) { ref(p).transaction(function (v) { return (typeof v === 'number' ? v : 0) + d; }).catch(warn); };
    API.reset = function () { root.set(null).catch(warn); };
  }
  window.Store = API;
})();
