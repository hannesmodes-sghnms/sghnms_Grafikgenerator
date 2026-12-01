# Phase 6 — Geräte- und redaktionelle Abnahme

Stand 01.12.2026. **Prüfprotokoll, keine öffentliche Freigabe.** Maßgeblich: [Projektspezifikation](PRODUCT_SPECIFICATION.md), [Phase 6 QA](PHASE6_FINAL_QA.md), [offene Gates](PHASE6_OPEN_GATES.md), [Bedienungsanleitung](MVP_USER_GUIDE.md), [Lizenzinventar](LICENSE_INVENTORY.md). Frühere Phase-0-Gerätemessungen bleiben historische Evidenz und ersetzen nicht den aktuellen integrierten Editor.

## 1. Vorbereitung

- Bestehenden Generator unter https://hannesmodes-sghnms.github.io/sghnms_Grafikgenerator/?reel=true öffnen, Reel-Tab bewusst wählen. Kein anderer Installationslink, kein neues Repository, keine Veröffentlichung.
- Zuerst sicherstellen, dass der zu prüfende Main-Commit erfolgreich auf Pages ausgeliefert wurde. Commit, Deployment und Paketversion notieren. Nicht mit einem alten PoC oder einem bereits geöffneten Tab testen; nach abgeschlossener Produktion alle Generator-Tabs schließen und neu öffnen.
- Reale SG-Medien nur auf dem Testgerät auswählen. Keine Originale, Spielernamen, Medienexporte, Screenshots mit Minderjährigen, Zugangsdaten oder privaten Inhalte im Repository, in Codespaces oder CI ablegen. Für externe Uploads ausdrücklich freigegebene Testmedien verwenden.
- Vorgeschlagenes Referenzgerät für ACC-02: tatsächlicher Mac mit Chrome (Modell, OS und Browserversion vor dem Lauf festhalten, noch vom Eigentümer zu bestätigen). Android Chrome als zweiter priorisierter realer Mobiltest. iOS/iPadOS nur bei tatsächlichem Gerätezugang, nicht durch macOS WebKit ersetzen.
- Standardauflösung 1080 × 1920, 30 FPS, Standardqualität, HEVC bevorzugt (5 Mbit/s Zielbitrate), AVC separat ausdrücklich wählen (8 Mbit/s Zielbitrate). Keine automatische Umschaltung. Native AAC-Fähigkeit pro Gerät getrennt prüfen.

## 2. Reproduzierbarer 15-Sekunden-Referenzfall (ACC-02, EXP-07)

Dieser Vorschlag konkretisiert den geforderten 15s-Standardtest im **aktuellen integrierten Editor**, nicht im historischen Benchmark. Vor der ersten Messung dieselbe Medienauswahl auf allen verfügbaren Geräten festlegen und unverändert verwenden. Originale bleiben lokal. Für Vergleichbarkeit je Quelle Format, Auflösung und Videolänge (keine Dateinamen) erfassen. Der 30s-Vergleich aus der Spezifikation bleibt separat bestehen.

| Reihenfolge | Quelle | Dauer | Gestaltung |
| --- | --- | ---: | --- |
| 1 | SG-Porträt, Hochformat | 3 s / 90 Frames | Cinematic Parallax, Dolly, Vollbild; Radius 35 %, Tiefenintensität 25 % |
| 2 | Actionfoto, Querformat | 2 s / 60 Frames | 2D-Pan, Crop manuell prüfen |
| 3 | MP4-Clip mit lokal freigegebenem Originalton | 3 s / 90 Frames | Ausschnitt 0–90, Originalton 50 %, je 3 Frames Fade |
| 4 | Gruppen-/Teamfoto | 2 s / 60 Frames | Smart Crop prüfen, ganzes Motiv bei Gruppen |
| 5 | Hallen-/Eventfoto | 2 s / 60 Frames | Zoom In, Edo-Titel im sicheren Bereich |
| 6 | MP4-Clip (Hochformat oder Querformat abweichend von Clip 1) | 3 s / 90 Frames | Ausschnitt 0–90, Originalton bewusst deaktiviert |

Im Template Documentary starten, Medien in obiger Reihenfolge importieren, Szenen erstellen, Dauer und Gestaltung manuell speichern, SG-Branding und einen Übergang zwischen zwei Fotos wählen, dann exakt 450 Frames prüfen. Die globale Bewegungsintensität für alle Läufe gleich halten (65 %). Vor der Vergleichsmessung Tiefenkarte bewusst vorbereiten; Qualität und Initialisierungs-/Berechnungsdauer notieren. Gruppen-Smart-Crop separat messen und erforderliche 2D-Korrektur dokumentieren. Alle Exportprofile auf derselben gespeicherten Timeline testen. Keine vereinfachte oder lautlose Variante als bestandenen AVC/AAC- oder HEVC/AAC-Test zählen.

Messung:
1. Aktive Bedienzeit vom vorhandenen Material bis Exportstart messen; Wartezeit für Import, Modell, Rendering separat erfassen. Ziel ACC-01: 2–5 min bei typischem Workflow (siehe auch §3; der manuell exakt eingestellte Referenzfall ist kein repräsentativer Schnellproduktions-Zeitnachweis).
2. Kaltlauf mit neuer Tiefenkarte, dann Export desselben Projekts mit vorbereiteter Tiefenkarte. Exportdiagnose als JSON lokal speichern. Warm-Render-Ziel ACC-02: 15s Standard, max. 120s Renderzeit. Zusätzlich Gesamtexportzeit und getrennte Modellvorbereitung festhalten. Kein Geräte- oder Hardwarevergleich über unterschiedliche Workloads.
3. MP4 tatsächlich öffnen, Anfang/Mitte/Ende, 3D und Übergänge, Originalton und fehlenden Ton in den stummen Szenen kontrollieren. Diagnose muss 450 Frames und gültige Zeitstempel melden. Optional unabhängige lokale Prüfung ohne Medienupload:
   ```sh
   ffprobe -v error -count_frames -show_streams -of json export.mp4
   ffmpeg -v error -xerror -i export.mp4 -map 0:v:0 -map '0:a:0?' -f null -
   ```
4. PNG-Cover exportieren und prüfen. Projekt neu öffnen, die Tiefenkarte darf bei unverändertem Original nicht erneut berechnet werden. Den Export wiederholen; visuelle Übereinstimmung prüfen, keine bitidentische MP4-Datei voraussetzen.
5. Falls native HEVC, AVC, AAC, WebGL2 oder ein Medienformat nicht unterstützt werden, Fehler und explizite Alternative dokumentieren. Bei Bedarf separat eine bewusste stumme bzw. 2D-Variante erzeugen; den nicht unterstützten Pflichtfall nicht als bestanden markieren.

## 3. Redaktioneller Vergleich (ACC-01, ACC-04, PROD-02/03, PLAN-08)

- Typischer schneller SG-Workflow: 6–12 bereits vorliegende Fotos/Videos wählen, Template und Entwurf vergleichen, höchstens notwendige Korrekturen und Branding, Cover, Export. Aktive Arbeitszeit mit Stoppuhr erheben, Ziel 2–5 min, bei zwei bis drei Reels pro Woche; mindestens drei reale Durchläufe, keine Produktionsfrequenz aus einer Simulation ableiten.
- 30s-Vergleich laut Spezifikation: 12 Fotos (Hoch-/Querformat, Gruppenbild) und zwei Videoclips; Übergänge, animierte Collage, Pan, Smart Crop, Parallax, Statistik, Edo und Branding. Gleiches Material auf verfügbaren Geräten verwenden; 30s/900 Frames, Quellen und Umfang festhalten.
- Templates Dynamic Sports, Documentary, Photo Collage, Cinematic Parallax, Editorial, Product Showcase, Data Motion auf passende reale Motive anwenden. Porträt, Action, Gruppe, Halle/Event, Merch und ein eingefrorener SG-Datenstand abdecken. Keine künstlichen Personenbewegungen, übermäßige Dehnung, abgeschnittene Gesichter, falsche Tiefenmasken, unleserliche Schriften, verdeckte Logos oder unbelegte Story-Aussagen akzeptieren. Relative Tiefenmaske ist keine semantische Segmentierung; redaktionell beurteilen. 3D-Eignung, verschiedene Richtungen und manuell bestätigte 2D-Alternative prüfen.
- Begrenzungen aus Phase 3 ausdrücklich bewerten: keine freie unabhängige Positionierung aller Collageelemente/Logos, begrenzte Metadatenhistorie (Import/Originalentfernung setzen sie zurück), keine vollständige strukturelle Neuplanung, Titelkarten über bestehenden Frames, keine semantische Freistellung. Akzeptanz oder Änderungsbedarf je Punkt festhalten; kein stilles Streichen.

## 4. Physische Geräte- und Formatmatrix (ACC-03, MEDIA-02/03/04)

Alle Felder zunächst offen. CI-Status separat aus Phase 6A–C übernehmen. Für jede tatsächlich geprüfte Kombination eine Protokollzeile anlegen.

| Gerät / Browser | Import und Bildorientierung | AVC / HEVC / AAC | 3D und Touch | Offline/Persistenz | 15s Ziel |
| --- | --- | --- | --- | --- | --- |
| macOS Chrome (Referenzvorschlag) | offen | offen | offen | offen | offen |
| macOS Safari | offen | offen | offen | offen | offen |
| Windows Chrome | offen | offen | offen | offen | offen |
| Windows Edge | offen | offen | offen | offen | offen |
| Desktop Firefox | offen | offen | offen | offen | offen |
| Android Chrome | offen | offen | offen | offen | offen |
| iPhone Safari / installierte PWA | Gerätezugang klären | offen | offen | offen | offen |
| iPad Safari / installierte PWA | Gerätezugang klären | offen | offen | offen | offen |

Je Gerät JPEG/PNG/WebP und echtes HEIC/HEIF (Orientation/HDR), AVC-MP4 und MOV (Container/Codec, Rotation, 25/30/60 FPS, ggf. HEVC/HDR) prüfen. Nicht dekodierbare Formate ausdrücklich ablehnen; lokale JPEG/PNG-Konvertierung als bewusst gewählte Alternative. Kein WASM-HEIC-Decoder. Keine HDR-Wiedergabequalität oder Originaltonfähigkeit aus einer Capability-Antwort ableiten. Ergänzend typischer 30-Medien-Import und 90s/2700-Frame-Projekt mit echten, rechtsgeklärten Medien; Speicher, thermische Belastung, UI-Reaktion, Abbruch/erneuter Export, Wiederöffnung prüfen. Kein absichtliches Füllen des Speichers mit privaten Projekten.

## 5. Offline und Updates (ACC-05/06/07/10)

- Online die bestehende Social Generator PWA installieren, falls unterstützt. Paket vollständig bereitstellen (CI-Basis 80 Assets / 45,180,942 Bytes; aktuelle Größe ablesen), optional persistenten Speicher anfragen. Kein separates Reel-App-Manifest. Projekt mit Foto, Video, Datenszene speichern und die Quelle einfrieren.
- Netzwerk aus (WLAN und mobile Daten), tatsächlich schließen/neu öffnen, bestehenden Reel-Tab über exakte Opt-in-URL aufrufen. Vorschau, Schnitt, Text und Tiefenkarte, MP4/PNG exportieren, erneut öffnen. Keine Online-Detailabfrage als bestanden werten; neue Daten benötigen Verbindung, bestehende eingefrorene Daten nicht.
- Gezieltes Löschen ausschließlich eines entbehrlichen Testprojekts; übrige Projekte und Grafikgenerator müssen bestehen bleiben. Kein Löschen der gesamten Browserdaten und kein erzwungener OS-Speicherdruck. Eviction-Risiko bleibt offen, wenn nicht tatsächlich beobachtet; Originale separat behalten.
- Beim nächsten regulären Deployment prüfen: nicht während eines aktiven Exports aktualisieren; nach Schließen aller Tabs öffnen und altes Projekt unverändert exportieren. Keine künstliche Produktionsdeployment-Auslösung und keine Behauptung, reale OS-Eviction sei getestet.
- Ohne Opt-in-Parameter normalen Grafikgenerator, Navigation, Layout und einen PNG-/ZIP-Export prüfen; keine Reel-Ressourcen vor bewusstem Tabwechsel. Die 24 automatisierten Grafikfälle bleiben gesonderte technische Evidenz.

## 6. Instagram-End-to-End (ACC-09, FLOW-10, EXP-02/04/09/14)

Nur mit ausdrücklich autorisierten Inhalten, Testkonto/Audience und Zustimmung des Verantwortlichen. Keine automatische Veröffentlichung und kein Zugriff auf Konten durch den Generator.

| Datei | Reel-Upload und tatsächliche Verarbeitung | Story-Upload und tatsächliche Verarbeitung |
| --- | --- | --- |
| HEVC 1080×1920 / 30 FPS, 15s mit AAC | offen | offen |
| AVC 1080×1920 / 30 FPS, 15s mit AAC | offen | offen |
| AVC oder HEVC ohne Ton, 30s | offen | offen |
| 60s / 90s, falls redaktionell benötigt | offen | offen |

Nach Verarbeitung auf dem Zielgerät tatsächlich ansehen: Wiedergabe ohne schwarzen Frame, Farben/Rotation, flüssige Bewegung, Ton und Lippensynchronität bzw. zeitlich erkennbare Aktion, Cover/Profilansicht, abgeschnittene Texte/Logos und echte UI-Überlagerungen. Generator-Safe-Zones sind eine Vorschauhilfe, keine Zusicherung der aktuellen Instagram-Oberfläche. Native Dateiweitergabe prüfen, falls angeboten; Download und manueller Upload bleiben möglicher Workflow. Entwurf oder Upload-Vorschau ohne abgeschlossene Verarbeitung ist kein Nachweis der Rekodierung. Keine öffentliche Veröffentlichung privater Testmedien; Testbeitrag gemäß vereinbartem Verfahren entfernen. Andere Auflösungen und Seitenverhältnisse bleiben gesonderte Scope-/Kompatibilitätsentscheidungen.

## 7. Protokoll (eine Zeile pro tatsächlich ausgeführtem Test)

| Datum | Main/Deployment/Paket | Gerät/OS/Browser | Test-ID / Workload | Codec/Profil / Frames | Aktive Zeit / Modell / Render / Gesamt | Ergebnis / Einschränkung |
| --- | --- | --- | --- | --- | --- | --- |
| — | — | — | — | — | — | offen |

Statuswerte: **bestanden**, **fehlgeschlagen**, **nicht unterstützt**, **blockiert**, **offen**. Nur technische Diagnosewerte teilen, keine Medien oder privaten Texte. Vor Weitergabe JSON selbst prüfen. Eine CI-grüne Matrix, synthetische Fixtures oder fehlende Tests bedeuten keine physische Abnahme.

## 8. Freigabeschranke

Aktueller finaler Main-Commit und gültiger Deploymentstand, keine fehlgeschlagenen anwendbaren CI-Gates; ACC-01–10 mit Evidenz bzw. expliziter Eigentümerentscheidung zu jeder Abweichung. Kosten-/Hostingprüfung, Modell-/Codec-/Sponsor-/Medienrechte und offene HEIC-Verteilungsfrage gesondert klären. Der Eigentümer entscheidet ausdrücklich über die tatsächliche öffentliche Freigabe. Bis dahin Grafikgenerator Default, exakt `?reel=true`, eine PWA, keine neue Infrastruktur. Die Arbeiten an Phase 6 erteilen keine Veröffentlichungserlaubnis.
