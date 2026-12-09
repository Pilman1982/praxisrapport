
/* ====================================================================================
   Noten 2.0 · gemeinsamer Zusatz fuer Kuechen- und Servicerapport Mobil (05.10.2026)
   - Noten sichtbar fuer Dozierende: Tagesnote, Praxis-Durchschnitt, Exam, Schlussnote
   - Wirkung jedes Bausteins auf die Note (z. B. -0.50, K.-o. = 1.0)
   - Rechnung identisch zur Laptop-Fassung (Basisnote, Abweichung, Kappung, Doppelgewicht)
   ==================================================================================== */
function dmy(d){ return String(d).slice(8,10) + "." + String(d).slice(5,7) + "."; }
/* Doppelt gewichtet (fest seit 31.10.2026): critWeight aus _scriptA.js bzw. _mobile_head.html, Küche Hygiene, Service Gastgeberhaltung und Hygiene */
const N2_LATE = CHIP["tea-lt"] ? "tea-lt" : "tea-n1";
const N2T = {
  de:{grades:"Noten", today:"Tag", praxis:"Ø Praxis", exam:"Exam", final:"Schlussnote", counted:"Tage gewertet",
      none:"–", hint:"Gleiche Rechnung wie am Laptop: Basisnote, Abweichungen pro Kriterium, Kappung, doppelte Gewichtung. Exam Day separat, Schlussnote 2/3 Praxis + 1/3 Exam.",
      crit:"Kriterien Ø", abs:"Absenzen"},
  en:{grades:"Grades", today:"Day", praxis:"Ø Practice", exam:"Exam", final:"Final grade", counted:"days counted",
      none:"–", hint:"Same calculation as on the laptop: baseline, deviations per criterion, capping, double weight. Exam Day separate, final grade 2/3 practice + 1/3 exam.",
      crit:"Criteria Ø", abs:"Absences"},
  th:{grades:"คะแนน", today:"วันนี้", praxis:"เฉลี่ยภาคปฏิบัติ", exam:"สอบ", final:"คะแนนรวม", counted:"วันที่นับ",
      none:"–", hint:"คำนวณเหมือนบนแล็ปท็อป: คะแนนพื้นฐาน ส่วนต่างต่อเกณฑ์ การจำกัดค่า น้ำหนักสองเท่า วันสอบแยก คะแนนรวม 2/3 ภาคปฏิบัติ + 1/3 สอบ",
      crit:"เฉลี่ยตามเกณฑ์", abs:"ขาด/ลา"}
};
const n2t = k => (N2T[L] && N2T[L][k]) || N2T.de[k] || k;
/* Basisnote (Entscheid 11.10.2026): fest 4.50 «erfüllt die Erwartungen», auch für alte Dateien mit 5.00.
   Team Market und OC zählen fest 5.00; verspätet startet der Tag eine Note tiefer (3.50 bzw. 4.00). */
const N2_BASE = 4.5, N2_TM = 5, N2_LATE_MINUS = 1;
function n2Base(){ return N2_BASE; }
/* Anwesenheit "tml" = Team Market und verspätet. «Verspätet» und «Team Market» lassen sich kombinieren. */
function n2AttPressed(a, k){ return k === "late" ? (a === "late" || a === "tml") : k === "tm" ? (a === "tm" || a === "tml") : a === k; }
function n2AttClick(a, k){
  if(k === "late") return a === "tm" ? "tml" : a === "tml" ? "tm" : "late";
  if(k === "tm")   return (a === "late" || a === "tml") ? "tml" : "tm";
  return k;
}
function n2AttLabel(a){ return a === "tml" ? t("teamMarket") + " · " + t("late") : t(a === "tm" ? "teamMarket" : a); }
function n2Obs(r){ return (r && Array.isArray(r.obs)) ? r.obs : []; }
/* Kriteriennoten eines Tages, wie critGradesForDay am Laptop */
function n2Crit(slotId, sid){
  const r = (S.days[slotId] || {})[sid]; if(!r) return null;
  const sl = slots().find(x => x.id === slotId); const isExam = !!(sl && sl.exam);
  const att = ["present","late","excused","unexcused","tm","tml"].indexOf(r.att) >= 0 ? r.att : "present";
  const g = {};
  if(att === "tm" || att === "tml"){ CRITS.forEach(c => g[c.k] = N2_TM - (att === "tml" ? N2_LATE_MINUS : 0)); return g; }
  if(att === "excused" && !isExam) return null;
  if(att === "unexcused" || (isExam && att === "excused")){ CRITS.forEach(c => g[c.k] = 1); return g; }
  const obs = n2Obs(r).map(i => CHIP[i]).filter(Boolean);
  /* Verspätet: der Tag startet eine Note tiefer, 3.50 statt 4.50. */
  const b0 = n2Base() - (att === "late" ? N2_LATE_MINUS : 0);
  const nt = r.note;
  CRITS.forEach(c => {
    const mine = obs.filter(o => o.c === c.k);
    if(mine.some(o => o.ko)){ g[c.k] = 1; return; }
    let d = 0; mine.forEach(o => { d += o.d * o.w; });
    if(nt && nt.crit === c.k && nt.dir && nt.w && String(nt.txt || "").trim()) d += nt.dir * nt.w;   // nur mit Text (Audit 10.11.2026)
    d = Math.max(CAP_NEG, Math.min(CAP_POS, d));
    g[c.k] = Math.max(1, Math.min(6, b0 + d));
  });
  return g;
}
function n2Day(slotId, sid){
  const g = n2Crit(slotId, sid); if(!g) return null;
  let sum = 0, w = 0;
  CRITS.forEach(c => { const ww = critWeight(c.k); sum += g[c.k] * ww; w += ww; });
  return sum / w;
}
function n2Praxis(sid){
  const v = slots().filter(s => !s.exam).map(s => n2Day(s.id, sid)).filter(x => x != null);
  return v.length ? {avg: v.reduce((a, b) => a + b, 0) / v.length, n: v.length} : {avg: null, n: 0};
}
function n2Exam(sid){ const ex = slots().find(s => s.exam); return ex ? n2Day(ex.id, sid) : null; }
function n2Final(sid){ const p = n2Praxis(sid).avg, e = n2Exam(sid); return (p != null && e != null) ? (2 * p + e) / 3 : null; }
const n2Fmt = v => v == null ? "–" : v.toFixed(2);
/* Rundung auf 0.1 (Entscheid 31.10.2026): mit kleinem Zuschlag, damit 4.45 aus einer Rechnung (4.4499999…) 4.5 ergibt */
const n2R1 = v => v == null ? null : Math.round(v * 10 + 1e-9) / 10;
const n2Fmt1 = v => v == null ? "–" : n2R1(v).toFixed(1);   // Schlussnote: auf 0.1 gerundet
/* Farben wie am Laptop: grün ab Basis + 0.25 (über Erwartung), rot unter 4.00 (ungenügend), dazwischen neutral.
   Die Farbe richtet sich nach der angezeigten (gerundeten) Note. */
const n2Cls = v => v == null ? "g-na" : (v >= N2_BASE + 0.25 ? "g-ok" : (v < 4 ? "g-bad" : "g-mid"));
const n2Shown2 = v => v == null ? null : Number(v.toFixed(2));
function n2Effect(c){ return c.ko ? "→ 1.0" : ((c.d > 0 ? "+" : "−") + c.w.toFixed(2)); }
function n2Pill(v, extra){ return el("span",{class:"gpill " + n2Cls(n2Shown2(v)) + (extra ? " " + extra : ""), text: n2Fmt(v)}); }
/* Kopf des Erfassungsblatts: Tagesnote und Praxisdurchschnitt, laufend aktualisiert */
function n2ShowHead(sid){
  const h = document.getElementById("n2grade"); if(!h) return;
  const d = n2Day(curSlot, sid), p = n2Praxis(sid);
  h.className = "gpill big " + n2Cls(n2Shown2(d));
  h.textContent = n2t("today") + " " + n2Fmt(d) + "  ·  Ø " + n2Fmt(p.avg);
}
/* Notenuebersicht (Knopf Ø oben) */
function n2RenderGrades(){
  const root = document.getElementById("view"); root.innerHTML = "";
  const hasEx = slots().some(s => s.exam);
  root.appendChild(el("h2",{class:"sec",text:n2t("grades")}));
  root.appendChild(n2SummaryCard());
  root.appendChild(el("p",{class:"muted",style:"margin:14px 2px 10px",text:n2u("fbHint")}));
  const card = el("div",{class:"card"});
  const ul = el("ul",{class:"slist"});
  S.students.forEach(s => {
    const p = n2Praxis(s.id), e = hasEx ? n2Exam(s.id) : null, f = hasEx ? n2Final(s.id) : null;
    let abs = 0; slots().forEach(x => { const r = (S.days[x.id] || {})[s.id]; if(r && (r.att === "excused" || r.att === "unexcused")) abs++; });
    const li = el("li");
    const row = el("div",{class:"srow grow",style:"cursor:default"});
    const av = (typeof avatar === "function") ? avatar(s, 34) : null; if(av) row.appendChild(av);
    row.appendChild(el("span",{class:"nm"},[document.createTextNode((s.name || "") + ((typeof nickTag === "function") ? nickTag(s) : "")),
      el("div",{class:"sub",text:p.n + " " + n2t("counted") + (abs ? " · " + n2t("abs") + " " + abs : "")})]));
    const box = el("span",{class:"gbox"});
    box.appendChild(el("span",{class:"gl",text:n2t("praxis")})); box.appendChild(n2Pill(p.avg));
    if(hasEx){ box.appendChild(el("span",{class:"gl",text:n2t("exam")})); box.appendChild(n2Pill(e));
               box.appendChild(el("span",{class:"gl",text:n2t("final")}));
               { const fp = el("span",{class:"gpill " + n2Cls(n2R1(f)) + (f != null ? " strong" : ""), text:n2Fmt1(f)}); if(f != null) fp.title = n2Fmt(f); box.appendChild(fp); } }
    row.appendChild(box);
    const sent = n2FbSent(s.id);
    row.appendChild(el("button",{class:"btn fbbtn" + (sent ? " done" : ""),text:"✉ " + n2u("fb") + (sent ? " ✓" : ""),
      title: sent ? n2u("sent") + " " + sent : "", onclick:()=>n2OpenFb(s)}));
    li.appendChild(row); ul.appendChild(li);
  });
  card.appendChild(ul); root.appendChild(card);
  root.appendChild(el("p",{class:"muted",style:"margin:14px 2px 0",text:n2t("hint")}));
}

/* ====================================================================================
   Freitext am Tablet (Entscheid 10.11.2026): Text, Kriterium und Wirkung auf die Note (0.50 oder 1.00, plus oder minus),
   gleich gespeichert wie am Laptop. Ohne Kriterium oder ohne Text wirkt der Freitext nicht auf die Note.
   Ein geleerter Text entfernt den Freitext ganz. Eine am Laptop gesetzte Wirkung 0.25 bleibt wählbar, solange sie besteht.
   ==================================================================================== */
const N2NOTE = {
  de:{crit:"Kriterium", eff:"Wirkung auf die Note", neutral:"nur Bemerkung, keine Wirkung", none:"— kein Kriterium —",
      need:"Für eine Wirkung auf die Note: Text schreiben, Kriterium und Wirkung wählen. Ohne Kriterium bleibt es eine Bemerkung."},
  en:{crit:"Criterion", eff:"Effect on the grade", neutral:"remark only, no effect", none:"— no criterion —",
      need:"For an effect on the grade: write the text, choose criterion and effect. Without a criterion it stays a remark."},
  th:{crit:"หัวข้อประเมิน", eff:"ผลต่อคะแนน", neutral:"บันทึกอย่างเดียว ไม่มีผลต่อคะแนน", none:"— ไม่เลือกหัวข้อ —",
      need:"หากต้องการให้มีผลต่อคะแนน: เขียนข้อความ แล้วเลือกหัวข้อประเมินและผลต่อคะแนน หากไม่เลือกหัวข้อจะเป็นเพียงบันทึก"}
};
function n2NoteForm(body, r, rec, sid){
  const X = N2NOTE[L] || N2NOTE.de;
  const nt = (r && r.note && typeof r.note === "object") ? r.note : {txt:""};
  const st = {crit:String(nt.crit || ""), dir:Number(nt.dir) || 0, w:Number(nt.w) || 0, internal:!!nt.internal};
  const ta = el("textarea",{id:"n2noteTxt",placeholder:t("notePh")});
  ta.value = nt.txt || "";
  const save = () => {
    const txt = ta.value;
    if(!txt.trim()){                                   // geleert: Freitext entfernen, keinen Datensatz anlegen
      const R0 = (S.days[curSlot] || {})[sid];
      if(R0 && R0.note){ R0.note = null; persist(); }
    } else {
      const eff = !!(st.crit && st.dir && st.w);
      rec().note = {txt, crit:st.crit, dir:eff ? st.dir : 0, w:eff ? st.w : 0, internal:st.internal};
      persist();
    }
    const ok = document.getElementById("noteOk"); if(ok) ok.textContent = n2x("saved");
    if(typeof n2ShowHead === "function") n2ShowHead(sid);
    /* Kriteriennoten in der Leiste oben nachführen, ohne das Blatt neu zu zeichnen (das Textfeld behält den Fokus) */
    const g = n2Crit(curSlot, sid);
    if(g) document.querySelectorAll(".sheet .critbar button").forEach((bt, i) => { const c = CRITS[i], sp = bt.querySelector(".cg"); if(c && sp) sp.textContent = g[c.k].toFixed(2); });
  };
  ta.addEventListener("input", save); ta.addEventListener("blur", () => persist());
  body.appendChild(el("div",{class:"field"},[ta]));
  const sc = el("select",{id:"n2noteCrit","aria-label":X.crit,onchange:e=>{ st.crit = e.target.value; save(); }});
  sc.appendChild(el("option",{value:"",text:X.none,selected:!st.crit}));
  CRITS.forEach(c => sc.appendChild(el("option",{value:c.k,text:critName(c.k),selected:st.crit === c.k})));
  const cur = (st.dir && st.w) ? (st.dir > 0 ? "+" : "-") + st.w : "0";
  const opts = [["0", X.neutral], ["+0.5", "+ 0.50"], ["+1", "+ 1.00"], ["-0.5", "− 0.50"], ["-1", "− 1.00"]];
  if(!opts.some(o => o[0] === cur)) opts.push([cur, (st.dir > 0 ? "+ " : "− ") + st.w.toFixed(2)]);
  const se = el("select",{id:"n2noteEff","aria-label":X.eff,onchange:e=>{ const n = parseFloat(e.target.value) || 0; st.dir = n > 0 ? 1 : (n < 0 ? -1 : 0); st.w = Math.abs(n); save(); }});
  opts.forEach(([v, lb]) => se.appendChild(el("option",{value:v,text:lb,selected:cur === v})));
  body.appendChild(el("div",{class:"field"},[el("label",{for:"n2noteCrit",text:X.crit}), sc]));
  body.appendChild(el("div",{class:"field"},[el("label",{for:"n2noteEff",text:X.eff}), se]));
  if(st.internal) body.appendChild(el("p",{class:"muted",style:"margin:0 0 6px",text:n2x("noteIntern")}));
  body.appendChild(el("p",{class:"muted",style:"margin:0",text:X.need}));
  body.appendChild(el("p",{class:"muted",id:"noteOk",style:"margin:6px 0 0;font-size:13px;color:var(--plus,#2f7d4f)",text:""}));
}

/* ====================================================================================
   Feedback-Mail an die Studierenden (Noten 2.0, 05.10.2026)
   Jede/r Dozierende löst sie am Ende ihres/seines Einsatzes selbst aus (Notenübersicht Ø).
   Sprache: Deutsch für HFD, Englisch für HFE1/HFE2 (oder die Sprache aus der Klassenliste).
   Inhalt: was gut lief, wo die Person sich verbessern kann (mit Tipp), freundlicher Abschluss.
   Form (Entscheid 11.10.2026): förmlich, Deutsch «Guten Tag Vorname» mit Sie, Englisch «Dear first name».
   Der Text ist im Blatt frei bearbeitbar und geht über die Mail-App der Dozierenden hinaus.
   ==================================================================================== */
const N2FB = {
  de:{subj:"Ihr Feedback aus der Praxis", hi:"Guten Tag", thanks:"vielen Dank für Ihren Einsatz bei uns", period:"vom {a} bis {b}", intro:"Gerne gebe ich Ihnen ein kurzes Feedback.",
      good:"Das hat mir besonders gefallen:", goodNone:"Sie haben die Erwartungen zuverlässig erfüllt, besonders in diesen Bereichen: {c}.",
      improve:"Hier können Sie sich noch verbessern:", improveNone:"Mir sind keine Punkte aufgefallen, an denen Sie dringend arbeiten müssen. Bleiben Sie dran!",
      tip:"Tipp", often:"mehrmals", late:"Bitte achten Sie auf Pünktlichkeit: Sie waren {n}× verspätet.", unex:"Bitte melden Sie Abwesenheiten immer im Voraus: {n} Tag(e) waren nicht entschuldigt.",
      grades:"Ihre Praxisnote für diesen Einsatz: {p}",
      c1:"Sie waren eine echte Stütze im Team. Machen Sie genau so weiter!", c2:"Sie sind auf einem guten Weg. Mit den Tipps oben holen Sie noch mehr heraus.",
      c3:"Die Grundlage stimmt. Nehmen Sie sich die Punkte oben Schritt für Schritt vor, dann merken Sie schnell Fortschritte.",
      c4:"Ich sehe, dass bei Ihnen noch einiges drin liegt, und ich traue es Ihnen zu. Kommen Sie gerne auf mich zu, wenn Sie Unterstützung möchten.",
      wish:"Ich wünsche Ihnen viel Erfolg und Freude im nächsten Einsatz.", bye:"Freundliche Grüsse"},
  en:{subj:"Your feedback from practical training", hi:"Dear", thanks:"Thank you for your work with us", period:"from {a} to {b}", intro:"Here is some short feedback from me.",
      good:"What I particularly liked:", goodNone:"You reliably met expectations, especially in these areas: {c}.",
      improve:"Where you can still improve:", improveNone:"I did not notice anything you urgently need to work on. Keep it up!",
      tip:"Tip", often:"several times", late:"Please watch your punctuality: you were late {n} time(s).", unex:"Please always report absences in advance: {n} day(s) were unexcused.",
      grades:"Your practice grade for this assignment: {p}",
      c1:"You were a real asset to the team. Keep it up exactly like this!", c2:"You are on a good path. With the tips above you will get even more out of it.",
      c3:"The foundation is there. Work through the points above step by step and you will soon see progress.",
      c4:"I can see there is more in you, and I am confident you can do it. Feel free to come to me if you would like support.",
      wish:"I wish you every success and enjoyment on your next assignment.", bye:"Kind regards"}
};
const N2FBUI = {
  de:{fb:"Feedback", fbTitle:"Feedback-Mail", fbHint:"Am Ende deines Einsatzes: pro Person eine Feedback-Mail. Der Text ist ein Vorschlag, du kannst ihn ändern.",
      withGrades:"Praxisnote mitschicken (ohne Exam)", open:"In Mail öffnen", copy:"Kopieren", close:"Schliessen", noMail:"Keine E-Mail-Adresse hinterlegt. Text kopieren und selbst senden.",
      sent:"gesendet", copied:"Kopiert", lang:"Sprache", replace:"Du hast den Text geändert. Er wird durch den neuen Vorschlag ersetzt. Fortfahren?",
      noDays:"Für diese Person gibt es noch keinen bewerteten Tag (z. B. nur Absenzen). Bitte den Text prüfen, bevor du ihn sendest.",
      pasted:"Der Text ist lang und wurde kopiert. In der Mail mit Strg+V (Mac: Cmd+V) einfügen.", pasteHere:"(Feedback-Text hier einfügen: Strg+V)"},
  en:{fb:"Feedback", fbTitle:"Feedback e-mail", fbHint:"At the end of your assignment: one feedback e-mail per student. The text is a suggestion; you can change it.",
      withGrades:"Include practice grade (no exam)", open:"Open in Mail", copy:"Copy", close:"Close", noMail:"No e-mail address on file. Copy the text and send it yourself.",
      sent:"sent", copied:"Copied", lang:"Language", replace:"You have changed the text. It will be replaced by the new suggestion. Continue?",
      noDays:"There is no graded day for this student yet (e.g. only absences). Please check the text before sending it.",
      pasted:"The text is long and has been copied. Paste it into the e-mail with Ctrl+V (Mac: Cmd+V).", pasteHere:"(Paste the feedback text here: Ctrl+V)"},
  th:{fb:"ข้อเสนอแนะ", fbTitle:"อีเมลข้อเสนอแนะ", fbHint:"เมื่อจบการฝึก: ส่งอีเมลข้อเสนอแนะให้นักศึกษาแต่ละคน ข้อความเป็นเพียงข้อเสนอ แก้ไขได้",
      withGrades:"ส่งคะแนนภาคปฏิบัติด้วย (ไม่รวมสอบ)", open:"เปิดในแอปเมล", copy:"คัดลอก", close:"ปิด", noMail:"ไม่มีที่อยู่อีเมล ให้คัดลอกข้อความแล้วส่งเอง",
      sent:"ส่งแล้ว", copied:"คัดลอกแล้ว", lang:"ภาษา", replace:"คุณแก้ไขข้อความแล้ว ข้อความจะถูกแทนที่ด้วยข้อเสนอใหม่ ดำเนินการต่อหรือไม่",
      noDays:"นักศึกษาคนนี้ยังไม่มีวันที่ได้รับการประเมิน (เช่น มีแต่การขาด) กรุณาตรวจข้อความก่อนส่ง",
      pasted:"ข้อความยาวและถูกคัดลอกแล้ว วางในอีเมลด้วย Ctrl+V (Mac: Cmd+V)", pasteHere:"(วางข้อความข้อเสนอแนะที่นี่: Ctrl+V)"}
};
const n2u = k => (N2FBUI[L] && N2FBUI[L][k]) || N2FBUI.de[k];
function n2FbLang(s){
  if(s && (s.lang === "de" || s.lang === "en")) return s.lang;
  const k = String((s && s.klasse) || "").toUpperCase();
  if(k === "HFD") return "de";
  if(/^HFE/.test(k)) return "en";
  return (S.settings.outLang === "en") ? "en" : "de";
}
/* Unterschrift der Feedback-Mail. Geteiltes Gerät (z. B. Umami und Da Fortunat): beide unterschreiben
   gemeinsam, «Anna Muster und Berta Beispiel» (Entscheid 08.10.2026), nicht nur die Person des Tages. */
function n2Teacher(lg){
  const p = S.settings.teacherPlan;
  let names = [];
  if(p && typeof p === "object") names = Object.values(p).map(x => String(x || "").trim()).filter(Boolean);
  if(!names.length) names = String(S.settings.teacher || "").split(/\s*(?:\/|,|&|\bund\b|\band\b)\s*/).map(x => x.trim()).filter(Boolean);
  names = Array.from(new Set(names)).sort((a, b) => a.localeCompare(b, "de"));
  if(names.length < 2) return names[0] || S.settings.teacher || "";
  const und = (lg || (typeof L !== "undefined" ? L : "de")) === "en" ? " and " : " und ";
  return names.slice(0, -1).join(", ") + und + names[names.length - 1];
}
/* Auswertung pro Person über alle Tage dieses Pakets */
function n2FbData(sid){
  const tally = {}; let late = 0, unex = 0, days = 0;
  slots().filter(x => !x.exam).forEach(sl => {                    // Exam Day bleibt aus der Mail (noch nicht kommunizierbar)
    const r = (S.days[sl.id] || {})[sid]; if(!r) return;
    const att = ["present","late","excused","unexcused","tm","tml"].indexOf(r.att) >= 0 ? r.att : "present";
    const obs = n2Obs(r);
    if(att === "unexcused") unex++;
    if(att === "excused" || att === "unexcused") return;
    /* Alter Baustein «Verspätet» (Küche tea-n1, Service tea-lt) zählt als Verspätung, nicht als Verbesserungspunkt */
    if(att === "late" || att === "tml" || obs.indexOf(N2_LATE) >= 0) late++;
    if(att !== "present" && att !== "late") return;               // Beobachtungen nur aus Tagen «anwesend» oder «verspätet»
    days++;
    obs.forEach(i => { tally[i] = (tally[i] || 0) + 1; });
  });
  const per = {}; CRITS.forEach(c => per[c.k] = []);
  slots().filter(x => !x.exam).forEach(sl => { const g = n2Crit(sl.id, sid); if(g) CRITS.forEach(c => per[c.k].push(g[c.k])); });
  const crit = {}; CRITS.forEach(c => { const v = per[c.k]; crit[c.k] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; });
  const list = Object.keys(tally).map(i => ({c: CHIP[i], n: tally[i]})).filter(x => x.c);
  const pos = list.filter(x => x.c.d > 0).sort((a, b) => (b.n * (b.c.w || 1)) - (a.n * (a.c.w || 1)));
  const neg = list.filter(x => x.c.d < 0 && x.c.i !== N2_LATE).sort((a, b) => ((b.c.ko ? 9 : 0) + b.n * (b.c.w || 1)) - ((a.c.ko ? 9 : 0) + a.n * (a.c.w || 1)));
  return {pos, neg, late, unex, days, crit};
}
function n2FbText(s, lg, withGrades){
  const X = N2FB[lg] || N2FB.de, D = n2FbData(s.id);
  const sl = slots().filter(x => x.date && !x.exam), a = sl.length ? dmy(sl[0].date) : "", b = sl.length ? dmy(sl[sl.length - 1].date) : "";
  const outlet = [S.settings.outlet, S.settings.outlet2].filter(Boolean).join(" / ");
  /* Anrede mit dem Vornamen («Guten Tag Vorname»), nie mit dem Nickname; Service-Personen kennen nur «vorname» */
  const first = String(s.first || s.vorname || String(s.name || "").split(/\s+/).slice(1).join(" ") || s.name || "").trim();
  const cn = k => { const c = CRITS.find(x => x.k === k); return c ? (c[lg] || c.de) : k; };
  const ct = c => (c.t && (c.t[lg] || c.t.de)) || "";
  const ca = c => (c.a && (c.a[lg] || c.a.de)) || "";
  const o = [];
  o.push(X.hi + " " + first + ",", "");
  o.push(X.thanks + (outlet ? " (" + outlet + (a ? ", " + X.period.replace("{a}", a).replace("{b}", b) : "") + ")" : (a ? " " + X.period.replace("{a}", a).replace("{b}", b) : "")) + ". " + X.intro, "");
  if(D.pos.length){
    o.push(X.good);
    D.pos.slice(0, 3).forEach(x => o.push("– " + ct(x.c) + (x.n > 1 ? " (" + X.often + ")" : "")));
  } else {
    const best = CRITS.filter(c => D.crit[c.k] != null && D.crit[c.k] >= N2_BASE).sort((a, b) => D.crit[b.k] - D.crit[a.k]).map(c => cn(c.k)).slice(0, 3);
    if(best.length) o.push(X.goodNone.replace("{c}", best.join(", ")));
  }
  o.push("");
  if(D.neg.length){
    o.push(X.improve);
    D.neg.slice(0, 3).forEach(x => {
      o.push("– " + cn(x.c.c) + ": " + ct(x.c) + (x.n > 1 ? " (" + X.often + ")" : "") + ".");
      if(ca(x.c)) o.push("  " + X.tip + ": " + ca(x.c));
    });
  } else o.push(X.improveNone);
  o.push("");
  if(D.late) o.push(X.late.replace("{n}", D.late));
  if(D.unex) o.push(X.unex.replace("{n}", D.unex));
  if(D.late || D.unex) o.push("");
  /* Entscheid 06.10.2026: nur die Praxisnote (Einsatztage ohne Exam) darf mitgeteilt werden, auf 0.1 gerundet.
     Exam-Note und Schlussnote werden nie in die Mail geschrieben. */
  const p = n2Praxis(s.id).avg;
  if(withGrades && p != null){ o.push(X.grades.replace("{p}", n2Fmt1(p)) + ".", ""); }
  /* Schlusssatz nach der mitgeteilten, auf 0.1 gerundeten Praxisnote (Entscheid 31.10.2026) */
  const g = p == null ? N2_BASE : n2R1(p);
  o.push(g >= N2_BASE + 0.25 ? X.c1 : g >= N2_BASE - 0.25 ? X.c2 : g >= 4 ? X.c3 : X.c4);
  o.push(X.wish, "", X.bye, n2Teacher(lg));
  const subj = X.subj + (outlet ? " – " + outlet : "") + (a ? " " + a + "–" + b : "");
  return {subj, body: o.join("\n").replace(/\n{3,}/g, "\n\n")};
}
/* Mail-Link. Outlook unter Windows schneidet Links ab ca. 2000 Zeichen ab (Umlaute zählen dreifach).
   Am Laptop wird ein langer Text deshalb kopiert und die Mail nur mit Betreff geöffnet.
   Auf iPad/iPhone gibt es diese Grenze nicht: dort steht der ganze Text in der Mail. */
const N2_MAILTO_MAX = 1900;
function n2Touch(){ const u = navigator.userAgent || ""; return /iPad|iPhone|Android/.test(u) || (/Macintosh/.test(u) && (navigator.maxTouchPoints || 0) > 1); }
function n2FbMailto(s, subj, body, touch){
  const base = "mailto:" + encodeURIComponent((s && s.mail) || "") + "?subject=" + encodeURIComponent(subj);
  const full = base + "&body=" + encodeURIComponent(body);
  if(touch || full.length <= N2_MAILTO_MAX) return {href: full, copy: false};
  return {href: base + "&body=" + encodeURIComponent(n2u("pasteHere")), copy: true};
}
function n2FbSent(sid){ return (S.settings.fbSent && S.settings.fbSent[sid]) || ""; }
function n2OpenFb(s){
  const host = document.getElementById("sheetHost");
  let lg = n2FbLang(s), withGrades = false, edited = false;
  const close = () => { host.innerHTML = ""; document.body.style.overflow = ""; render(); };
  document.body.style.overflow = "hidden";
  const sh = el("div",{class:"sheet"});
  const hd = el("div",{class:"sheet-h"});
  { const av = (typeof avatar === "function") ? avatar(s, 44) : null; if(av) hd.appendChild(av); }
  hd.appendChild(el("div",{style:"min-width:0;flex:1"},[el("div",{class:"nm",text:n2u("fbTitle")}), el("div",{class:"sb",text:(s.name || "") + (s.mail ? " · " + s.mail : "")})]));
  hd.appendChild(el("button",{class:"hbtn",text:"✕","aria-label":n2u("close"),onclick:close}));
  sh.appendChild(hd);
  const body = el("div",{class:"sheet-b"});
  const ta = el("textarea",{class:"fbtext",id:"n2fbtext",oninput:()=>{ edited = true; }});
  const fill = () => { ta.value = n2FbText(s, lg, withGrades).body; edited = false; };
  const row = el("div",{class:"fbopts"});
  /* Eigene Änderungen am Text nicht still überschreiben (Audit 10.11.2026): vor dem neuen Vorschlag fragen */
  const darfErsetzen = () => { if(!edited) return true; try{ return !!window.confirm(n2u("replace")); }catch(e){ return false; } };
  const ls = el("select",{"aria-label":n2u("lang"),onchange:e=>{ if(!darfErsetzen()){ e.target.value = lg; return; } lg = e.target.value; fill(); }});
  [["de","Deutsch"],["en","English"]].forEach(([v, n]) => ls.appendChild(el("option",{value:v,text:n,selected:v === lg})));
  row.appendChild(el("label",{},[document.createTextNode(n2u("lang") + " "), ls]));
  const cb = el("input",{type:"checkbox",onchange:e=>{ if(!darfErsetzen()){ e.target.checked = withGrades; return; } withGrades = e.target.checked; fill(); }});
  row.appendChild(el("label",{},[cb, document.createTextNode(" " + n2u("withGrades"))]));
  body.appendChild(row);
  if(!s.mail) body.appendChild(el("div",{class:"banner",text:n2u("noMail")}));
  if(!n2FbData(s.id).days) body.appendChild(el("div",{class:"banner bad",text:n2u("noDays")}));
  body.appendChild(ta);
  sh.appendChild(body);
  const ft = el("div",{class:"sheet-f"});
  ft.appendChild(el("button",{class:"btn",text:n2u("copy"),onclick:()=>{
    try{ navigator.clipboard.writeText(ta.value).then(()=>toast(n2u("copied"))); }catch(e){ ta.select(); try{ document.execCommand("copy"); toast(n2u("copied")); }catch(_){} } }}));
  ft.appendChild(el("button",{class:"btn pri",text:"✉ " + n2u("open"),onclick:()=>{
    const subj = n2FbText(s, lg, withGrades).subj;
    S.settings.fbSent = S.settings.fbSent || {}; S.settings.fbSent[s.id] = (d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"))(new Date()); persist();
    const m = n2FbMailto(s, subj, ta.value, n2Touch());
    if(m.copy){                                                      // zu lang für Outlook unter Windows: Text in die Zwischenablage
      try{ navigator.clipboard.writeText(ta.value); }catch(e){ try{ ta.select(); document.execCommand("copy"); }catch(_){} }
      toast(n2u("pasted"));
    }
    location.href = m.href;
  }}));
  sh.appendChild(ft);
  host.innerHTML = ""; host.appendChild(sh);
  fill();
}

/* ====================================================================================
   Daily Grades · Rückmeldungen aus dem Pilot (08.10.2026)
   - Schicht-Kürzel aus dem Duty Plan neben dem Namen (CS1, SW2, OC, Sc …)
   - Nickname direkt im Erfassungsblatt eintragen
   - Zusammenfassung an die Kursleitung nach dem Exam (Ø 9 Tage + Exam, Ø 5 Tage, Ø 4 Tage + Exam)
   - Knopf zurück zur persönlichen Startseite (mein.html)
   ==================================================================================== */
const N2X = {
  de:{home:"Meine Startseite", nick:"Nickname", nickPh:"z. B. Lulu", nickSave:"Übernehmen", nickDel:"Löschen",
      nickHint:"Gilt sofort auf diesem Gerät. Mit «Tag senden» geht er an die Kursleitung und kommt mit dem nächsten Paket zu allen.",
      saved:"✓ gespeichert", lateDay:"Verspätet: Der Tag startet eine Note tiefer (3.50 statt 4.50).", tmLateDay:"Team Market, verspätet: dieser Tag zählt mit 4.00 (eine Note tiefer).",
      sum:"Zusammenfassung an die Kursleitung", sumHint:"Nach dem Exam: die Durchschnitte aller Personen per Mail an Michael Pilman.",
      sumHint5:"Nach dem letzten Tag: der Durchschnitt aller Personen per Mail an Michael Pilman.", sumSent:"gesendet am",
      sumOpen:"Der Exam Day ist noch nicht erfasst. Trotzdem senden?", sumCopy:"Text kopiert. Bitte in die Mail einfügen.",
      sumNow:"Heute ist der letzte Tag. Danach: Zusammenfassung an die Kursleitung senden.", shift:"Schicht", ocDay:"OC (Office und Daily MeP): zählt wie Team Market mit 5.00, verspätet 4.00.",
      gone:"Diese Personen fehlen in der neuen Liste, haben aber schon erfasste Tage:\n{n}\n\nWenn du übernimmst, werden ihre Einträge gelöscht. Trotzdem übernehmen?",
      attach:"Anhang: {f}\nBitte hänge die eben heruntergeladene Datei (Ordner «Downloads») an diese Mail an.",
      noteLaptop:"Am Laptop zugeordnet: {c} {v}. Bleibt erhalten, auch wenn du den Text änderst.", noteIntern:"🔒 Interne Notiz: erscheint nicht in der Beurteilung."},
  en:{home:"My start page", nick:"Nickname", nickPh:"e.g. Lulu", nickSave:"Apply", nickDel:"Delete",
      nickHint:"Applies on this device at once. «Send the day» passes it to the course lead; everyone gets it with the next package.",
      saved:"✓ saved", lateDay:"Late: the day starts one grade lower (3.50 instead of 4.50).", tmLateDay:"Team Market, late: this day counts as 4.00 (one grade lower).",
      sum:"Summary to the course lead", sumHint:"After the exam: e-mail the averages of all students to Michael Pilman.",
      sumHint5:"After the last day: e-mail the average of all students to Michael Pilman.", sumSent:"sent on",
      sumOpen:"The Exam Day has not been recorded yet. Send anyway?", sumCopy:"Text copied. Please paste it into the e-mail.",
      sumNow:"Today is the last day. Afterwards: send the summary to the course lead.", shift:"Shift", ocDay:"OC (office and daily MeP): counts like Team Market with 5.00, late 4.00.",
      gone:"These students are missing from the new list but already have recorded days:\n{n}\n\nIf you apply, their entries will be deleted. Apply anyway?",
      attach:"Attachment: {f}\nPlease attach the file you just downloaded (Downloads folder) to this e-mail.",
      noteLaptop:"Assigned on the laptop: {c} {v}. Kept when you edit the text.", noteIntern:"🔒 Internal note: not shown in the feedback."},
  th:{home:"หน้าเริ่มต้นของฉัน", nick:"ชื่อเล่น", nickPh:"เช่น Lulu", nickSave:"ใช้", nickDel:"ลบ",
      nickHint:"ใช้ได้ทันทีบนอุปกรณ์นี้ เมื่อกด «ส่งข้อมูลของวันนี้» ชื่อเล่นจะถูกส่งให้ผู้ประสานงาน และทุกคนจะได้รับในชุดข้อมูลถัดไป",
      saved:"✓ บันทึกแล้ว", lateDay:"มาสาย: วันนี้เริ่มต่ำลงหนึ่งคะแนน (3.50 แทน 4.50)", tmLateDay:"Team Market มาสาย: วันนี้นับเป็น 4.00 (ต่ำลงหนึ่งคะแนน)",
      sum:"สรุปส่งผู้ประสานงาน", sumHint:"หลังวันสอบ: ส่งคะแนนเฉลี่ยของทุกคนทางอีเมลถึง Michael Pilman",
      sumHint5:"หลังวันสุดท้าย: ส่งคะแนนเฉลี่ยของทุกคนทางอีเมลถึง Michael Pilman", sumSent:"ส่งแล้วเมื่อ",
      sumOpen:"ยังไม่ได้บันทึกวันสอบ ต้องการส่งหรือไม่", sumCopy:"คัดลอกข้อความแล้ว กรุณาวางในอีเมล",
      sumNow:"วันนี้เป็นวันสุดท้าย หลังจากนั้น: ส่งสรุปให้ผู้ประสานงาน", shift:"กะ", ocDay:"OC (งานสำนักงานและเตรียมงาน): นับเหมือน Team Market ที่ 5.00",
      gone:"นักศึกษาต่อไปนี้ไม่อยู่ในรายชื่อใหม่ แต่มีวันที่บันทึกไว้แล้ว:\n{n}\n\nหากยืนยัน ข้อมูลของพวกเขาจะถูกลบ ต้องการยืนยันหรือไม่",
      attach:"ไฟล์แนบ: {f}\nกรุณาแนบไฟล์ที่เพิ่งดาวน์โหลด (โฟลเดอร์ Downloads) กับอีเมลนี้",
      noteLaptop:"กำหนดไว้บนแล็ปท็อป: {c} {v} จะคงไว้แม้แก้ไขข้อความ", noteIntern:"🔒 บันทึกภายใน: ไม่แสดงในผลประเมิน"}
};
const n2x = k => (N2X[L] && N2X[L][k]) || N2X.de[k] || k;

/* Nickname im Erfassungsblatt */
function n2NickBox(student, onDone){
  const box = el("div",{class:"nickbox"});
  const inp = el("input",{type:"text",value:student.nick || "",placeholder:n2x("nickPh"),autocapitalize:"words","aria-label":n2x("nick"),maxlength:"30"});
  const save = v => { student.nick = String(v || "").trim(); student.nickNeu = (d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"))(new Date()); persist(); onDone(); };
  inp.addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); save(inp.value); } });
  box.appendChild(el("label",{class:"eyebrow",text:n2x("nick")}));
  box.appendChild(el("div",{class:"row",style:"gap:8px;flex-wrap:nowrap"},[inp,
    el("button",{class:"btn pri",text:n2x("nickSave"),onclick:()=>save(inp.value)})]));
  if(student.nick) box.appendChild(el("button",{class:"morebtn",style:"margin-top:6px",text:n2x("nickDel"),onclick:()=>save("")}));
  box.appendChild(el("p",{class:"muted",style:"margin:6px 0 0;font-size:13px",text:n2x("nickHint")}));
  setTimeout(() => { try{ inp.focus(); }catch(e){} }, 30);
  return box;
}

/* Zusammenfassung an die Kursleitung (nach dem Exam bzw. nach dem letzten Tag) */
const N2_VAR_LABEL = {"10T":"9 Tage + Exam", "4T":"4 Tage + Exam", "5T":"5 Tage"};
function n2SumName(s){
  const n = [s.nachname || s.last || "", s.vorname || s.first || ""].filter(Boolean).join(", ") || s.name || "";
  return n + (s.nick ? " «" + s.nick + "»" : "");
}
function n2SummaryText(){
  const V = MVARIANT, pr = slots().filter(x => !x.exam), hasEx = slots().some(x => x.exam);
  const avgLbl = "Ø " + pr.length + " Tage";
  const st = S.settings || {};
  const dts = slots().map(x => x.date).filter(Boolean);
  const fd = d => d ? String(d).slice(8,10) + "." + String(d).slice(5,7) + "." + String(d).slice(0,4) : "";
  const area = (typeof APP_AREA !== "undefined") ? APP_AREA : "";
  const head = ["Daily Grades · Zusammenfassung " + area,
    [st.outlet, N2_VAR_LABEL[V] || V].filter(Boolean).join(" · ") + (dts.length ? " · " + fd(dts[0]) + " bis " + fd(dts[dts.length - 1]) : ""),
    "Dozent/in: " + (st.teacher || "–"),
    [st.group ? "Klasse " + st.group : "", st.team || ""].filter(Boolean).join(" · "), ""];
  const lines = S.students.map(s => {
    const p = n2Praxis(s.id), e = hasEx ? n2Exam(s.id) : null;
    const cnt = {excused:0, unexcused:0, late:0, tm:0};
    /* Team Market verspätet (tml) zählt als Verspätung und als TM/OC, wie am Laptop (Entscheid 11.10.2026) */
    slots().forEach(x => { const r = (S.days[x.id] || {})[s.id]; if(!r) return;
      if(r.att === "tml"){ cnt.late++; cnt.tm++; } else if(cnt[r.att] != null) cnt[r.att]++; });
    const ab = [cnt.excused ? "entsch. " + cnt.excused : "", cnt.unexcused ? "unentsch. " + cnt.unexcused : "",
                cnt.late ? "verspätet " + cnt.late : "", cnt.tm ? "TM/OC " + cnt.tm : ""].filter(Boolean).join(", ");
    const kl = [s.klasse || st.group || "", s.gruppe || st.team || ""].filter(Boolean).join(" · ");
    return n2SumName(s) + (kl ? " · " + kl : "") + "\n   " + avgLbl + ": " + n2Fmt(p.avg) + " (" + p.n + " gewertet)"
      + (hasEx ? " · Exam: " + n2Fmt(e) : "") + (ab ? " · " + ab : "");
  });
  const subj = "Daily Grades · Zusammenfassung · " + [area, st.outlet, V, dts.length ? fd(dts[0]) : ""].filter(Boolean).join(" · ");
  return {subj, body: head.concat(lines).join("\n") + "\n\n" + (hasEx ? avgLbl + " ohne Exam Day. Exam separat. " : "") + "Durchschnitte auf 0.01, ungerundet."};
}
function n2SendSummary(){
  const ex = slots().find(x => x.exam);
  const filled = id => !!(S.days[id] && Object.keys(S.days[id]).length);
  const last = ex || slots()[slots().length - 1];
  if(last && !filled(last.id)){ try{ if(!window.confirm(n2x("sumOpen"))) return; }catch(e){ return; } }
  const T = n2SummaryText();
  const base = "mailto:" + ABS_MAIL + "?subject=" + encodeURIComponent(T.subj);
  let href = base + "&body=" + encodeURIComponent(T.body);
  if(!n2Touch() && href.length > N2_MAILTO_MAX){
    try{ navigator.clipboard.writeText(T.body); }catch(e){}
    href = base + "&body=" + encodeURIComponent(n2x("sumCopy")); toast(n2x("sumCopy"));
  }
  S.settings.sumSent = (d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"))(new Date()); persist();
  location.href = href;
}
function n2SummaryCard(){
  const c = el("div",{class:"card pad sumcard"});
  const V = MVARIANT;
  c.appendChild(el("span",{class:"eyebrow",style:"display:block;margin-bottom:6px",text:n2x("sum")}));
  c.appendChild(el("p",{class:"muted",style:"margin:0 0 10px",text: V === "5T" ? n2x("sumHint5") : n2x("sumHint")}));
  c.appendChild(el("button",{class:"btn pri wide",text:"✉ " + n2x("sum") + (S.settings.sumSent ? " ✓" : ""),onclick:n2SendSummary}));
  if(S.settings.sumSent) c.appendChild(el("p",{class:"muted",style:"margin:8px 0 0;font-size:13px",text:n2x("sumSent") + " " + S.settings.sumSent.split("-").reverse().join(".")}));
  return c;
}

/* ---- Noten 2.0: Übergabe von der persönlichen Startseite (mein.html) ----
   Die Startseite legt das passende Paket für genau diese Datei in den Browserspeicher
   (gleiche Adresse, die Daten verlassen das Gerät nie) und öffnet dann diese Datei.
   Hier wird es geladen. Bereits erfasste Tage eines anderen Pakets werden nur nach
   Rückfrage ersetzt. */
/* Daily Grades (08.10.2026): Schicht-Kürzel und Weg zurück zur Startseite, gemeinsam für alle Fassungen */
/* Schicht-Kürzel aus dem Duty Plan (Legende der Einsatzpläne HS26) */
const SCHICHT_INFO = {
  S:"Service", SA:"Service Asia (Umami)", SM:"Service «The Market», MeP & Lunch", ST:"Service Tournant", Sv:"Supervisor (Host)",
  BS:"Bar & Service", CS1:"Chef de Service", CS2:"Assistant Chef de Service", CS2W:"Assistant Chef de Service, Wein",
  SW1:"Sommelier", SW2:"Wine Waiter / Assistent", OC:"Office & Daily MeP, Stewarding (zählt wie Team Market)",
  OST:"Office & Daily MeP in Service-Uniform", OTB:"Office, Daily MeP & Buffet Market", OS:"Office & Daily MeP in Service-Uniform",
  KC:"Chef de Cuisine", KS:"Sous-Chef", Sc:"Saucier", E:"Entremetier", G:"Garde-manger", T:"Tournant", TM:"Tournant «The Market»",
  K:"Casserolier", TK:"Tournant / Casserolier", K1:"Entremetier", K2:"Saucier", K3:"Garde-manger",
  A1:"Entremetier Asia", A2:"Saucier Asia", A3:"Garde-manger Asia", TA:"Tournant Asia", P:"Pâtisserie", C:"Küche Campigiana"
};
function planSchicht(s, slotId){
  const sl = slots().find(x => x.id === slotId);
  if(!s || !sl || !Array.isArray(s.schichtPlan)) return "";
  return String(s.schichtPlan[sl.idx - 1] || "").trim();
}
function schichtPill(s, slotId){
  const c = planSchicht(s, slotId); if(!c) return null;
  const info = SCHICHT_INFO[c] || SCHICHT_INFO[c.toUpperCase()] || "";
  return el("span",{class:"spill" + (c.toUpperCase() === "OC" ? " oc" : ""), title: "Schicht · Shift " + c + (info ? ": " + info : ""), text:c});
}

/* Zurück zur persönlichen Startseite: liegt eine Ebene höher (…/mein.html) */
function n2HomeHref(){
  return /^https?:/.test(location.protocol) ? "../mein.html" : "https://pilman1982.github.io/praxisrapport/mein.html";
}
{ const h = document.getElementById("btnHome"); if(h){ h.setAttribute("href", n2HomeHref());  } }
/* Kopfzeile in der Sprache der Oberfläche (Audit 10.11.2026): Bereich und Knopf «Startseite» standen fest auf Deutsch,
   auch in der englischen und thailändischen Oberfläche. Wird von render() jeder Fassung aufgerufen. */
const N2_HEAD = {
  de:{kueche:"Küche", service:"Service", home:"Startseite", myHome:"Meine Startseite"},
  en:{kueche:"Kitchen", service:"Service", home:"Start page", myHome:"My start page"},
  th:{kueche:"ครัว", service:"บริการ", home:"หน้าเริ่มต้น", myHome:"หน้าเริ่มต้นของฉัน"}
};
function n2HeadLang(){
  const X = N2_HEAD[S.settings.uiLang] || N2_HEAD.de;
  const area = /service/i.test(String(location.pathname || "").split("/").pop() || "") ? X.service : X.kueche;
  const lap = document.querySelector("header.top .brand .txt b"); if(lap) lap.textContent = "Daily Grades · " + area;
  const mob = document.querySelector("#brandApp .happ2"); if(mob) mob.textContent = " · " + area;
  const h = document.getElementById("btnHome"); if(!h) return;
  h.setAttribute("title", X.myHome); h.setAttribute("aria-label", X.myHome);
  if(lap) h.textContent = "⌂ " + X.home;
}

function n2Handoff(load){
  /* Gemeinsamer Stand pro Paket (20.11.2026): zuerst den eigenen Stand sichern bzw. den neusten holen */
  try{ if(dgsInit()) render(); }catch(e){}
  let h = null;
  try{ h = JSON.parse(localStorage.getItem("praxisrapport.handoff") || "null"); }catch(e){ h = null; }
  if(!h || !h.target || !h.paket || !h.paket.settings) return;
  let me = ""; try{ me = decodeURIComponent((location.pathname || "").split("/").pop() || ""); }catch(e){}
  if(String(h.target).split("/").pop() !== me) return;
  try{ localStorage.removeItem("praxisrapport.handoff"); }catch(e){}
  if(Date.now() - (h.at || 0) > 10 * 60 * 1000) return;          // nur frische Übergaben
  const id = String(h.id || "");
  const lg = (S.settings.uiLang || "de");
  /* Laden ohne Zwischenstände im gemeinsamen Stand; erst nach dem Laden abgleichen */
  const lade = p => { DGS.hold = true;
    return Promise.resolve().then(() => load(p)).then(ok => { DGS.hold = false; if(ok !== false){ try{ dgsInit(); }catch(e){} } return ok; },
                                                     err => { DGS.hold = false; throw err; }); };
  if(h.mode === "switch"){                                          // Wechsel Tablet <-> Laptop
    /* 20.11.2026: Die andere Ansicht hat alles in den gemeinsamen Stand geschrieben. Diesen übernehmen statt der
       einmaligen Kopie: nichts geht verloren, keine Rückfrage, auch wenn hier noch ein anderer Zyklus offen war. */
    let ueber = false;
    if(h.sync && dgsHas(h.sync)){ try{ ueber = dgsAdopt(h.sync, h.paket && h.paket.students); }catch(e){ ueber = false; } }
    if(ueber){
      if(h.slot && slots().some(x => x.id === h.slot)) curSlot = h.slot; else n2GoToday();
      view = "day"; render(); toast(h.titel || "✓");
      return;
    }
    const p = JSON.parse(JSON.stringify(h.paket));
    /* Ohne gemeinsamen Stand (Speicher voll, Datei ohne Paket) wie bisher (Entscheid 31.10.2026):
       Hat diese Fassung erfasste Tage, die im mitgebrachten Stand fehlen, zuerst fragen. */
    const fehlt = (S.settings.paketId && p.settings && S.settings.paketId !== p.settings.paketId && dgsSafe()) ? [] : n2SwitchLoss(p);
    if(fehlt.length){
      const liste = fehlt.slice(0, 6).join(", ") + (fehlt.length > 6 ? " …" : "");
      const msg = {
        de: "Ansicht wechseln: Diese Fassung enthält erfasste Tage, die im übernommenen Stand fehlen (" + liste + ").\n\nTrotzdem ersetzen? Diese Einträge gehen dabei verloren. Wenn du sie noch brauchst: Abbrechen und zuerst «Sichern».",
        en: "Switch view: this version holds recorded days that are missing from the incoming state (" + liste + ").\n\nReplace anyway? These entries will be lost. If you still need them: cancel and use «Back up» first.",
        th: "สลับมุมมอง: ไฟล์นี้มีวันที่บันทึกไว้ซึ่งไม่มีในข้อมูลที่นำเข้ามา (" + liste + ")\n\nต้องการแทนที่หรือไม่ ข้อมูลเหล่านี้จะหายไป หากยังต้องใช้ ให้ยกเลิกและกด «สำรองข้อมูล» ก่อน"
      };
      try{ if(!window.confirm(msg[lg] || msg.de)) return; }catch(e){ return; }
    }
    lade(p).then(ok => {
      if(ok === false) return;                                      // nicht geladen: die Ladefunktion meldet den Grund
      /* den Tag weiter zeigen, an dem gerade gearbeitet wurde (Abnahme 31.10.2026); ohne Angabe den heutigen */
      if(h.slot && slots().some(x => x.id === h.slot)) curSlot = h.slot; else n2GoToday();
      view = "day"; render();
      if(ok === true) toast(h.titel || "✓");
    });
    return;
  }
  if(id && S.settings.paketId === id && S.students.length){        // dieses Paket ist schon da:
    const neuP = n2Refresh(h.paket.students);                        // Fotos, Nicknames usw. nachführen
    const neuE = n2RefreshSettings(h.paket.settings);                // neu ausgestelltes Paket: Daten, Plan, Zyklus übernehmen
    if(neuP || neuE) persist();
    n2GoToday(); view = "day"; render();                              // und den heutigen Einsatztag zeigen
    return;
  }
  const hatDaten = !S.settings.isSample && Object.keys(S.days || {}).some(k => S.days[k] && Object.keys(S.days[k]).length);
  /* 20.11.2026: Liegt das bisherige Paket sicher in seinem Stand, geht beim Wechsel nichts verloren: keine Rückfrage */
  if(hatDaten && S.settings.paketId !== id && !dgsSafe()){
    const msg = {
      de: "Neues Paket laden: " + (h.titel || id) + "?\n\nDie bisher in dieser Datei erfassten Tage werden ersetzt. Bitte vorher «Tag senden» oder «Sichern», falls noch nicht geschehen.",
      en: "Load new package: " + (h.titel || id) + "?\n\nThe days recorded so far in this file will be replaced. Please use «Send the day» or «Back up» first if you have not done so.",
      th: "โหลดชุดข้อมูลใหม่: " + (h.titel || id) + "?\n\nวันที่บันทึกไว้ในไฟล์นี้จะถูกแทนที่ กรุณากด «ส่งข้อมูลของวันนี้» ก่อน หากยังไม่ได้ทำ"
    }[lg] || "";
    try{ if(!window.confirm(msg)) return; }catch(e){ return; }
  }
  const p = JSON.parse(JSON.stringify(h.paket));
  p.settings.paketId = id;
  lade(p).then(ok => {
    if(ok === false) return;                                        // abgelehnt: keine Erfolgsmeldung
    /* Gab es den Stand schon (z. B. in der anderen Ansicht erfasst), kam er beim Abgleich dazu.
       Fotos, Nicknames, Einsatzdaten usw. aus dem Paket trotzdem nachführen. */
    const neuP = n2Refresh(h.paket.students), neuE = n2RefreshSettings(h.paket.settings);
    if(neuP || neuE) persist();
    n2GoToday(); view = "day"; render();
    if(ok === true && h.titel) toast("✓ " + h.titel);
  });
}
/* Ein Tagesdatensatz mit Inhalt: Anwesenheit nicht «anwesend», Beobachtungen oder Freitext. */
function n2RecHasData(r){
  return !!(r && typeof r === "object" && ((r.att && r.att !== "present") || (Array.isArray(r.obs) && r.obs.length)
    || (r.note && typeof r.note === "object" && String(r.note.txt || "").trim())));
}
/* Wechsel Tablet <-> Laptop: Tage dieser Fassung mit Inhalt, die im mitgebrachten Stand fehlen (Bezeichnung des Tages). */
function n2SwitchLoss(p){
  if(S.settings.isSample) return [];
  const inc = (p && p.days && typeof p.days === "object") ? p.days : {};
  const out = [];
  Object.keys(S.days || {}).sort().forEach(d => {
    const recs = S.days[d] || {};
    if(!Object.keys(recs).some(sid => n2RecHasData(recs[sid]) && !(inc[d] && inc[d][sid]))) return;
    const sl = slots().find(x => x.id === d);
    out.push(sl ? slotLabel(sl) : d);
  });
  return out;
}
/* Gleiches Paket, neu ausgestellt (Entscheid 31.10.2026): Einsatzdaten, Bewertende, zweites Restaurant, Wochentage,
   Starttag, Zyklus und Semester aus dem neuen Paket übernehmen. Die Slot-IDs bleiben gleich, erfasste Tage bleiben. */
function n2RefreshSettings(ps){
  if(!ps || typeof ps !== "object") return false;
  let ch = false;
  ["slotDates", "teacherPlan", "outlet2", "weekdays", "startIdx", "block", "semester"].forEach(k => {
    const v = ps[k];
    if(v === undefined){
      if(k === "weekdays" || k === "startIdx") return;              // ohne Angabe bleibt der Turnus, wie er ist
      if(S.settings[k] !== undefined){ delete S.settings[k]; ch = true; }
      return;
    }
    if(k === "weekdays" && !(Array.isArray(v) && v.length)) return;
    if(k === "startIdx" && !Number.isFinite(Number(v))) return;
    if(JSON.stringify(v) === JSON.stringify(S.settings[k])) return;
    S.settings[k] = JSON.parse(JSON.stringify(v)); ch = true;
  });
  return ch;
}
/* Heute ein Einsatztag des Pakets? Dann direkt diesen Tag zeigen. */
function n2GoToday(){
  const d = new Date(), td = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const s = slots().find(x => x.date === td); if(s) curSlot = s.id;
  return !!s;
}
/* Gleiches Paket, neuer Stand (z. B. Fotos nachgeliefert): Personendaten ergänzen, erfasste Tage bleiben. */
function n2Refresh(list){
  if(!Array.isArray(list)) return false;
  let ch = false;
  S.students.forEach(s => {
    const n = list.find(x => x && ((s.nr && x.nr && String(x.nr) === String(s.nr)) || (!s.nr && x.id === s.id)));
    if(!n) return;
    ["foto","nick","klasse","gruppe","mail","email","ortPlan","tmTage","schichtPlan"].forEach(k => {
      if(n[k] === undefined || JSON.stringify(n[k]) === JSON.stringify(s[k])) return;
      /* Nickname: ein leeres Feld im Paket löscht keinen Nickname, der auf dem Gerät eingetragen wurde */
      if(k === "nick" && !String(n[k] || "").trim()) return;
      s[k] = n[k]; ch = true;
    });
  });
  /* neu im Plan: Person ergänzen (niemand wird entfernt, damit keine Erfassung verloren geht) */
  list.forEach(n => {
    if(!n || typeof n.name !== "string") return;
    const da = S.students.some(s => (s.nr && n.nr && String(s.nr) === String(n.nr)) || (!n.nr && s.id === n.id));
    if(da) return;
    const x = JSON.parse(JSON.stringify(n));
    if(!x.id || S.students.some(s => s.id === x.id)){ let i = S.students.length + 1; while(S.students.some(s => s.id === "s" + i)) i++; x.id = "s" + i; }
    S.students.push(x); ch = true;
  });
  if(ch && typeof normalizeStudents === "function") normalizeStudents();
  else if(ch && typeof saubereStudierende === "function") S.students = saubereStudierende(S.students);
  return ch;
}
/* Ansicht wechseln: gleiche Variante als Tablet- bzw. Laptop-Fassung öffnen, mit dem aktuellen Stand */
function n2SwitchTarget(){
  let me = ""; try{ me = decodeURIComponent((location.pathname || "").split("/").pop() || ""); }catch(e){}
  if(/_Mobil/.test(me)) return me.replace("_Mobil", "");
  return me.replace(/^(Kuechenrapport|Servicerapport)/, "$1_Mobil");
}
function n2SwitchView(){
  const target = n2SwitchTarget(); if(!target) return;
  const toLaptop = !/_Mobil/.test(target);
  const lg = (S.settings.uiLang || "de");
  const msg = {de:toLaptop ? "Laptop-Ansicht" : "Tablet-Ansicht", en:toLaptop ? "Laptop view" : "Tablet view", th:toLaptop ? "มุมมองแล็ปท็อป" : "มุมมองแท็บเล็ต"}[lg] || "";
  try{
    /* sync: Schlüssel des gemeinsamen Stands, wenn er alles enthält (20.11.2026) */
    localStorage.setItem("praxisrapport.handoff", JSON.stringify({target, id:S.settings.paketId || "", titel:"✓ " + msg, at:Date.now(), mode:"switch", slot:(typeof curSlot === "string" ? curSlot : ""), sync:dgsFlush(), paket:snapshot()}));
  }catch(e){ try{ toast("Speicher voll"); }catch(_){} return; }
  location.href = target;
}
{ const sw = document.getElementById("btnSwitch"); if(sw) sw.addEventListener("click", n2SwitchView); }
/* ---- Daily Grades: gemeinsamer Stand pro Paket (Entscheid 20.11.2026) ----
   Vorher hatte jede Ansicht (Tablet und Laptop) ihren eigenen Speicher; der Knopf «Ansicht wechseln» kopierte
   den Stand nur einmal. Wer danach in der anderen Ansicht weiterarbeitete, über die Startseite einen neuen Zyklus
   öffnete oder dort «Laptop-Ansicht» wählte, sah alte oder leere Daten, oder die Rückfrage drohte mit Verlust.
   Neu führt jedes Gerät pro Paket EINEN gemeinsamen Stand im Browserspeicher (gleiche Adresse, verlässt das Gerät
   nie). Beide Ansichten schreiben jede Änderung sofort hinein und holen beim Öffnen, beim Zurückkehren in den Tab
   und nach «Zurück» den neusten Stand. Ein anderer Zyklus verdrängt nichts mehr: der bisherige bleibt in seinem
   Stand und erscheint wieder, sobald er erneut geöffnet wird.
   Einheiten (je mit Zeitstempel): Einstellungen «s», Reihenfolge «o», Person «p|id», Einsatztag «D|d01»,
   Tag und Person «d|d01|id», Tagesangaben «m|d01». Fotos stehen nicht im Stand; sie kommen mit dem Paket.
   Nur Dateien mit Paket (paketId) nehmen teil; Beispiel und Dateien ohne Paket bleiben wie bisher.
   Wichtig: hier nur var und function (kein const/let), weil persist() schon beim Start aufgerufen werden kann. */
var DGS = {ready:false, hold:false, applying:false, err:false, key:null, base:null};
var DGS_PFX = "dg.stand|", DGS_MAX = 60;
/* Gerätebezogene Einstellungen: bleiben in der jeweiligen Ansicht und gehören nicht in den Stand */
var DGS_LOCAL = ["variant", "isSample", "hideBanner", "customLangs"];

function dgsClone(v){ return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
/* JSON mit sortierten Schlüsseln: gleiche Daten ergeben immer denselben Text */
function dgsStable(v){
  if(v === null || typeof v !== "object") return JSON.stringify(v === undefined ? null : v);
  if(Array.isArray(v)) return "[" + v.map(dgsStable).join(",") + "]";
  return "{" + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ":" + dgsStable(v[k])).join(",") + "}";
}
function dgsApp(){ return /service/i.test(String(location.pathname || "").split("/").pop() || "") ? "Servicerapport" : "Kuechenrapport"; }
function dgsVariant(){ return typeof MVARIANT !== "undefined" ? MVARIANT : (typeof VARIANT !== "undefined" ? VARIANT : "10T"); }
function dgsKeyOf(){
  if(typeof S === "undefined" || !S || !S.settings || S.settings.isSample) return null;
  const id = String(S.settings.paketId || "").trim();
  return id ? DGS_PFX + dgsApp() + "|" + dgsVariant() + "|" + id : null;
}
function dgsHas(k){ return typeof k === "string" && k.indexOf(DGS_PFX) === 0 && !!dgsRead(k); }
/* Seitenzustand in Einheiten zerlegen (ohne Fotos und ohne gerätebezogene Einstellungen) */
function dgsCanon(){
  const sn = snapshot(), u = {};
  const st = dgsClone(sn.settings || {}) || {}; DGS_LOCAL.forEach(k => { delete st[k]; }); u.s = st;
  const studs = Array.isArray(sn.students) ? sn.students : [];
  u.o = studs.filter(x => x && x.id).map(x => String(x.id));
  studs.forEach(x => { if(!x || !x.id) return; const c = dgsClone(x); delete c.foto; u["p|" + x.id] = c; });
  const days = (sn.days && typeof sn.days === "object") ? sn.days : {};
  Object.keys(days).forEach(d => { u["D|" + d] = 1; const r = days[d] || {};
    Object.keys(r).forEach(sid => { if(r[sid]) u["d|" + d + "|" + sid] = dgsClone(r[sid]); }); });
  const dm = (sn.dayMeta && typeof sn.dayMeta === "object") ? sn.dayMeta : {};
  Object.keys(dm).forEach(d => { if(dm[d] != null) u["m|" + d] = dgsClone(dm[d]); });
  return u;
}
function dgsRead(k){
  try{ const o = JSON.parse(localStorage.getItem(k) || "null");
       return (o && o.v === 1 && o.u && typeof o.u === "object" && o.t && typeof o.t === "object") ? o : null; }catch(e){ return null; }
}
/* Alte Stände entfernen: nur solche, die lange nicht mehr benutzt wurden (zu viele: älter als 60 Tage;
   Speicher voll: älter als 30 Tage). Der aktuelle und frische Stände bleiben immer; reicht das nicht,
   schlägt das Schreiben fehl und es gilt die bisherige Rückfrage. */
function dgsGc(keep, force){
  try{
    const ks = [];
    for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if(k && k.indexOf(DGS_PFX) === 0 && k !== keep) ks.push(k); }
    if(!force && ks.length < DGS_MAX) return;
    const tag = 24 * 3600 * 1000, grenze = Date.now() - (force ? 30 : 60) * tag;
    const alt = ks.map(k => { const o = dgsRead(k); return {k, at:o ? (o.at || 0) : 0}; }).filter(x => x.at < grenze).sort((a, b) => a.at - b.at);
    const weg = force ? alt.length : Math.min(alt.length, ks.length - DGS_MAX + 1);
    alt.slice(0, weg).forEach(x => { try{ localStorage.removeItem(x.k); }catch(e){} });
  }catch(e){}
}
function dgsWrite(st){
  st.at = Date.now();
  const txt = JSON.stringify(st);
  try{ localStorage.setItem(st.k, txt); dgsGc(st.k, false); return true; }
  catch(e){ dgsGc(st.k, true); try{ localStorage.setItem(st.k, txt); return true; }catch(e2){ return false; } }
}
function dgsSeenKey(){ return "dg.seen|" + (typeof KEY === "string" ? KEY : String(location.pathname || "")); }
function dgsSeenGet(){ try{ const o = JSON.parse(localStorage.getItem(dgsSeenKey()) || "null"); return (o && o.k) ? o : null; }catch(e){ return null; } }
function dgsSeenSet(k, rev){ try{ if(k) localStorage.setItem(dgsSeenKey(), JSON.stringify({k, rev})); else localStorage.removeItem(dgsSeenKey()); }catch(e){} }
function dgsRev(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
/* Wie viel ist in einem Tagesdatensatz erfasst (nur für alte Daten ohne Zeitstempel) */
function dgsWeight(r){
  if(!r || typeof r !== "object") return 0;
  return (r.att && r.att !== "present" ? 1 : 0) + (Array.isArray(r.obs) ? r.obs.length : 0) + (r.note && r.note.txt ? 1 : 0);
}
/* Zwei Stände vereinigen: pro Einheit gewinnt die neuere Änderung; bei Gleichstand A, ausser A hat sie nicht.
   Alte Daten (Zeit 0) auf beiden Seiten: beim Tagesdatensatz gewinnt der mit mehr Erfasstem. */
function dgsMerge(A, B){
  const out = {v:1, k:A.k, rev:A.rev, u:{}, t:{}};
  const keys = new Set(Object.keys(A.u).concat(Object.keys(A.t), Object.keys(B.u), Object.keys(B.t)));
  keys.forEach(x => {
    const ta = A.t[x] || 0, tb = B.t[x] || 0, inA = x in A.u, inB = x in B.u;
    let useB = tb > ta;
    if(tb === ta && !inA && inB) useB = true;
    if(tb === ta && ta === 0 && inA && inB && x.indexOf("d|") === 0 && dgsWeight(B.u[x]) > dgsWeight(A.u[x])) useB = true;
    const W = useB ? B : A;
    if(x in W.u) out.u[x] = dgsClone(W.u[x]);
    if(W.t[x]) out.t[x] = W.t[x];
  });
  /* Reihenfolge: die gewählte, dazu Personen der anderen Seite, die dort fehlen */
  const o = Array.isArray(out.u.o) ? out.u.o.slice() : [];
  [A.u.o, B.u.o].forEach(l => (Array.isArray(l) ? l : []).forEach(id => { if(!o.includes(id)) o.push(id); }));
  out.u.o = o;
  return out;
}
function dgsSame(a, b){ return dgsStable(a.u) === dgsStable(b.u) && dgsStable(a.t) === dgsStable(b.t); }
/* Stand -> Sicherungsform der App; Fotos aus den mitgegebenen Personen (gleiche Nummer, sonst gleiche ID und gleicher Name) */
function dgsToSnap(st, fotoFrom){
  const u = st.u, studs = [], had = new Set();
  const add = id => { const p = u["p|" + id]; if(p && !had.has(id)){ studs.push(dgsClone(p)); had.add(id); } };
  (Array.isArray(u.o) ? u.o : []).forEach(add);
  Object.keys(u).forEach(x => { if(x.indexOf("p|") === 0) add(x.slice(2)); });
  const pool = (fotoFrom || []).filter(x => x && typeof x === "object" && x.foto);
  studs.forEach(s => {
    if(s.foto) return;
    const m = (s.nr && pool.find(x => x.nr && String(x.nr) === String(s.nr))) || pool.find(x => x.id === s.id && x.name === s.name);
    if(m) s.foto = m.foto;
  });
  const days = {}, dayMeta = {};
  Object.keys(u).forEach(x => {
    const p = x.split("|");
    if(p[0] === "D" && p.length === 2) days[p[1]] = days[p[1]] || {};
    else if(p[0] === "d" && p.length === 3){ (days[p[1]] = days[p[1]] || {})[p[2]] = dgsClone(u[x]); }
    else if(p[0] === "m" && p.length === 2) dayMeta[p[1]] = dgsClone(u[x]);
  });
  return {settings:dgsClone(u.s || {}) || {}, students:studs, days, dayMeta};
}
/* Stand in die Seite übernehmen: ohne Meldung, ohne Ansichtswechsel; gerätebezogene Einstellungen bleiben */
function dgsApply(st, fotoFrom){
  const pool = (Array.isArray(fotoFrom) ? fotoFrom : []).concat(Array.isArray(S.students) ? S.students : []);
  const o = dgsToSnap(st, pool);
  DGS_LOCAL.forEach(k => { if(k !== "isSample" && k !== "variant" && S.settings && S.settings[k] !== undefined) o.settings[k] = dgsClone(S.settings[k]); });
  DGS.applying = true;
  try{ dgLoadObj(o); } finally { DGS.applying = false; }
  try{ if(typeof curSlot === "string" && !slots().some(x => x.id === curSlot)) curSlot = slots()[0].id; }catch(e){}
}
/* Änderungen der Seite seit dem letzten Abgleich in den Stand schreiben. true: der Stand enthält alles aus der Seite. */
function dgsCommit(){
  if(!DGS.ready || DGS.hold || DGS.applying || !DGS.key || !DGS.base) return !DGS.key;
  if(dgsKeyOf() !== DGS.key) return false;
  const cur = dgsCanon(), base = DGS.base, now = Date.now();
  const ch = [];
  new Set(Object.keys(base).concat(Object.keys(cur))).forEach(x => { if(dgsStable(base[x]) !== dgsStable(cur[x])) ch.push(x); });
  if(!ch.length) return !DGS.err;
  let st = dgsRead(DGS.key);
  const seen = dgsSeenGet(), inSync = !!(st && seen && seen.k === DGS.key && seen.rev === st.rev);
  if(!st) st = {v:1, k:DGS.key, rev:"", u:dgsClone(base), t:{}};
  let neu = false;
  ch.forEach(x => {
    if(dgsStable(st.u[x]) === dgsStable(cur[x])) return;           // steht schon so im Stand (z. B. von der anderen Ansicht)
    if(x in cur) st.u[x] = dgsClone(cur[x]); else delete st.u[x];
    st.t[x] = now; neu = true;
  });
  DGS.base = cur;
  if(!neu) return !DGS.err;
  st.rev = dgsRev();
  if(!dgsWrite(st)){ DGS.err = true; dgsSeenSet(null); return false; }  // nicht gesichert: beim nächsten Öffnen vereinigen statt überschreiben
  DGS.err = false;
  if(inSync) dgsSeenSet(DGS.key, st.rev);                            // sonst hat die andere Ansicht Neues: kommt beim nächsten Abgleich
  return true;
}
/* Beim Start, nach dem Laden eines Pakets und beim Zurückkehren: Seite und Stand abgleichen. true: Seite wurde ersetzt. */
function dgsInit(){
  if(DGS.hold) return false;
  const k = dgsKeyOf();
  if(!k){ DGS.key = null; DGS.base = null; DGS.ready = true; dgsSeenSet(null); return false; }
  if(DGS.ready && DGS.key === k && DGS.base){                       // gleiches Paket: zuerst eigene Änderungen, dann Neues holen
    dgsCommit();
    const st = dgsRead(k), seen = dgsSeenGet();
    if(!st || (seen && seen.k === k && seen.rev === st.rev)) return false;
    dgsApply(st); DGS.base = dgsCanon(); dgsSeenSet(k, st.rev);
    return true;
  }
  const cur = dgsCanon(), seen = dgsSeenGet();
  let st = dgsRead(k), applied = false, ok = true;
  if(!st){ st = {v:1, k, rev:dgsRev(), u:cur, t:{}}; ok = dgsWrite(st); }
  else if(seen && seen.k === k && seen.rev === st.rev){ /* Seite und Stand sind gleich */ }
  else if(seen && seen.k === k){ dgsApply(st); applied = true; }    // die andere Ansicht hat weitergearbeitet
  else{
    /* Paket neu in dieser Ansicht (oder Daten von vor dem 20.11.2026): vereinigen, der Stand gewinnt bei Neuerem */
    const m = dgsMerge(st, {u:cur, t:{}});
    if(!dgsSame(m, st)){ m.rev = dgsRev(); ok = dgsWrite(m); st = m; }
    dgsApply(st); applied = true;
  }
  DGS.key = k; DGS.base = dgsCanon(); DGS.ready = true; DGS.err = !ok;
  dgsSeenSet(ok ? k : null, st.rev);
  return applied;
}
/* Vor dem Wechsel der Ansicht: alles in den Stand schreiben. Gibt den Schlüssel zurück, wenn der Stand vollständig ist. */
function dgsFlush(){
  try{ if(!DGS.ready) dgsInit(); return (dgsCommit() && DGS.key && dgsHas(DGS.key)) ? DGS.key : ""; }catch(e){ return ""; }
}
/* Liegt alles aus dieser Seite sicher in ihrem Stand? Dann verliert ein anderes Paket oder eine andere Ansicht nichts. */
function dgsSafe(){
  try{ if(!DGS.ready) dgsInit(); return !!(DGS.key && dgsCommit() && dgsHas(DGS.key) && !DGS.err); }catch(e){ return false; }
}
/* Wechsel der Ansicht mit vollständigem Stand: diesen übernehmen statt der einmaligen Kopie */
function dgsAdopt(k, fotoFrom){
  const st = dgsRead(k); if(!st) return false;
  dgsSafe();                                                         // eigenen Stand (anderes Paket) zuerst sichern
  dgsApply(st, fotoFrom);
  DGS.key = dgsKeyOf(); DGS.base = dgsCanon(); DGS.ready = true;
  dgsSeenSet(DGS.key === k ? k : null, st.rev);
  if(DGS.key !== k){ DGS.ready = false; dgsInit(); }
  return true;
}
/* Aufruf aus persist(): jede Änderung sofort in den Stand */
function dgsChanged(){
  if(!DGS || !DGS.ready || DGS.hold || DGS.applying) return;
  try{
    if(dgsKeyOf() !== DGS.key){ DGS.ready = false; dgsInit(); return; }  // z. B. Sicherung eines anderen Pakets eingelesen
    if(DGS.key) dgsCommit();
  }catch(e){}
}
/* Offenes Erfassungsblatt ordentlich schliessen (speichert den Freitext), bevor ein neuer Stand übernommen wird */
function dgsCloseSheet(){
  const host = document.getElementById("sheetHost"); if(!host || !host.children.length) return;
  const x = host.querySelector(".scrim") || host.querySelector(".sheet-h .hbtn") || host.querySelector(".sheet-f .btn.pri");
  try{ if(x){ x.click(); } }catch(e){}
  if(host.children.length){ try{ const a = document.activeElement; if(a && a.blur) a.blur(); }catch(e){}
    persist(); host.innerHTML = ""; document.body.style.overflow = ""; }
}
/* Zurück in diesen Tab, «Zurück» im Browser, anderer Tab hat geschrieben: neusten Stand holen */
function dgsResume(){
  if(document.visibilityState === "hidden" || !DGS.ready || DGS.hold || !DGS.key) return;
  try{
    const st = dgsRead(DGS.key), seen = dgsSeenGet();
    if(!st || (seen && seen.k === DGS.key && seen.rev === st.rev)){ dgsCommit(); return; }
    dgsCloseSheet();
    if(dgsInit()) render();
  }catch(e){}
}
document.addEventListener("visibilitychange", dgsResume);
window.addEventListener("pageshow", dgsResume);
window.addEventListener("focus", dgsResume);
window.addEventListener("storage", e => { if(e && e.key && DGS.key && e.key === DGS.key) dgsResume(); });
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
setTimeout(() => n2Handoff(o => onLoadBackup({target:{files:[new File([JSON.stringify(o)], "paket.json")], value:""}})), 30);

/* ====================================================================================
   Entscheide 31.10.2026 (Mobil): Namensliste, Mail ohne Teilen-Menü, neuer Kalendertag
   ==================================================================================== */
/* «Übernehmen» in der Namensliste: Zeilen den bestehenden Personen zuordnen.
   Reihenfolge: Nummer (#Nr.), E-Mail (ohne Gross/Klein), Nachname + Vorname (normalisiert).
   Gleicher Name mit anderer E-Mail oder Nummer bleibt eine eigene Person. Jede Person wird höchstens einmal zugeordnet. */
const n2Norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function n2MatchRows(rows, list, key){
  const K = list.map(key), used = new Set(), out = rows.map(() => null);
  const ml = x => String(x || "").trim().toLowerCase(), nr = x => String(x || "").trim();
  const pass = test => rows.forEach((r, i) => {
    if(out[i]) return;
    const j = K.findIndex((k, j2) => !used.has(j2) && test(r, k));
    if(j >= 0){ out[i] = list[j]; used.add(j); }
  });
  pass((r, k) => !!(nr(r.nr) && nr(k.nr)) && nr(r.nr) === nr(k.nr));
  pass((r, k) => !!(ml(r.mail) && ml(k.mail)) && ml(r.mail) === ml(k.mail));
  pass((r, k) => {
    const a = n2Norm(r.last) + "|" + n2Norm(r.first);
    if(a === "|" || a !== n2Norm(k.last) + "|" + n2Norm(k.first)) return false;
    if(ml(r.mail) && ml(k.mail) && ml(r.mail) !== ml(k.mail)) return false;
    return !(nr(r.nr) && nr(k.nr) && nr(r.nr) !== nr(k.nr));
  });
  return out;
}
function n2StudentHasData(sid){ return Object.keys(S.days || {}).some(d => n2RecHasData((S.days[d] || {})[sid])); }
/* Personen, die wegfallen und schon erfasste Tage haben: zuerst fragen. false = nichts ändern. */
function n2ConfirmGone(gone, nameOf){
  if(!gone.length) return true;
  try{ return !!window.confirm(n2x("gone").replace("{n}", gone.map(x => "– " + nameOf(x)).join("\n"))); }catch(e){ return false; }
}
/* Tagesdatensätze von Personen, die nicht mehr in der Liste stehen, entfernen (nach der Rückfrage oben) */
function n2PruneOrphans(){
  const ids = new Set(S.students.map(x => x.id));
  Object.keys(S.days || {}).forEach(d => { Object.keys(S.days[d] || {}).forEach(k => { if(!ids.has(k)) delete S.days[d][k]; }); });
}
/* «Tag senden» ohne Teilen-Menü (Android, Windows): nach dem Herunterladen die Mail an die Kursleitung öffnen */
function n2Mailto(href){ location.href = href; }
function n2DayMailFallback(subj, lines, fname){
  const body = lines.concat(["", n2x("attach").replace("{f}", fname)]).join("\n");
  setTimeout(() => n2Mailto("mailto:" + ABS_MAIL + "?subject=" + encodeURIComponent(subj) + "&body=" + encodeURIComponent(body)), 400);
}
/* Neuer Kalendertag, während die Seite offen war (das iPad hält eine Web-App oft über Nacht offen):
   den heutigen Einsatztag zeigen, falls das Paket einen hat. */
const n2TodayIso = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
let n2Shown = n2TodayIso();
function n2OnResume(){
  if(document.visibilityState === "hidden") return;
  const td = n2TodayIso(); if(td === n2Shown) return;
  n2Shown = td;
  if(!slots().some(x => x.date === td)) return;
  if(document.getElementById("n2grade")){                         // offenes Erfassungsblatt gehört zum alten Tag: sichern und schliessen
    try{ const a = document.activeElement; if(a && a.blur) a.blur(); }catch(e){}
    persist(); document.getElementById("sheetHost").innerHTML = ""; document.body.style.overflow = "";
  }
  n2GoToday(); render();
}
document.addEventListener("visibilitychange", n2OnResume);
window.addEventListener("pageshow", n2OnResume);
