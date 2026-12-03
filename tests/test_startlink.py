import pathlib
import tempfile as _tf; OUT = _tf.mkdtemp(prefix="dg_test_")
from playwright.sync_api import sync_playwright
R=pathlib.Path(__file__).parent.parent; res=[]
def ok(n,c,i=""): res.append(("OK      " if c else "FEHLER  ")+"%-60s %s"%(n,i))
with sync_playwright() as p:
    b=p.chromium.launch()
    for lab,f in (("Kueche Mobil","Kuechenrapport_Mobil.html"),("Service Mobil","Servicerapport_Mobil.html")):
        c=b.new_context(viewport={"width":390,"height":844}); pg=c.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
        url=(R/"src/dist"/f).as_uri()+"#lang=th&outlet=Umami&klasse=hfe1&gruppe=team%202&plan=mo:Berta,tu:Berta,we:Anna,th:Anna"
        pg.goto(url); pg.wait_for_timeout(300)
        st=pg.evaluate("()=>({l:S.settings.uiLang,o:S.settings.outlet,g:S.settings.group,t:S.settings.team,te:S.settings.teacher,lang:document.documentElement.lang})")
        ok(lab+": Sprache Thai aus dem Link",st["l"]=="th" and st["lang"]=="th",st)
        ok(lab+": Outlet, Klasse, Gruppe aus dem Link",st["o"]=="Umami" and st["g"]=="HFE1" and st["t"]=="Team 2",st)
        ok(lab+": Dozent = beide Namen",st["te"]=="Berta / Anna",st["te"])
        tp=pg.evaluate("""()=>{ const sl=slots(); const mo=sl.find(s=>s.wd==='mo'), we=sl.find(s=>s.wd==='we');
            openSlot(mo.id); openSlot(we.id); return [S.dayMeta[mo.id].teacher, S.dayMeta[we.id].teacher]; }""")
        ok(lab+": Montag bewertet Berta, Mittwoch Anna",tp==["Berta","Anna"],tp)
        # neu laden ohne Link: Einstellungen bleiben
        pg.goto((R/"src/dist"/f).as_uri()); pg.wait_for_timeout(300)
        st2=pg.evaluate("()=>[S.settings.uiLang,S.settings.outlet]")
        ok(lab+": ohne Link bleibt Thai und Umami gespeichert",st2==["th","Umami"],st2)
        # Link ohne Hash veraendert nichts, unbekannte Sprache wird ignoriert
        pg.goto((R/"src/dist"/f).as_uri()+"#lang=xx"); pg.wait_for_timeout(200)
        ok(lab+": unbekannte Sprache wird ignoriert",pg.evaluate("()=>S.settings.uiLang")=="th")
        pg.screenshot(path=OUT + "/sl_%s.png"%lab.split()[0])
        ok(lab+": keine JavaScript-Fehler",not errs,errs)
        c.close()
    b.close()
print("\n".join(res)); print(sum(r.startswith("OK") for r in res),"von",len(res))
open(R/"tests"/"Testprotokoll_Startlink.txt","w",encoding="utf-8").write("PRUEFUNG STARTLINK 05.10.2026\n\n"+"\n".join(res)+"\n")

# Fehlercode fuer Aufrufer (tests/alle_tests.py): 1, sobald eine Pruefung FEHLER meldet
raise SystemExit(1 if any(str(x).startswith("FEHLER") for x in res) else 0)
