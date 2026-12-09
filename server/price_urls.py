"""Von Hand recherchierte offizielle Preisseiten.

Die Partnerliste von freizeitticket.at verlinkt oft nur die Startseite oder eine veraltete Gemeindeseite.
Für diese Partner gibt diese Liste der wöchentlichen Preissuche die Seite (oder PDF) mit den regulären Preisen vor.
Preise werden weiterhin nur von dieser offiziellen Seite gelesen – nie geschätzt.
Schlüssel = Partner-Slug (wie im Katalog), Wert = Adresse der Preisseite.
"""
from . import db

PRICE_URLS = {
    "badesee-weisslan": "https://www.terfens.at/Einrichtungen/Sport-_und_Freizeit/Badesee",
    "natterersee": "https://www.natterersee.com/badesee/badeeintrittspreise",
    "eishalle-goetzens": "https://www.goetzens.gv.at/Eissportzentrum/Publikumslauf/Preise",
    "eishalle-steinach": "https://www.steinach.gv.at/Kunsteis-_und_Mehrzweckhalle_1",
    "eislaufplatz-baggersee": "https://www.innsbruck.gv.at/freizeit/sport/sportstaetten/SP226",
    "eislaufplatz-hoetting-west": "https://www.innsbruck.gv.at/freizeit/sport/sportstaetten/SP55",
    "eislaufplatz-igls": "https://www.innsbruck.gv.at/freizeit/sport/sportstaetten/SP284",
    "eislaufplatz-schwaz": "https://www.schwaz.at/stadtleben/sport/sportanlagen-u-infrastruktur/eislaufplatz/",
    "eislaufplatz-vomp": "https://www.vomp.gv.at/Kunsteisbahn",
    "eislaufplatz-wattens": "https://www.wattens.com/wp-content/uploads/2026/09/Kundmachung-1.pdf",
    "familienbad-mutters": "https://www.mutters.gv.at/Schwimmbad_Mutters_6",
    "schwimmbad-hall": "https://www.hall.ag/schwimmbad/",
    "schwimmbad-steinach": "https://www.steinach.gv.at/Freischwimmbad_Steinach_1",
    "audioversum": "https://www.audioversum.at/besucherinfo",
    "muenze-hall": "https://www.muenze-hall.at/de/Burg-Hasegg-Erlebniswelt/PREISE",
    "museum-der-voelker": "https://museumdervoelker.com/de/besuch",
    "rosshuette-seefeld": "https://seefeld.com/en/rosshuette-ski-pass-prices.html",
    "burglift-stans": "https://burglift.at/de/",
    "kellerjoch": "https://www.kellerjochbahn.at/winter/betriebszeiten-preise/",
    "voegelsberg": "http://voegelsberg.at/index.php/liftanlage/",
    "muttereralm": "https://www.muttereralm.at/winter/preise",
    "rangger-koepfl": "https://www.rangger-koepfl.at/winter/tarife/",
    "geigenbuehel": "https://www.seefeld.com/en/birkenlift-geigenbuehel.html",
    "skiregion-gurgl": "https://www.gurgl.com/de/aktivitaeten/winter/skifahren-snowboarden/skipaesse-preise/skipasspreise",
}


# Von Hand von der offiziellen Preisseite (PRICE_URLS) übernommene Preise, Stand Dezember 2026.
# Nur als Rückfall: Sie gelten ausschließlich, solange die automatische Suche für den Partner keine Preise findet,
# und werden archiviert, sobald sie wieder welche findet. Felder: (Bezeichnung, Altersgruppe, Alter von, Alter bis, Ticketart, Preis)
MANUAL_CHECKED = "2026-12-09"
E, J, K, S = "erwachsene", "jugend", "kind", "senior"
MANUAL_TARIFFS = {
    "badesee-weisslan": [("Tageskarte Erwachsene", E, 20, None, "tageskarte", 5.50), ("Tageskarte Jugendliche 16–19", J, 16, 19, "tageskarte", 4.00),
                         ("Tageskarte Kinder 6–15", K, 6, 15, "tageskarte", 2.50)],
    "eishalle-steinach": [("Eintritt Erwachsene", E, 19, None, "einzeleintritt", 5.00), ("Eintritt Kinder bis 18", K, None, 18, "einzeleintritt", 4.00)],
    "eislaufplatz-baggersee": [("Einzelkarte Erwachsene", E, 15, None, "einzeleintritt", 5.00), ("Einzelkarte Kinder bis 14", K, None, 14, "einzeleintritt", 2.30)],
    "eislaufplatz-hoetting-west": [("Einzelkarte Erwachsene", E, 15, None, "einzeleintritt", 5.00), ("Einzelkarte Kinder bis 14", K, None, 14, "einzeleintritt", 2.30)],
    "eislaufplatz-igls": [("Einzelkarte Erwachsene", E, 15, None, "einzeleintritt", 5.00), ("Einzelkarte Kinder bis 14", K, None, 14, "einzeleintritt", 2.30)],
    "eislaufplatz-schwaz": [("Einzelzutritt Erwachsene", E, 19, None, "einzeleintritt", 4.70), ("Einzelzutritt Jugendliche ab 15 / Lehrlinge", J, 15, 18, "einzeleintritt", 3.50),
                            ("Einzelzutritt Kinder bis 15", K, None, 14, "einzeleintritt", 2.10), ("Einzelzutritt Senioren", S, None, None, "einzeleintritt", 3.70)],
    "eislaufplatz-vomp": [("Eintritt Erwachsene", E, 19, None, "einzeleintritt", 3.00), ("Eintritt Jugendliche bis 18", J, 16, 18, "einzeleintritt", 2.00),
                          ("Eintritt Kinder bis 15", K, None, 15, "einzeleintritt", 1.50)],
    "eislaufplatz-wattens": [("Einzelkarte Erwachsene (ohne Bürgerkarte)", E, 20, None, "einzeleintritt", 5.00),
                             ("Einzelkarte Jugendliche 16–19 / Studenten (ohne Bürgerkarte)", J, 16, 19, "einzeleintritt", 4.00),
                             ("Einzelkarte Kinder 6–15 (ohne Bürgerkarte)", K, 6, 15, "einzeleintritt", 3.00)],
    "schwimmbad-hall": [("Ganztägig Erwachsene", E, None, None, "tageskarte", 8.00), ("Ganztägig Jugendliche", J, None, None, "tageskarte", 5.70),
                        ("Ganztägig Kinder", K, None, None, "tageskarte", 4.00), ("Ganztägig Senioren", S, None, None, "tageskarte", 5.00)],
    "schwimmbad-steinach": [("Eintritt Erwachsene", E, 19, None, "einzeleintritt", 5.50), ("Eintritt Jugendliche bis 18", J, None, 18, "einzeleintritt", 4.50),
                            ("Eintritt Kinder", K, None, None, "einzeleintritt", 3.50)],
    "audioversum": [("Normalpreis Erwachsene", E, 16, None, "einzeleintritt", 14.00), ("Kinder und Jugendliche 7–15", K, 7, 15, "einzeleintritt", 9.00)],
    "muenze-hall": [("Münze Hall Erwachsene", E, 17, None, "einzeleintritt", 9.50), ("Münze Hall Kinder 6–16", K, 6, 16, "einzeleintritt", 6.50)],
    "museum-der-voelker": [("Eintritt Standard", E, 13, None, "einzeleintritt", 9.00)],
    "kellerjoch": [("Tageskarte Erwachsene", E, 19, None, "tageskarte", 47.00), ("Tageskarte Jugend 16–18", J, 16, 18, "tageskarte", 35.00),
                   ("Tageskarte Kinder 6–15", K, 6, 15, "tageskarte", 27.00)],
    "skiregion-gurgl": [("1-Tages-Skipass Erwachsene (Hauptsaison, ab-Preis)", E, None, None, "tageskarte", 69.50),
                        ("1-Tages-Skipass Jugendliche (Hauptsaison, ab-Preis)", J, None, None, "tageskarte", 56.00),
                        ("1-Tages-Skipass Kinder (Hauptsaison, ab-Preis)", K, None, None, "tageskarte", 38.50)],
    "muttereralm": [("Tageskarte Erwachsene (Kassa)", E, None, None, "tageskarte", 57.00), ("Tageskarte Jugend/Senioren (Kassa)", J, None, None, "tageskarte", 46.00),
                    ("Tageskarte Kind (Kassa)", K, None, None, "tageskarte", 38.00)],
}


def apply_manual(progress=None):
    """Nach der Preissuche: geprüfte Preise einsetzen, wo nichts gefunden wurde; entfernen, wo wieder etwas gefunden wurde."""
    added = removed = 0
    now = db.now()
    note = f"Von Hand von der offiziellen Preisseite übernommen (Stand {MANUAL_CHECKED[8:10]}.{MANUAL_CHECKED[5:7]}.{MANUAL_CHECKED[:4]})"
    with db.tx() as c:
        for slug, rows in MANUAL_TARIFFS.items():
            f = c.execute("SELECT id FROM facilities WHERE slug=? AND status='active'", (slug,)).fetchone()
            if not f:
                continue
            fid = f[0]
            auto = c.execute("SELECT COUNT(*) FROM tariffs WHERE facility_id=? AND status='auto' AND archived_at IS NULL", (fid,)).fetchone()[0]
            mine = c.execute("SELECT id, label, price FROM tariffs WHERE facility_id=? AND status='verified' AND note LIKE 'Von Hand%' AND archived_at IS NULL", (fid,)).fetchall()
            if auto:
                for m in mine:
                    c.execute("UPDATE tariffs SET archived_at=?, archive_reason=? WHERE id=?", (now, "Automatische Preissuche findet wieder Preise", m[0]))
                    removed += 1
                continue
            have = {(m[1], round(m[2], 2)) for m in mine}
            for label, group, amin, amax, tt, price in rows:
                if (label, round(price, 2)) in have:
                    continue
                c.execute("""INSERT INTO tariffs(facility_id,season_id,label,age_group,age_min,age_max,birth_year_from,birth_year_to,ticket_type,
                    duration_hours,day_type,season_type,valid_from,valid_to,price,status,confidence,source_url,source_snippet,source_season,
                    found_at,last_confirmed_at,note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (fid, None, label, group, amin, amax, None, None, tt, None, "alle", "alle", None, None, price, "verified", 1.0,
                     PRICE_URLS.get(slug), None, None, now, MANUAL_CHECKED + " 12:00:00", note))
                added += 1
            c.execute("UPDATE facilities SET price_status='ok', price_check_message=?, review_needed=0 WHERE id=?",
                      (note + "; die automatische Suche erkennt die Seite noch nicht", fid))
    if progress:
        progress(f"Von Hand geprüfte Preise: {added} eingesetzt, {removed} durch automatische ersetzt")
    return added, removed


def apply(progress=None):
    """Hinterlegte Preisseiten in die Arbeitsdatenbank schreiben (vor der Preissuche)."""
    n = 0
    with db.tx() as c:
        for slug, url in PRICE_URLS.items():
            cur = c.execute("UPDATE facilities SET price_url=? WHERE slug=? AND COALESCE(price_url,'')<>?", (url, slug, url))
            n += cur.rowcount
    if progress:
        progress(f"Preisseiten von Hand hinterlegt: {n} aktualisiert ({len(PRICE_URLS)} in der Liste)")
    return n
