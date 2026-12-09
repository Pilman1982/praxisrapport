# -*- coding: utf-8 -*-
"""Daily Grades: Absenzliste für die Excel-Ablage in Teams (Entscheid 09.12.2026).
Jede Datei der Apps (Tablet und Laptop, Küche und Service) trägt den Block «absenzliste»:
Datum, Name, Fach, Art, Anzahl in Lektionen (Absenz Küche 5, Service 4, Verspätung 1, Team Market verspätet 1),
dazu Excel-Datumszahl, Klasse, N°, Outlet (Service: Restaurant des Tages), Dozent/in, Quelle und eindeutiger Schlüssel.
Anwesend und Team Market zählen nicht. Unentschuldigt ergibt zusätzlich die Tagesnote 1.00, entschuldigt keine Note. Die Notenzentrale exportiert die Absenzen in derselben Reihenfolge und Gewichtung."""
import pathlib, json, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).parent.parent; D = R/"docs"
res = []
def ok(n, c, i=""): res.append(("OK      " if c else "FEHLER  ") + "%-86s %s" % (n, str(i)[:200]))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(D))); U = "http://127.0.0.1:%d/" % srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()

DATES = ["2027-02-15", "2027-02-16", "2027-02-17", "2027-02-18", "2027-02-22", "2027-02-23", "2027-02-24", "2027-02-25", "2027-03-01", "2027-03-02"]
SETUP = """([dates, area])=>{
  S.settings.slotDates = dates; S.settings.semester = "FS27"; S.settings.paketId = "Paket_Zyklus-1-1_" + area + "_Test_10T";
  S.settings.outlet = area === "Service" ? "Umami" : "The Essence"; S.settings.teacher = "Lehrer Test"; S.settings.group = "HFD";
  S.students = [{id:"a1", name:"Da Silva Rui", nachname:"Da Silva", vorname:"Rui", nr:"1021", klasse:"HFE1"},
                {id:"a2", name:"Muster Emma", nachname:"Muster", vorname:"Emma", nr:"1022"},
                {id:"a3", name:"Beispiel Berta", nachname:"Beispiel", vorname:"Berta", nr:"1023"}];
  const r = att => ({att, obs:[], note:null});
  S.days = {d01:{a1:r("unexcused"), a2:r("late"), a3:r("present")},
            d02:{a1:r("excused"), a2:r("tml"), a3:r("tm")},
            d03:{a3:Object.assign(r("late"), {outlet:"Da Fortunat"})}};
  S.dayMeta = {d02:{teacher:"Vertretung Test"}};
  return snapshot();
}"""
PAGES = [("kueche/Kuechenrapport_Mobil.html", "Kueche", "Küche", 5), ("kueche/Kuechenrapport.html", "Kueche", "Küche", 5),
         ("kueche/Kuechenrapport_4Tage_Exam.html", "Kueche", "Küche", 5),
         ("service/Servicerapport_Mobil.html", "Service", "Service", 4), ("service/Servicerapport.html", "Service", "Service", 4)]

with sync_playwright() as p:
    b = p.chromium.launch()
    snaps = []
    for path, area, fach, lekt in PAGES:
        A = path.split("/")[1].replace(".html", "") + ": "
        c = b.new_context(viewport={"width":1200, "height":900}); c.route("https://**", lambda r: r.abort())
        pg = c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda d: d.accept())
        pg.goto(U + path); pg.wait_for_timeout(400)
        sn = pg.evaluate(SETUP, [DATES, area]); snaps.append(sn)
        al = sn.get("absenzliste") or {}; E = al.get("eintraege") or []
        ok(A + "Block absenzliste vorhanden, Format und Semester", al.get("format") == "dg-absenzliste" and al.get("semester") == "FS27" and al.get("fach") == fach, {k: al.get(k) for k in ("format", "semester", "fach")})
        kurz = [(e["datum"], e["name"], e["fach"], e["art"], e["anzahl"]) for e in E]
        soll = [("2027-02-15", "Da Silva Rui", fach, "Absenz unentschuldigt", lekt), ("2027-02-15", "Muster Emma", fach, "Verspätung", 1),
                ("2027-02-16", "Da Silva Rui", fach, "Absenz entschuldigt", lekt), ("2027-02-16", "Muster Emma", fach, "Verspätung (Team Market)", 1)]
        soll.append(("2027-02-17", "Beispiel Berta", fach, "Verspätung", 1))
        ok(A + "Zeilen: Datum, Name, Fach, Art, Anzahl (Absenz %d, Verspätung 1); anwesend und Team Market fehlen" % lekt, kurz == soll, kurz)
        ok(A + "Excel-Datumszahl (15.02.2027 = 46433)", E and E[0]["datumExcel"] == 46433, E and E[0]["datumExcel"])
        ok(A + "Klasse aus der Person, sonst aus dem Paket; N° ohne Leerzeichen", E and E[0]["klasse"] == "HFE1" and E[1]["klasse"] == "HFD" and E[0]["nr"] == "1021", [(e["klasse"], e["nr"]) for e in E[:2]])
        ok(A + "Dozent/in des Tages (Vertretung), sonst aus dem Paket", [e["dozent"] for e in E[:4]] == ["Lehrer Test", "Lehrer Test", "Vertretung Test", "Vertretung Test"], [e["dozent"] for e in E])
        q = al.get("quelle", "")
        ok(A + "Quelle = Paket + Dozent, nur einfache Zeichen", q == "Paket_Zyklus-1-1_" + area + "_Test_10T_Lehrer-Test" and all(e["quelle"] == q for e in E), q)
        ok(A + "Schlüssel eindeutig", len({e["schluessel"] for e in E}) == len(E), [e["schluessel"] for e in E])
        if area == "Service":
            ok(A + "Outlet: Restaurant des Tages (Wechsel)", E[-1]["outlet"] == "Da Fortunat" and E[0]["outlet"] == "Umami", [e["outlet"] for e in E])
        # Regel Michael 09.12.2026: unentschuldigt = Lektionen + Tagesnote 1.00 (zählt im Durchschnitt);
        # entschuldigt = Lektionen, aber keine Tagesnote (zählt nicht im Durchschnitt)
        g = pg.evaluate("""()=>{ const D = typeof n2Day === 'function' ? n2Day : dayTotal;
          const P = typeof n2Praxis === 'function' ? (sid => n2Praxis(sid).n) : (sid => summary(sid, 'all').counted);
          return {unx: D('d01','a1'), exc: D('d02','a1'), n: P('a1')}; }""")
        ok(A + "unentschuldigt: Tagesnote 1.00, zählt; entschuldigt: keine Note, zählt nicht", g["unx"] == 1 and g["exc"] is None and g["n"] == 1, g)
        # Ohne Semester im Paket: aus dem Datum (Februar = FS)
        sem = pg.evaluate("()=>{ delete S.settings.semester; return snapshot().absenzliste.semester; }")
        ok(A + "ohne Semester im Paket: aus dem Datum", sem == "FS27", sem)
        # Ohne Paket-ID: Quelle aus App, Outlet, Variante, erstem Datum
        q2 = pg.evaluate("()=>{ delete S.settings.paketId; S.settings.teacher = \"Zoë O'Neill\"; return snapshot().absenzliste.quelle; }")
        ok(A + "ohne Paket-ID und mit Apostroph im Namen: Quelle ohne Sonderzeichen", "'" not in q2 and "2027-02-15" in q2 and q2.endswith("Zoe-O-Neill"), q2)
        # Kaputte Daten halten nichts an
        bad = pg.evaluate("()=>{ S.students.push(null, 5, {id:'x'}); S.days.d04 = 'kaputt'; S.days.d05 = {x:null, a1:{att:'late'}}; return snapshot().absenzliste.eintraege.length; }")
        ok(A + "kaputte Einträge werden übersprungen", bad == len(soll) + 1, bad)
        ok(A + "keine Seitenfehler", not errs, errs)
        c.close()

    # Notenzentrale: gleiche Gewichtung und Reihenfolge
    c = b.new_context(viewport={"width":1300, "height":900}); c.route("https://**", lambda r: r.abort())
    pg = c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(U + "notenzentrale.html"); pg.wait_for_timeout(400)
    rows = pg.evaluate("(ts)=>{ NZ.addTexts(ts.map((t, i)=>({name:'f'+i+'.json', text:t}))); NZ.setTab('ab'); return NZ.absExportRows(); }",
                       [json.dumps(snaps[1]), json.dumps(snaps[4])])
    ok("Notenzentrale: Spalten beginnen mit Datum, Name, Fach, Art, Anzahl", rows and list(rows[0].keys())[:5] == ["Datum", "Name", "Fach", "Art", "Anzahl"], rows and list(rows[0].keys()))
    s = sorted((r["Fach"], r["Art"], r["Anzahl"]) for r in rows)
    ok("Notenzentrale: Küche Absenz 5, Service Absenz 4, Verspätung 1", ("Küche", "unentschuldigt", 5) in s and ("Service", "entschuldigt", 4) in s and ("Küche", "verspätet", 1) in s and ("Service", "Team Market, verspätet", 1) in s, s)
    txt = pg.text_content("#view")
    ok("Notenzentrale: Ansicht Absenzen zeigt Lektionen", "Lektionen" in txt, "")
    ok("Notenzentrale: keine Seitenfehler", not errs, errs)
    b.close()

srv.shutdown()
out = "\n".join(res); n_ok = sum(r.startswith("OK") for r in res)
out += "\n\n%d von %d bestanden" % (n_ok, len(res))
(R/"tests"/"Testprotokoll_Absenzliste.txt").write_text(out, encoding="utf-8")
print(out)
