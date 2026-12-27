// Aufruf: node tests.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const L = new Function(html.match(/<script id="logik">([\s\S]*?)<\/script>/)[1] + ';return Logik')();
let ok = 0, fehler = 0;
const test = (n, f) => { try { f(); ok++; console.log('ok      ' + n); } catch (e) { fehler++; console.log('FEHLER  ' + n + '\n        ' + e.message); } };
const eq = assert.strictEqual;
const alle = x => { const z = L.neu(); for (const f of L.FAECHER) z.faecher[f.id].sem.forEach(s => s.end = x); z.pruef.forEach(p => p.p = x); return z; };
const setze = (z, id, ...w) => { w.forEach((x, i) => z.faecher[id].sem[i].end = x); return z; };

for (const [x, g, n] of [[10, 600, 23], [15, 900, 6], [5, 300, 40]])
  test(`Alles ${x}: ${g} Punkte, ${n / 10}`, () => { const e = L.berechnen(alle(x)); eq(e.gesamt, g); eq(e.note, n); eq(e.bestanden, true); });
test('Notentabelle der Checkliste, alle Stufen', () => {
  for (let p = 301; p <= 822; p++) eq(L.noteZehntel(p), 11 + Math.floor((822 - p) / 18), 'bei ' + p);
  for (const [p, n] of [[299, null], [300, 40], [301, 39], [318, 39], [319, 38], [822, 11], [823, 10], [840, 10], [841, 9], [858, 9], [859, 8], [877, 7], [894, 7], [895, 6], [900, 6]]) eq(L.noteZehntel(p), n, 'bei ' + p);
  for (let n = 6; n <= 40; n++) { eq(L.noteZehntel(L.mindestpunkte(n)), n); if (n < 40) eq(L.noteZehntel(L.mindestpunkte(n) - 1), n + 1); }
});
test('Mündlich 12, schriftlich 9, 60 %: 10,80 -> 11', () => { const s = L.semester({m: [12], s: [9], end: null}, 60); eq(L.komma(s.exakt, 2), '10,80'); eq(s.punkte, 11); });
test('Fehlende Gruppe zählt nicht; Endnote hat Vorrang; leer ist nicht 0', () => {
  eq(L.semester({m: [], s: [9, 10], end: null}, 60).punkte, 10);
  eq(L.semester({m: [12], s: [], end: null}, 0).punkte, 12);
  eq(L.semester({m: [12], s: [9], end: 3}, 60).punkte, 3);
  eq(L.semester({m: [], s: [], end: null}, 50).punkte, null);
  eq(L.semester({m: [0], s: [], end: null}, 50).punkte, 0);
});
test('Prüfung schriftlich 10, mündlich 8: 47', () => { const z = alle(10); z.pruef[0].m = 8; const e = L.berechnen(z); eq(e.pruef[0].punkte, 47); eq(e.b2, 197); });
test('Eingaben auf 0 bis 15 begrenzt', () => { for (const [t, p] of [['', null], ['16', 15], ['99', 15], ['-3', 0], ['7,5', 7], ['0', 0], ['x', null]]) eq(L.punkte(t), p, t); });
test('Profilwechsel PGW -> Geographie ändert Block I', () => {
  let z = setze(setze(alle(10), 'pgw', 14, 14, 14, 14), 'geo', 6, 6, 6, 6);
  // PGW 8x14, dazu 32x10 (Kernfach doppelt, übrige Pflicht, 8 freie): 432 / 40 = 10,8
  let e = L.berechnen(z); eq(e.b1.punkte, 432); eq(e.b1.gezaehlt.has('geo0'), false);
  z = L.profilWaehlen(z, 'geo'); eq(z.pruef[0].fach, 'geo'); z.pruef[0].p = 10;
  // Geo 8x6, PGW 4x14 frei, 28x10 => (48 + 56 + 280) / 40 = 9,6; mit 40 Ergebnissen 464/48 = 9,667 -> 387
  e = L.berechnen(z); eq(e.b1.punkte, 387); eq(e.b1.anzahl, 40); eq(e.b1.gezaehlt.has('pgw0'), true);
});
test('Beide Profilfächer geprüft: nur das gewählte zählt doppelt, beide sind Pflicht', () => {
  let z = setze(alle(10), 'geo', 5, 5, 5, 5); z = L.pruefungWaehlen(z, 3, 'geo'); z.pruef[3].p = 10;
  eq(z.profil, 'pgw'); eq(L.pflicht(z).has('geo'), true);
  eq(L.berechnen(z).b1.punkte, Math.round((20 + 440) / 48 * 40 + 1e-9));
  z = L.profilWaehlen(z, 'geo'); eq(z.pruef[0].fach, 'pgw'); eq(L.berechnen(z).b1.punkte, Math.round((40 + 400) / 48 * 40));
});
test('Besseres Kernfach doppelt, umstellbar', () => {
  const z = setze(alle(10), 'en', 12, 12, 12, 12); eq(L.berechnen(z).b1.kern, 'en'); z.kern = 'ma'; eq(L.berechnen(z).b1.kern, 'ma');
});
test('Beispiel der Rundung: 391 / 42 x 40 = 372', () => eq(L.runden(391 / 42 * 40), 372));
test('Freie Ergebnisse: beste, 32 bis 40, keine 0', () => {
  const z = alle(10); setze(z, 'se', 15, 0, 15, 0); setze(z, 'sp', 0, 0, 0, 0);
  const e = L.berechnen(z); assert(e.b1.gezaehlt.has('se0') && e.b1.gezaehlt.has('se2')); assert(!e.b1.gezaehlt.has('se1') && !e.b1.gezaehlt.has('sp0')); eq(e.b1.anzahl, 32); eq(e.bestanden, true);
});
test('Auswahl optimal (Vergleich mit allen Anzahlen, Zufall)', () => {
  for (let r = 0; r < 500; r++) {
    const z = alle(10); for (const f of L.FAECHER) z.faecher[f.id].sem.forEach(s => s.end = Math.floor(Math.random() * 16));
    const e = L.berechnen(z), muss = L.pflicht(z), v = [];
    for (const kern of ['ma', 'en']) for (let n = 32; n <= 40; n++) {
      let s = 0, d = 0, u = 0, nul = false; const fr = [];
      for (const f of L.FAECHER) for (const q of z.faecher[f.id].sem) if (muss.has(f.id)) { const g = f.id === 'pgw' || f.id === kern ? 2 : 1; s += g * q.end; d += g; if (q.end < 5) u++; if (!q.end) nul = true; } else if (q.end) fr.push(q.end);
      fr.sort((a, b) => b - a); if (fr.length < n - 24) continue;
      for (const p of fr.slice(0, n - 24)) { s += p; d++; if (p < 5) u++; }
      v.push({x: s / d, ok: !nul && u <= n / 5});
    }
    const gut = v.filter(x => x.ok); eq(e.b1.ok, gut.length > 0);
    const l = gut.length ? gut : v; if (l.length) eq(e.b1.punkte, L.runden(Math.max(...l.map(x => x.x)) * 40));
  }
});
test('Nicht bestanden: Pflicht mit 0, zu viele Unterkurse, Block II, eA', () => {
  eq(L.berechnen(setze(alle(12), 'th', 0, 12, 12, 12)).bestanden, false);
  eq(L.berechnen(setze(setze(alle(12), 'th', 4, 4, 4, 4), 'de', 4, 4, 12, 12)).bestanden, true); // 6 von 32
  eq(L.berechnen(setze(setze(alle(12), 'th', 4, 4, 4, 4), 'de', 4, 4, 4, 4)).b1.anzahl, 40); // 8 von 40
  eq(L.berechnen(setze(setze(setze(alle(12), 'th', 4, 4, 4, 4), 'de', 4, 4, 4, 4), 'ph', 4, 12, 12, 12)).bestanden, false); // 9
  let z = alle(15); z.pruef.forEach((p, i) => p.p = [4, 4, 4, 15][i]); eq(L.berechnen(z).bestanden, false);
  z = alle(15); z.pruef.forEach((p, i) => p.p = [4, 4, 4, 4][i]); eq(L.berechnen(z).b2, 80); eq(L.berechnen(z).bestanden, false);
});
test('Schätzung: Fachschnitt, sonst Annahme', () => {
  const z = L.neu(); let e = L.berechnen(z); eq(e.gesamt, 600); eq(e.faecher.ma.sem[0].geschaetzt, true);
  setze(z, 'ma', 13, 12); e = L.berechnen(z); eq(e.faecher.ma.schnitt, 12.5); eq(e.faecher.ma.sem[2].p, 13); eq(e.pruef[1].punkte, 65);
  z.annahme = 5; eq(L.berechnen(z).faecher.de.sem[0].p, 5);
});
test('Wunschnote', () => {
  const z = L.neu(); // alles offen: Schnitt x => Block I + II = 60x
  const n = L.noetig(z, 23); assert(L.berechnen(z, n).gesamt >= 589 && L.berechnen(z, n - 0.01).gesamt < 589); eq(n, 9.82); // 392,8 -> 393 und 4 x 49,1 -> 196
  eq(L.noetig(z, 40), 5); eq(L.noetig(setze(L.neu(), 'th', 0), 40), null);
  eq(L.offenes(alle(10)), false); eq(L.noetig(alle(10), 22), null); eq(L.noetig(alle(10), 23), 0);
  eq(L.noetig(setze(L.neu(), 'ma', 1, 1, 1, 1), 6), null);
});
test('Prüfungsfachwahl', () => {
  const z = L.neu();
  eq(L.pruefungWaehlen(z, 0, 'ge'), null); eq(L.pruefungWaehlen(z, 3, 'se'), null);
  eq(L.pruefungWaehlen(z, 0, 'geo').profil, 'geo'); eq(L.pruefungWaehlen(z, 1, 'de').pruef[1].fach, 'de');
  eq(L.kernWahl(L.pruefungWaehlen(z, 1, 'de')).join(), 'en');
});
test('Beschädigter Speicher wird bereinigt', () => {
  for (const r of [null, 5, {}, {faecher: {ma: {}}}, {pruef: [null]}, {profil: 'geo'}, {pruef: 'x', annahme: 99}]) assert(L.berechnen(L.saeubern(r)).gesamt > 0);
  const z = alle(7); z.kern = 'en'; assert.deepStrictEqual(L.saeubern(JSON.parse(JSON.stringify(z))), z);
});
console.log(`\n${ok} bestanden, ${fehler} fehlgeschlagen`); process.exit(fehler ? 1 : 0);
