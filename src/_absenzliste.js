/* ---- Daily Grades: Absenzliste für die Ablage in Teams (Entscheid 09.12.2026) ----
   Jede gesendete oder gesicherte Datei trägt zusätzlich den Block «absenzliste»: alle Absenzen und Verspätungen
   der Datei als fertige Zeilen. Der Power-Automate-Flow «Daily Grades: Rapporte nach Teams» schreibt sie in die
   Excel-Liste «<Semester>_ALLG_Absenzen.xlsx» (Tabelle «Absenzen») im Team Praxis-Ausbildung, ohne das Datenmodell
   der Apps kennen zu müssen.
   Gewichtung (in Lektionen): Absenz Küche 5, Absenz Service 4, Verspätung 1 (auch Team Market verspätet).
   Quelle = Paket und bewertende Person. Der Flow ersetzt bei jeder neuen Datei alle Zeilen dieser Quelle;
   so wirken Korrekturen (neue Tagesdatei) auch in der Liste, und nichts wird doppelt gezählt.
   Wichtig: nur var und function (kein const/let), wie im gemeinsamen Stand. */
var DG_ABS_LEKTIONEN = {Kuechenrapport:5, Servicerapport:4};
function dgAbsText(v){ return (v == null || typeof v === "object") ? "" : String(v).trim(); }
/* Excel-Datumszahl (Tage seit 30.12.1899): Excel zeigt sie mit dem Format der Spalte als Datum */
function dgAbsExcelTag(iso){
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || "")); if(!m) return null;
  return Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 86400000);
}
/* Quelle und Schlüssel nur mit einfachen Zeichen: der Flow filtert damit (OData, keine Apostrophe) */
function dgAbsCode(s){ return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9._]+/g, "-").replace(/^-+|-+$/g, ""); }
/* Semester aus dem Datum, wie in der Notenzentrale: Februar bis Juli FS, sonst HS (Januar zählt zum HS davor) */
function dgAbsSemester(d){
  var m = /^(\d{4})-(\d{2})-\d{2}$/.exec(String(d || "")); if(!m) return "";
  var y = +m[1], mo = +m[2];
  return (mo >= 2 && mo <= 7) ? "FS" + String(y).slice(2) : "HS" + String(mo === 1 ? y - 1 : y).slice(2);
}
function dgAbsenzliste(o, sl){
  o = o || {}; sl = Array.isArray(sl) ? sl : [];
  var st = o.settings || {}, dm = o.dayMeta || {}, days = o.days || {};
  var fach = o.app === "Servicerapport" ? "Service" : "Küche";
  var lekt = DG_ABS_LEKTIONEN[o.app] || 5;
  var first = (sl.filter(function(s){ return s && s.date; })[0] || {}).date || "";
  var paket = dgAbsText(st.paketId) || [o.app, st.outlet, o.variant, first].map(dgAbsText).filter(Boolean).join("_");
  var quelle = dgAbsCode(paket) + "_" + (dgAbsCode(st.teacher) || "ohne-Dozent");
  var rows = [];
  sl.forEach(function(s){
    var recs = days[s.id]; if(!recs || typeof recs !== "object") return;
    var meta = dm[s.id] || {};
    var datum = s.date || (/^\d{4}-\d{2}-\d{2}$/.test(String(meta.date || "")) ? meta.date : "");
    (o.students || []).forEach(function(p){
      if(!p || typeof p !== "object") return;
      var r = recs[p.id]; if(!r || typeof r !== "object") return;
      var a = r.att, art = a === "excused" ? "Absenz entschuldigt" : a === "unexcused" ? "Absenz unentschuldigt"
            : a === "late" ? "Verspätung" : a === "tml" ? "Verspätung (Team Market)" : "";
      if(!art) return;
      var nach = dgAbsText(p.nachname) || dgAbsText(p.last), vor = dgAbsText(p.vorname) || dgAbsText(p.first);
      var name = (nach || vor) ? [nach, vor].filter(Boolean).join(" ") : dgAbsText(p.name);
      var nr = dgAbsText(p.nr).replace(/\s+/g, "");
      rows.push({
        schluessel: quelle + "_" + (datum || s.id) + "_" + (dgAbsCode(nr) || dgAbsCode(name) || dgAbsCode(p.id)),
        datum: datum, datumExcel: dgAbsExcelTag(datum), name: name, fach: fach, art: art,
        anzahl: (a === "late" || a === "tml") ? 1 : lekt,
        klasse: dgAbsText(p.klasse) || dgAbsText(st.group), nr: nr,
        outlet: dgAbsText(r.outlet) || dgAbsText(st.outlet), dozent: dgAbsText(meta.teacher) || dgAbsText(st.teacher),
        exam: !!s.exam, quelle: quelle
      });
    });
  });
  rows.sort(function(x, y){ return String(x.datum).localeCompare(String(y.datum)) || x.name.localeCompare(y.name, "de"); });
  return {format:"dg-absenzliste", version:1, semester: dgAbsText(st.semester) || dgAbsSemester(first || (rows[0] || {}).datum), quelle: quelle, fach: fach,
          lektionen: {absenz: lekt, verspaetung: 1}, eintraege: rows};
}
