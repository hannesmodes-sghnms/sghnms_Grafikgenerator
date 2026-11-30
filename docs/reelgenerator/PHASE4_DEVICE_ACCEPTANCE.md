# Phase 4 – reale Geräte- und Instagram-Abnahme

Stand: 30.11.2026. Dieses Protokoll setzt die verbindliche Plattformmatrix aus `PRODUCT_SPECIFICATION.md` 11.3 und die Abnahmekriterien ACC-01 bis ACC-10 aus 11.4 um.

**Wichtig:** Browser-CI und Emulation ersetzen keine physischen Geräte, GPU-/Hardware-Encoder oder echte Instagram-Uploads. Ein Feld bleibt `offen`, bis der beschriebene Test tatsächlich durchgeführt wurde. Phase 5, öffentliche Freigabe und das Entfernen von `?reel=true` sind nicht Teil dieses Protokolls.

## Bereits belegte technische Basis

- Phase-4-Implementierung, Datenverträge und Pflicht-CI sind in `main`.
- Live-Pages-Acceptance `46512457208`: echte veröffentlichte SG-Daten, Chromium Desktop 1280×900 und Mobile 390×844, keine horizontalen Überläufe oder Page Errors.
- Live-Datenstand: 55 Seniorenspiele / 48 verifizierte Torverläufe / 4 Detailabweichungen / 3 ausgeschlossen; 149 kommende Ligaspiele / 121 nutzbare Gegnerprofile.
- Live-Testexport: AVC, 1080×1920, 30 FPS, 450 Frames / 15 Sekunden vollständig decodiert.
- 90-Sekunden-Timeline: 2700 Frames, Data-Motion + lokales Testbild, Szenengrenzen und mehrere Vorschaupositionen gerendert. **Kein vollständiger 90-Sekunden-Encode-Nachweis.**
- Diese Evidenz ist keine Freigabe von ACC-02 auf Referenzhardware, ACC-03 auf realen Mobilgeräten, ACC-04 mit echten SG-Motiven, ACC-05 auf realen Geräten oder ACC-09.

## Verbindliche Plattform-Testmatrix

Pro Test immer Gerät, OS-Version, Browser-Version, freie Speicherkapazität und relevante Hardware-/Codec-Fähigkeiten dokumentieren.

| Plattform | Gerät / OS / Browser | HEVC Export | AVC Export | Offline | Touch/Storage | Status |
| --- | --- | --- | --- | --- | --- | --- |
| macOS – Chrome | _eintragen_ | ☐ | ☐ | ☐ | n/a | offen |
| macOS – Safari | _eintragen_ | ☐ | ☐ | ☐ | n/a | offen |
| Windows – Chrome | _eintragen_ | ☐ | ☐ | ☐ | n/a | offen |
| Windows – Edge | _eintragen_ | ☐ | ☐ | ☐ | n/a | offen |
| Desktop – Firefox | _eintragen_ | ☐ | ☐ | ☐ | n/a | offen |
| iPhone – Safari | _eintragen_ | ☐ | ☐ | ☐ | ☐ | offen |
| iPad – Safari | _eintragen_ | ☐ | ☐ | ☐ | ☐ | offen |
| Android – Chrome | _eintragen_ | ☐ | ☐ | ☐ | ☐ | offen |

Nicht unterstützte Kombinationen nicht als Fehler kaschieren: tatsächliche Meldung, angebotene Alternative und manuell akzeptierten Fallback dokumentieren.

## Referenzmaterial

Nur lokal auf dem Testgerät verwenden; keine privaten Medien in Repository, CI, Diagnose oder Issue hochladen.

**Vergleichsprojekt:** 12 Fotos (Hochformat, Querformat, Gruppenbild), zwei echte Videoclips, mehrere Übergänge, animierte Collage, Pan, Smart Crop, Parallax, Statistik, Typografie/Branding. Ziel: 30 Sekunden, Full HD, 30 FPS.

**ACC-02-Projekt:** daraus ein reproduzierbares 15-Sekunden-Projekt für die Renderzeit.

**Belastung:** bis zu 30 Mediendateien und 90 Sekunden.

## Abnahmeablauf pro physischem Gerät

### A. Grundfunktion / ACC-03

- [ ] Ohne `?reel=true` bleibt ausschließlich der Grafikgenerator Standard.
- [ ] Mit exakt `?reel=true` erscheint der Reel-Tab; zusätzlicher Parameter ist keine Zugriffskontrolle.
- [ ] Projekt lokal anlegen, Medien importieren, Szenen erzeugen, Reihenfolge ändern, Szene bearbeiten.
- [ ] Foto/Video-Zuschnitt, Text/Branding und Vorschau bedienen.
- [ ] Auf Touch-Geräten Auswahl, Scrollen, Sortierung und relevante Regler ohne Desktop-Maus bedienen.
- [ ] Projekt neu laden und wieder öffnen; Medien und Einstellungen bleiben vorhanden.
- [ ] Nicht unterstützte Funktionen zeigen eine verständliche Meldung oder bestätigungspflichtige Alternative, keinen stillen Fallback.

Ergebnis: **ACC-03:** ☐ bestanden ☐ nicht bestanden ☐ blockiert  
Notizen: _eintragen_

### B. Aktive Arbeitszeit / ACC-01

Vom vorhandenen Referenzmaterial bis zum Start des finalen Exports messen. Renderzeit separat erfassen.

- Start: _hh:mm:ss_
- Exportstart: _hh:mm:ss_
- Aktive Arbeitszeit: _min:s_
- Ziel 2–5 Minuten erreicht: ☐ ja ☐ nein

Ergebnis: **ACC-01:** ☐ bestanden ☐ nicht bestanden ☐ blockiert

### C. 15-Sekunden-Performance / ACC-02

Referenzprojekt: 1080×1920, 30 FPS, **Standardprofil**. Modellvorbereitung separat messen.

| Wert | Messung |
| --- | --- |
| Codec | HEVC / AVC |
| Modellvorbereitung | _s_ |
| Render-/Encode-Zeit | _s_ |
| Zieldauer | ≤ 120 s |
| Dateigröße | _MiB_ |
| Datei lokal abspielbar | ☐ |
| Ton synchron (falls aktiviert) | ☐ |

Ergebnis: **ACC-02:** ☐ bestanden ☐ nicht bestanden ☐ blockiert

### D. Visuelle Qualität mit echten SG-Motiven / ACC-04

Für die tatsächlich verwendeten Templates prüfen:

- [ ] Bewegungen wirken nicht wie gewöhnliche Diashow.
- [ ] Smart Crop schneidet Köpfe, Ball und relevante Mitspieler nicht störend ab.
- [ ] Gruppenbilder bleiben sinnvoll lesbar.
- [ ] Parallax erzeugt keine auffälligen Kanten-/Tiefenartefakte; ungeeignete Motive werden nicht still erzwungen.
- [ ] Typografie, Branding, Kontrast und Safe Zones sind sauber.
- [ ] Übergänge und Timing wirken ruhig genug für Lesbarkeit.
- [ ] Data-Motion-Werte, Endstände, Tabellen-/Quellenhinweise und Count-up sind visuell korrekt.
- [ ] Cover ist im Instagram-Auswahlbild sinnvoll nutzbar.

Ergebnis: **ACC-04:** ☐ bestanden ☐ nicht bestanden ☐ blockiert  
Auffällige Szenen/Frames: _eintragen_

### E. Offline-Produktion / ACC-05

1. Online Offline-Paket vollständig bereitstellen.
2. Projekt mit allen benötigten Medien/gegebenenfalls Tiefendaten öffnen.
3. Netzwerk deaktivieren / Flugmodus.
4. App neu öffnen.
5. Projekt bearbeiten, Vorschau/Parallax prüfen.
6. MP4 und PNG exportieren.
7. App schließen und Projekt erneut öffnen.

- [ ] Keine versteckte CDN-/Netzabhängigkeit während des Offline-Workflows.
- [ ] Eingefrorene SG-Daten bleiben verfügbar.
- [ ] Export funktioniert offline.
- [ ] Projekt bleibt nach erneutem Öffnen vorhanden.

Ergebnis: **ACC-05:** ☐ bestanden ☐ nicht bestanden ☐ blockiert

### F. Keine Medienübertragung / ACC-06

Mit Browser-/OS-Netzwerkdiagnose während Import, Smart Crop/Tiefeninferenz, Bearbeitung und Export beobachten.

- [ ] Lokale Foto-/Videobytes werden nicht an externe Dienste übertragen.
- [ ] Zulässige Netzwerkzugriffe sind ausschließlich App-/Daten-/Update-Ressourcen.
- [ ] Diagnose/Logs enthalten keine privaten Medien, Dateinamen oder Projekttexte.

Ergebnis: **ACC-06:** ☐ bestanden ☐ nicht bestanden ☐ blockiert

### G. Grafikgenerator-Regression / ACC-07

Auf Desktop und mindestens einem Smartphone vor und nach Reel-Nutzung prüfen:

- [ ] Spieltag
- [ ] Ergebnisse
- [ ] Inklusionsspieltag
- [ ] Inklusionsergebnisse
- [ ] Einzelspiel
- [ ] Einzelergebnis
- [ ] PNG-Einzelexport
- [ ] ZIP-Export
- [ ] Navigation Reel → Grafiken
- [ ] keine horizontalen Layoutfehler

Ergebnis: **ACC-07:** ☐ bestanden ☐ nicht bestanden ☐ blockiert

### H. Laufende Kosten / ACC-08

Technische Basis prüfen/bestätigen:

- [ ] Kein verpflichtender Rendering-Server.
- [ ] Keine verpflichtende Paid API für Reelproduktion.
- [ ] Lokale Medien-/KI-Verarbeitung bleibt clientseitig.
- [ ] GitHub Pages/Actions-Limits und Datenrefresh bleiben die einzigen relevanten bestehenden Betriebsgrenzen.

Ergebnis: **ACC-08:** ☐ bestanden ☐ nicht bestanden ☐ blockiert

### I. Instagram Reel & Story / ACC-09

**Nur Testmaterial verwenden, das veröffentlicht werden darf.** Musik bei Bedarf erst in Instagram hinzufügen.

Für **AVC** und, sofern Gerät/Browser tatsächlich unterstützt, **HEVC**:

- [ ] 1080×1920-Datei in Instagram auswählbar.
- [ ] Upload als Reel erfolgreich.
- [ ] Upload als Story erfolgreich.
- [ ] Orientierung stimmt; kein unerwarteter Crop.
- [ ] Framerate/Bewegung nach Instagram-Rekompression sauber.
- [ ] Originalton synchron, falls bewusst aktiviert.
- [ ] Cover korrekt auswählbar.
- [ ] Text/Branding liegen außerhalb problematischer Instagram-UI-Zonen.
- [ ] Kein schwarzer/weißer Start- oder Endframe.
- [ ] Sonderformate/längere Vollbildformate nur separat freigeben.

Ergebnis AVC: ☐ bestanden ☐ nicht bestanden ☐ blockiert  
Ergebnis HEVC: ☐ bestanden ☐ nicht bestanden ☐ nicht unterstützt ☐ blockiert  
Reel-Link/Testkonto/Datum: _eintragen_

### J. Reproduzierbarkeit / ACC-10

- [ ] Gespeichertes Projekt schließen und neu öffnen.
- [ ] Gleiche Originale, eingefrorene Daten, Scene Schema/Seed/Versionen vorhanden.
- [ ] Zweiten Export mit gleichem Profil erzeugen.
- [ ] Szenenreihenfolge, Dauer, Texte, Zuschnitte und visuelle Darstellung sind gleichwertig.
- [ ] Abweichende Binärbytes durch andere Hardware-Encoder werden **nicht** automatisch als Fehler gewertet.

Ergebnis: **ACC-10:** ☐ bestanden ☐ nicht bestanden ☐ blockiert

## 90-Sekunden-Belastungstest

Mit bis zu 30 Mediendateien:

- [ ] 2700-Frame-Projekt lässt sich erstellen und erneut öffnen.
- [ ] Vorschau an Anfang/Mitte/Ende funktioniert.
- [ ] Speicherverbrauch führt nicht zu Browserabbruch.
- [ ] Vollständiger Export wird auf mindestens einem Desktop- und einem mobilen Referenzgerät versucht.
- [ ] Tatsächliche Renderzeit, Dateigröße, Codec und Speicher-/Absturzverhalten dokumentiert.

Desktop-Ergebnis: _eintragen_  
Mobil-Ergebnis: _eintragen_

## Abschluss

| Kriterium | Status |
| --- | --- |
| ACC-01 | offen |
| ACC-02 | offen |
| ACC-03 | offen |
| ACC-04 | offen |
| ACC-05 | offen |
| ACC-06 | offen |
| ACC-07 | offen |
| ACC-08 | offen |
| ACC-09 | offen |
| ACC-10 | offen |

Abnahmeverantwortlich: _eintragen_  
Datum: _eintragen_  
Akzeptierte Einschränkungen/Fallbacks: _eintragen_

**Freigaberegel:** Phase 5, öffentliche Freigabe oder Entfernen von `?reel=true` erst nach separater Entscheidung. Dieses Protokoll allein erteilt keine Freigabe.
