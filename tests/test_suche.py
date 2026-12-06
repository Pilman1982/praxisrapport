# -*- coding: utf-8 -*-
"""Suche «Wo ist …?» (06.12.2026): Verzeichnis im Semesterpaket (Cockpit) und Suche auf der Startseite mein.html."""
import pathlib, json
import tempfile as _tf; OUT = _tf.mkdtemp(prefix="dg_suche_")
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).parent.parent
D = R / "docs"
PLAN = json.loads((R / "testdaten/turnusplan_BEISPIEL.json").read_text(encoding="utf-8"))
res = []
def ok(n, c, i=""): res.append(("OK      " if c else "FEHLER  ") + "%-66s %s" % (n, str(i)[:130]))
# fester Tag fuer die Anzeige «Heute»: Mittwoch 14.10.2026
FIX = "(()=>{const T=new Date(2026,9,14,10).getTime();const O=Date;class F extends O{constructor(...a){super(...(a.length?a:[T]))} static now(){return T}};window.Date=F;})()"

# Plan mit Sonderfaellen: Tagesplan mit Schicht, Wechsel im Service, Nickname mit HTML
P = json.loads(json.dumps(PLAN))
lea = P["studierende"][0]
lea["nickname"] = "<b>Lee</b>"
svc = next(s for s in P["studierende"] if any(e["bereich"] == "service" and e.get("wechsel") for e in s["einsaetze"])) if any(
    e.get("wechsel") for s in P["studierende"] for e in s["einsaetze"]) else None

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(accept_downloads=True); pg = c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto((D / "cockpit.html").as_uri()); pg.wait_for_timeout(400)
    pg.fill("#planText", json.dumps(P, ensure_ascii=False)); pg.click("#btnPlan"); pg.wait_for_timeout(300)
    sp = pg.evaluate("()=>semesterPackages().map(x=>({file:x.file, data:x.data}))")
    ok("Cockpit: Semesterpakete erzeugt", len(sp) >= 5, len(sp))
    vz = sp[0]["data"].get("verzeichnis")
    ok("Jedes Semesterpaket enthaelt das Verzeichnis", all(isinstance(x["data"].get("verzeichnis"), list) for x in sp), "")
    ok("Verzeichnis: alle 30 Studierenden", vz and len(vz) == 30, vz and len(vz))
    ok("Verzeichnis ohne Fotos und E-Mail", "foto" not in json.dumps(vz) and "@" not in json.dumps(vz), "")
    lv = next(x for x in vz if x["n"] == "Ammann" and x["v"] == "Lea")
    k = [e for e in lv["e"] if e[1] == "kueche"]; s_ = [e for e in lv["e"] if e[1] == "service"]
    ok("Lea Ammann: 10 Kuechentage The Essence, letzter Tag Exam", len(k) == 10 and all(e[2] == "The Essence" for e in k) and k[-1][4] == 1 and sum(e[4] for e in k) == 1, k[-1])
    ok("Lea Ammann: 10 Servicetage danach", len(s_) == 10 and s_[0][0] > k[-1][0], s_[:1])
    ok("Nickname und Klasse im Verzeichnis", lv["k"] == "<b>Lee</b>" and lv["c"] == "HFD", lv)
    # Tagesplan mit Schicht und Ort pro Tag
    P2 = json.loads(json.dumps(P)); e0 = P2["studierende"][1]["einsaetze"][0]
    e0["tage"] = [{"datum": "2026-10-12", "outlet": "Umami", "schicht": "CS1"}, {"datum": "2026-10-13", "schicht": "OC"}]
    pg.fill("#planText", json.dumps(P2, ensure_ascii=False)); pg.click("#btnPlan"); pg.wait_for_timeout(300)
    v2 = pg.evaluate("()=>verzeichnis()")
    x2 = next(x for x in v2 if x["n"] == P2["studierende"][1]["nachname"] and x["v"] == P2["studierende"][1]["vorname"])
    t2 = [e for e in x2["e"] if e[0] in ("2026-10-12", "2026-10-13")]
    ok("Tagesplan: Ort und Schicht pro Tag uebernommen", ["2026-10-12", e0["bereich"].replace("patisserie", "kueche"), "Umami", "CS1", 0] in t2 and any(e[3] == "OC" for e in t2), t2)
    # Wechsel im Service: Ort ab Wechseldatum
    P3 = json.loads(json.dumps(P)); st3 = P3["studierende"][2]
    es = next((e for e in st3["einsaetze"] if e["bereich"] == "service"), None)
    if es:
        es["wechsel"] = {"outlet": "Da Fortunat", "ab": es["bis"][:8] + "%02d" % max(1, int(es["bis"][8:]) - 3)}
        pg.fill("#planText", json.dumps(P3, ensure_ascii=False)); pg.click("#btnPlan"); pg.wait_for_timeout(300)
        v3 = pg.evaluate("()=>verzeichnis()")
        x3 = next(x for x in v3 if x["n"] == st3["nachname"] and x["v"] == st3["vorname"])
        sv = [e for e in x3["e"] if e[1] == "service"]
        ok("Wechsel: vor dem Datum Stammort, ab dem Datum zweites Restaurant",
           all(e[2] == es["outlet"] for e in sv if e[0] < es["wechsel"]["ab"]) and all(e[2] == "Da Fortunat" for e in sv if e[0] >= es["wechsel"]["ab"]), [e[:3] for e in sv][-4:])
    ok("Cockpit: keine JavaScript-Fehler", not errs, errs)
    c.close()

    f = pathlib.Path(OUT) / "Semesterpaket_test.json"; f.write_text(json.dumps(sp[0]["data"], ensure_ascii=False), encoding="utf-8")
    old = dict(sp[0]["data"]); old.pop("verzeichnis"); fo = pathlib.Path(OUT) / "Semesterpaket_alt.json"; fo.write_text(json.dumps(old, ensure_ascii=False), encoding="utf-8")

    for width in (1280, 360):
        c = b.new_context(viewport={"width": width, "height": 800}); c.add_init_script(FIX)
        pg = c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto((D / "mein.html").as_uri() + "#lang=de"); pg.wait_for_timeout(300)
        ok("[%d] ohne Paket keine Suche" % width, pg.locator("#find").count() == 0, "")
        pg.set_input_files("#file", str(f)); pg.wait_for_timeout(500)
        ok("[%d] Suchfeld oben auf der Startseite" % width, pg.locator("#find").count() == 1 and pg.locator("#main > .card").nth(1).get_attribute("id") == "suche", "")
        pg.fill("#find", "ammann"); pg.wait_for_timeout(100)
        hit = pg.locator(".hit").first
        ok("[%d] Suche nach Nachname klein geschrieben" % width, pg.locator(".hit").count() == 1, pg.locator(".hit").count())
        tx = hit.inner_text()
        ok("[%d] Heute (Mi 14.10.2026): Küche · The Essence" % width, "heute · mi 14.10." in tx.lower() and "Küche · The Essence" in tx, tx[:160])
        ok("[%d] Nickname als Text, nicht als HTML" % width, hit.locator(".nk").inner_text() == "<b>Lee</b>" and hit.locator(".nk b").count() == 0, "")
        pg.fill("#find", "lee"); pg.wait_for_timeout(100)
        ok("[%d] Suche nach Nickname findet die Person" % width, "Ammann" in pg.locator("#hits").inner_text(), "")
        pg.fill("#find", "lea amm"); pg.wait_for_timeout(100)
        ok("[%d] Vorname und Nachname zusammen (Teilwörter)" % width, pg.locator(".hit").count() == 1, pg.locator(".hit").count())
        pg.fill("#find", "Ämmann"); pg.wait_for_timeout(100)
        ok("[%d] Akzente egal" % width, pg.locator(".hit").count() == 1, "")
        pg.fill("#find", "xyzq"); pg.wait_for_timeout(100)
        ok("[%d] Kein Treffer: Meldung" % width, "Niemand gefunden" in pg.locator("#hits").inner_text(), "")
        pg.fill("#find", "a"); pg.wait_for_timeout(100)
        ok("[%d] Viele Treffer: höchstens 12 Karten und Hinweis" % width, pg.locator(".hit").count() == 12 and "verfeinern" in pg.locator("#hits").inner_text(), pg.locator(".hit").count())
        ow = pg.evaluate("()=>document.documentElement.scrollWidth <= window.innerWidth + 1")
        ok("[%d] kein seitliches Scrollen" % width, ow, "")
        pg.fill("#find", "ammann"); pg.wait_for_timeout(100)
        pg.screenshot(path=OUT + "/suche_%d.png" % width, full_page=True)
        # Sprache wechseln: Suchtext bleibt, Texte englisch
        pg.click("#lang"); pg.wait_for_timeout(100)
        ok("[%d] Sprachwechsel: Suchtext bleibt, Englisch" % width, pg.input_value("#find") == "ammann" and "Kitchen · The Essence" in pg.locator(".hit").first.inner_text(), "")
        pg.click("#lang"); pg.wait_for_timeout(100)
        ok("[%d] Thai: Bereich übersetzt" % width, "ครัว · The Essence" in pg.locator(".hit").first.inner_text(), "")
        pg.click("#lang"); pg.wait_for_timeout(100)
        ok("[%d] Rapport öffnen bleibt erreichbar" % width, pg.locator("button.btn.pri").count() >= 1, "")
        ok("[%d] keine JavaScript-Fehler" % width, not errs, errs)
        c.close()

    # #suche setzt den Cursor ins Suchfeld; altes Paket ohne Verzeichnis: Hinweis
    c = b.new_context(); c.add_init_script(FIX); pg = c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto((D / "mein.html").as_uri()); pg.set_input_files("#file", str(f)); pg.wait_for_timeout(400)
    pg.goto((D / "mein.html").as_uri() + "#suche"); pg.reload(); pg.wait_for_timeout(500)
    ok("#suche: Cursor im Suchfeld", pg.evaluate("()=>document.activeElement && document.activeElement.id") == "find", "")
    pg.set_input_files("#file", str(fo)); pg.wait_for_timeout(400)
    ok("Altes Semesterpaket: Hinweis statt Suchfeld", pg.locator("#find").count() == 0 and "neue Semesterpaket" in pg.locator("#suche").inner_text(), "")
    ok("Altes Semesterpaket: Rapporte weiter normal", pg.locator("button.btn.pri").count() >= 1, "")
    # kaputtes Verzeichnis darf die Seite nicht anhalten
    bad = dict(sp[0]["data"]); bad["verzeichnis"] = [None, 5, {"n": 7, "e": "x"}, {"n": "Muster", "v": "Max", "e": [["kein-datum"], ["2026-10-14", "kueche", {"x": 1}]]}]
    fb = pathlib.Path(OUT) / "Semesterpaket_kaputt.json"; fb.write_text(json.dumps(bad), encoding="utf-8")
    pg.set_input_files("#file", str(fb)); pg.wait_for_timeout(400); pg.fill("#find", "muster"); pg.wait_for_timeout(100)
    ok("Beschädigtes Verzeichnis: Seite läuft, Person gefunden", pg.locator(".hit").count() == 1 and pg.locator("button.btn.pri").count() >= 1, "")
    ok("keine JavaScript-Fehler", not errs, errs)
    b.close()

n_ok = sum(1 for r in res if r.startswith("OK")); txt = "Testprotokoll Suche «Wo ist …?» (06.12.2026)\n\n" + "\n".join(res) + "\n\n%d von %d bestanden\n" % (n_ok, len(res))
(pathlib.Path(__file__).parent / "Testprotokoll_Suche.txt").write_text(txt, encoding="utf-8"); print(txt)
print("Bilder:", OUT)
