# -*- coding: utf-8 -*-
"""Alle Testreihen nacheinander ausfuehren und am Schluss eine Uebersicht zeigen.

Aufruf:  python3 tests/alle_tests.py
Endet mit Fehlercode 1, sobald eine Testreihe eine Pruefung mit FEHLER meldet oder abbricht.
Die Testprotokolle (tests/Testprotokoll_*.txt) werden dabei wie bisher neu geschrieben.
"""
import pathlib, subprocess, sys, time

T = pathlib.Path(__file__).parent
reihen = sorted(T.glob("test_*.py"))
ergebnis = []
start_alle = time.time()
for f in reihen:
    t0 = time.time()
    r = subprocess.run([sys.executable, str(f)], capture_output=True, text=True, encoding="utf-8", errors="replace")
    out = r.stdout + r.stderr
    n_ok = sum(1 for z in out.splitlines() if z.startswith("OK"))
    fehler = [z for z in out.splitlines() if z.startswith("FEHLER")]
    gut = r.returncode == 0 and not fehler
    ergebnis.append((f.name, gut, n_ok, len(fehler), time.time() - t0))
    print("%-30s %s  %4d OK  %2d FEHLER  %5.0f s" % (f.name, "gut   " if gut else "FEHLER", n_ok, len(fehler), time.time() - t0), flush=True)
    for z in fehler:
        print("    " + z.strip())
    if r.returncode and not fehler:
        print("    Abbruch (Fehlercode %d): %s" % (r.returncode, (out.strip().splitlines() or [""])[-1][:200]))

schlecht = [e for e in ergebnis if not e[1]]
print("\n%d von %d Testreihen gut, %d Pruefungen OK, %d FEHLER, %.0f s" % (
    len(ergebnis) - len(schlecht), len(ergebnis), sum(e[2] for e in ergebnis), sum(e[3] for e in ergebnis), time.time() - start_alle))
sys.exit(1 if schlecht else 0)
