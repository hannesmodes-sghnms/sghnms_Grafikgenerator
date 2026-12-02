# SGHNMS Social Generator – Reelgenerator

**Fachliche und technische Projektspezifikation**  
Version 1.1 · Stand: 29. November 2026  
Grundlage: abgeschlossene Architecture Discovery, Blöcke 1–11

## 0. Zweck und Verbindlichkeit

Diese Datei ist die zentrale Projektquelle für die Planung, Implementierung, Prüfung und Weiterentwicklung des SGHNMS Reelgenerators. Sie konsolidiert die Antworten des Projektverantwortlichen aus allen elf Fragenblöcken. Spätere Änderungen sind nachvollziehbar zu dokumentieren. Explizite Nutzerentscheidungen haben Vorrang vor früheren Vorschlägen. Insbesondere gehören Cinematic Parallax bereits zum MVP und Edo zu den Text-Overlay-Schriften; Musikbibliotheken und Audio-Datei-Uploads sind ausgeschlossen.

**Statuslogik:** Die Anforderungen in den Abschnitten 1–11 sind der vereinbarte Zielumfang, nicht der Nachweis einer Implementierung. Technische Lösungsansätze, konkrete Bibliotheken, Bitraten, Pfade, Schemaentwürfe und Testmethoden sind Vorschläge, bis sie im Proof of Concept (PoC) validiert und in Architecture Decision Records (ADR) festgelegt wurden. Keine Funktion darf allein aufgrund eines Architekturvorschlags als implementiert, getestet oder abgenommen gelten. Die MVP-Abgrenzung legt die Reihenfolge fest, nicht den Ausschluss späterer Anforderungen.

## 1. Produktvision und Anwendungsfälle (Block 1)

### 1.1 Zielsetzung

Der bestehende SGHNMS Grafikgenerator wird um einen spezialisierten Reelgenerator erweitert. Aus vorhandenen Fotos, echten Videoclips und Sportdaten sollen hochwertige Instagram-Reels entstehen, ohne für jede Produktion auf externe Schnittprogramme angewiesen zu sein. Der Generator ist ein templatebasiertes Produktionswerkzeug mit automatischen Entwürfen und gezielter manueller Bearbeitung, kein CapCut-Klon und keine generative Video-KI.

| ID | Anforderung |
| --- | --- |
| PROD-01 | Einzelnutzer: Projektverantwortlicher für die Social-Media-Produktion der SG. Kein Rollen- oder Mehrbenutzermodell vorgesehen. |
| PROD-02 | Ziel: zwei bis drei Reels pro Woche. |
| PROD-03 | Standard-Reel in zwei bis fünf Minuten aktiver Arbeitszeit, ohne Beschaffung des Materials und ohne reine Renderzeit. |
| PROD-04 | Automatischer Entwurf mit gezielten manuellen Anpassungen. |
| PROD-05 | Je nach Format unterschiedlich ausgeprägtes SG-Branding. |
| PROD-06 | Keine zusätzlichen laufenden Kosten für Hosting, Rendering oder externe Dienste. |
| PROD-07 | Authentisches Ausgangsmaterial; keine künstlich erzeugten sportlichen Handlungen oder Personen. |

### 1.2 Redaktionelle Anwendungsfälle

- Sportliche Highlights
- SG in Zahlen
- Menschen der SG
- Sponsoring
- Merchandising
- SG Wrapped (Monats-, Jahres- und Saisonrückblicke)
- Events und Turniere
- 3D-Fotoreels
- Freie Videoproduktion

Eigenständige Reel-Formate für Spieltagsvorschauen und Ergebnisübersichten wurden nicht ausgewählt. Sie sind kein Pflichtumfang; entsprechende Daten können dennoch in frei gestalteten oder datengetriebenen Reels genutzt werden. Ebenso wurde „Momente des Spieltags“ nicht als eigenes Reel-Format ausgewählt; Fotos vom Spieltag sind selbstverständlich als Ausgangsmaterial für die gewählten Formate nutzbar.

### 1.3 Vorgeschlagene Produktionsmodi

| Modus | Aufgabe |
| --- | --- |
| Media to Reel | Fotos und echte Videoclips inszenieren, z. B. Highlights und Vereinsleben. |
| Data to Reel | Statistiken, Spielverläufe, Tabellen und Rückblicke animieren. |
| Creative Reel | Individuelle Inszenierung für Sponsoren, Merchandising und freie Produktionen. |
| 3D Motion | Räumliche Fotoanimation; auch innerhalb der anderen Modi verwendbar. |

Redaktioneller Anlass und visuelles Template bleiben unabhängig. Ein Event kann beispielsweise dynamisch, dokumentarisch oder als Collage dargestellt werden.

## 2. Produktionsworkflow (Block 2)

| ID | Anforderung |
| --- | --- |
| FLOW-01 | Einstieg wahlweise über Template oder Medienauswahl. |
| FLOW-02 | Quellen: einzelne Fotos, Fotoserien, echte Videoclips und Statistiken aus dem SG-Backend. |
| FLOW-03 | Drei automatisch generierte Entwürfe mit abspielbarer Vorschau (Anzahl in Block 5 festgelegt). |
| FLOW-04 | Upload-Reihenfolge als Standard; manuelle Sortierung möglich. Keine automatische Bildauswahl oder Aussortierung. |
| FLOW-05 | Gesamten Entwurf, einzelne Szene oder nur Animationen und Übergänge regenerieren. |
| FLOW-06 | Videolänge automatisch empfehlen, manuell anpassbar. |
| FLOW-07 | Projekte lokal im Browser zwischenspeichern. Kein Cloud-Projektkonto und keine geräteübergreifende Synchronisation gefordert. |
| FLOW-08 | MP4-Video und separates PNG-Cover exportieren. Keine automatische Caption oder Veröffentlichung gefordert. |
| FLOW-09 | Nutzung auf Desktop, Laptop, Tablet und Smartphone. |
| FLOW-10 | Story-first: vollflächige vertikale Darstellung; Standard 1080 × 1920, längere Formate erst nach Instagram-Kompatibilitätstest, individuelle Auflösungen möglich (Block 9). |

**Standardablauf:** Template oder Medien wählen → Material bzw. Daten hinzufügen → drei Entwürfe generieren → Vorschau vergleichen → bei Bedarf Szenen bearbeiten → Export prüfen → MP4 und Cover herunterladen → manuell in Instagram veröffentlichen und gegebenenfalls vertonen.

Die Entwurfserstellung soll keine drei vollständigen Videos encodieren müssen. Vorschauen und Export basieren auf derselben versionierten Szenenbeschreibung. Manuelle Bearbeitung ist optional; ein geeigneter Entwurf soll direkt exportierbar sein.

## 3. Medienmanagement (Block 3)

| ID | Anforderung |
| --- | --- |
| MEDIA-01 | Import per Betriebssystem-Dateiauswahl, Drag & Drop, ZIP-Datei und Zwischenablage. |
| MEDIA-02 | Bildformate JPEG/JPG, PNG, WebP, HEIC/HEIF. |
| MEDIA-03 | Videoformate MP4 und MOV. Container und konkrete enthaltene Codecs getrennt prüfen. |
| MEDIA-04 | Typische Projektgröße bis zu 30 Mediendateien; Performance-Ziel, keine zwingende harte Obergrenze. |
| MEDIA-05 | Intelligenter Bildzuschnitt anhand relevanter Motive, manuell korrigierbar; keine Identifizierung von Personen erforderlich. |
| MEDIA-06 | Vollbildzuschnitt, unscharfer Bildhintergrund, SG-Design-Hintergrund und Collage aus mehreren Bildern. |
| MEDIA-07 | Optionale Bildoptimierung pro Bild oder gesamtes Projekt: Helligkeit, Kontrast, Farbe, Schärfe. Originalmotiv unverändert lassen. |
| MEDIA-08 | Videoclips manuell kürzbar (Start- und Endpunkt). |
| MEDIA-09 | Originalton standardmäßig deaktiviert, gezielt aktivierbar. |
| MEDIA-10 | Mehrfachverwendung desselben Mediums zulässig. |
| MEDIA-11 | Optionale Mannschaftszuordnung und individueller Bildtext. |
| MEDIA-12 | Medienbibliothek ausschließlich projektbezogen; keine projektübergreifende Fotobibliothek. |
| MEDIA-13 | Querformatbilder, insbesondere Mannschaftsfotos, mit horizontalem Pan-/Swipe-Effekt inszenieren: links nach rechts oder umgekehrt. |

**Vorgeschlagene Umsetzung:** Nicht-destruktive Medienverarbeitung. Originaldatei bzw. lokales Medienobjekt bleibt unverändert; Zuschnitt, Transformationen, Farbkorrektur, Timing und Animation werden als Parameter gespeichert. Vorschau-Proxys, Thumbnails und Tiefenkarten sind abgeleitete lokale Artefakte. Ein Medium kann in mehreren Szenen und Entwürfen referenziert werden, ohne mehrfach gespeichert werden zu müssen.

Der Pan-Effekt ist eine Kamerafahrt über ein einzelnes Bild, kein Szenenübergang. Start-/Endposition, Richtung, Geschwindigkeit und optionaler Zoom sollen sinnvoll vorgeschlagen und korrigierbar sein. Bei Gruppenfotos bevorzugt vollständige Darstellung, Collage oder Pan statt unbedachtem Mittelzuschnitt. ZIP-Import und Decoder müssen fehlerhafte, übergroße oder nicht unterstützte Dateien kontrolliert behandeln; keine stillen Datenverluste.

## 4. Templates, Design und Branding (Block 4, ergänzt in Block 11)

### 4.1 Template-Familien

| ID | Template | Stil / primäre Anwendung | MVP |
| --- | --- | --- | --- |
| TPL-01 | Dynamic Sports | Schnelle Schnitte, dynamische Sportinszenierung | Ja |
| TPL-02 | Documentary | Authentisch, ruhig, dokumentarisch | Ja |
| TPL-03 | Editorial | Typografie, Porträts, redaktionelle Geschichten | Nein |
| TPL-04 | Photo Collage | Animierte Bildraster, mehrere Bilder pro Szene | Ja |
| TPL-05 | Data Motion | Animierte Statistiken und Datenvisualisierungen | Nein |
| TPL-06 | Cinematic Parallax | Räumliche Tiefenwirkung und virtuelle Kamera | Ja |
| TPL-07 | Product Showcase | Merchandising und Partnerprodukte | Nein |

SG Wrapped bleibt ein redaktioneller Anwendungsfall; ein eigenes Wrapped-Template wurde nicht ausgewählt. Umsetzung über Data Motion und andere vorhandene Templates.

### 4.2 Animationen und Übergänge

| ID | Verbindlicher Zielumfang |
| --- | --- |
| MOT-01 | Zoom In / Zoom Out |
| MOT-02 | Horizontale und vertikale Kamerafahrten (inkl. Mannschaftsfoto-Pan) |
| MOT-03 | 3D-Parallax |
| MOT-04 | Dezente Rotation |
| MOT-05 | Animierte Bildaufteilung / Split Screen |
| MOT-06 | Masken und animierte Bildfreistellungen |
| MOT-07 | Bewegungsunschärfe |
| MOT-08 | Variable Bewegungsgeschwindigkeit |
| TRN-01 | Harter Schnitt |
| TRN-02 | Überblendung |
| TRN-03 | Swipe / Slide |
| TRN-04 | Zoom-Übergang |
| TRN-05 | Grafische Wischblenden |
| TRN-06 | Motion-Blur-Übergang |

Keine verpflichtenden Flash-Effekte oder Match Cuts. Übergänge und Bewegung sollen sportlich und hochwertig wirken, ohne gewöhnlichen Diashow-Charakter oder unnötige Effekthäufung.

### 4.3 Corporate Design

| ID | Anforderung |
| --- | --- |
| DESIGN-01 | Optional: SG-Logo, SG-Farben, vorhandene SG-Schriftarten, Mannschaftsbezeichnungen, Sponsorenlogos, SG-Claim, Gegnerlogos. |
| DESIGN-02 | Intro und Outro jeweils optional pro Reel. Keine verpflichtende Logo-Animation am Anfang. |
| DESIGN-03 | Statische und animierte Texte frei kombinierbar. |
| DESIGN-04 | Erweiterte Szeneneinstellungen, kein vollständig freier Mehrspur-Editor erforderlich. |
| DESIGN-05 | Wiedererkennbarer Template-Stil mit variabler Inszenierung. |
| DESIGN-06 | Eigene Presets lokal speichern. Kein vollständiger Template-Authoring-Editor gefordert. |
| DESIGN-07 | Cover als ausgewählter Frame oder eigenständig gestaltetes Cover. |
| DESIGN-08 | Globale Bewegungsintensität einstellbar. Konkrete Animation und Richtung pro Szene änderbar. |
| DESIGN-09 | Edo als zusätzliche Schrift für Text-Overlays, weiße Füllung (#FFFFFF) mit schwarzer Kontur (#000000). Bereits im MVP. |

Edo-Konturstärke proportional zur Schriftgröße als vorgeschlagener Default; Lesbarkeit, Zeilenumbrüche, Safe Zones, reproduzierbare Textmetriken und Darstellung im finalen Video prüfen. Vor Einbindung der konkreten Edo-Fontdatei müssen Herkunft, kommerzielle Nutzung, Web-Einbettung, Selbsthosting, Weiterverteilung und gegebenenfalls Konvertierung in WOFF2 nachweislich erlaubt sein. Keine Fontdatei ohne passende Lizenz committen; Der Projektverantwortliche hat am 29.11.2026 die Edo-Rechteklärung bestätigt und die Nutzung ausdrücklich freigegeben. Original-TTF und vorhandene EULA beibehalten; keine Fontkonvertierung erforderlich. Bestehende SG-Assets und typografische Konfiguration als führende Quelle nutzen, statt Designwerte neu zu definieren.

**Vorgeschlagene Template-Architektur:** Layout-, Motion-, Transition-, Typography-, Branding- und Data-Registries. Templates sind versionierte Konfigurationen wiederverwendbarer Komponenten. Medien/Daten, Layout, Bewegung, Typografie und Branding sollen unabhängig bearbeitbar sein; eine Motion-Regenerierung verändert beispielsweise weder Texte noch Zuschnitte.

## 5. Editor, Timeline und Bedienung (Block 5)

| ID | Anforderung |
| --- | --- |
| EDIT-01 | Szenenbasierte Timeline statt klassischer Mehrspur-Timeline. |
| EDIT-02 | Szenen per Drag & Drop sortieren, hinzufügen, entfernen, duplizieren, Medium austauschen, sperren und vorübergehend deaktivieren. |
| EDIT-03 | Szenendauer, Ausschnitt/Zoom, Animation/Richtung, Übergang, Layout, Text/Typografie, Branding, Bildoptimierung, Position und Größe einzelner Elemente bearbeitbar. |
| EDIT-04 | Umschaltbar zwischen flexibler Gesamtlänge und konstanter Gesamtlänge mit Anpassung der übrigen Szenen. |
| EDIT-05 | Vorschau für gesamtes Reel und Einzelszene; freies Scrubbing. |
| EDIT-06 | Drei Entwürfe mit abspielbarer Vorschau vergleichen. |
| EDIT-07 | Undo/Redo einschließlich Änderungshistorie. |
| EDIT-08 | Regenerierung erhält manuelle Änderungen und gesperrte Szenen. |
| EDIT-09 | Mehrfachbearbeitung ausgewählter Szenen, etwa Dauer, Animation oder Farbkorrektur. |
| EDIT-10 | Identischer Funktionsumfang auf Mobilgeräten mit Touch-optimierter Oberfläche. |

**Architekturvorschlag:** Scene Manager, History Manager, Draft Engine, Preview Engine. Versionierte Änderungen und stabiler Seed sichern Reproduzierbarkeit. Manuelle Overrides werden explizit gespeichert. Medien nicht bei jeder Undo-Operation kopieren. Gesperrte Szenen dürfen bei automatischer Regenerierung weder entfernt noch umgebaut werden; explizite manuelle Änderungen bleiben möglich. Bei fixierter Gesamtlänge und unlösbaren Constraints keine heimliche Verletzung von Sperren oder Mindestdauern, sondern Konflikt anzeigen.

Desktop: Vorschau, Szeneninspektor und Timeline parallel. Mobil: angepasste Panels, Touch-Sortierung und dieselben Funktionen. Kein Anspruch auf identisches Layout oder identische Rendergeschwindigkeit auf jedem Gerät; konkrete Fallbacks erfordern Bestätigung.

## 6. Datenintegration (Block 6)

### 6.1 Fachlicher Umfang

| ID | Anforderung |
| --- | --- |
| DATA-01 | Datenebenen: gesamte SG, einzelne Mannschaften, Altersklassen/Mannschaftsgruppen, einzelne Spielerinnen und Spieler, einzelne Spiele, Gegner/historische Begegnungen, Wettbewerbe/Turniere. |
| DATA-02 | Formate: Wochenend-, Monats- und Saisonbilanzen; Meilensteine; Formkurven/Entwicklung; Tabellenentwicklung; Ranglisten/Torschützen; Mannschafts- und Gegnervergleiche; Spielverläufe; Derby-/Gegnerchecks; SG Wrapped/Saisonrückblicke. |
| DATA-03 | Visualisierungen: Count-up, Balkendiagramm, Bar Chart Race, Linien-/Formkurve, Kreis-/Ringdiagramm, animierte Tabelle, chronologische Ereignisse/Torverläufe, Ergebnisanzeige, Statistik-Kacheln. |
| DATA-04 | Zeiträume: Spieltagswochenende, Kalenderwoche, Kalendermonat, Quartal, Kalenderjahr, Saison, freier Zeitraum, letzte X Spiele. |
| DATA-05 | Automatische Themenvorschläge und manuelle Themenauswahl. |
| DATA-06 | Beim Öffnen des Generators automatisch die verfügbaren Backend-Exporte aktualisieren; offline letzten gültigen Stand anzeigen. |
| DATA-07 | Standard nur Ligaspiele; optional inklusive Turniere oder ausschließlich Turniere. Tabellenstände bleiben ligabezogen. |
| DATA-08 | Reine Daten-Reels und Kombination mit Fotos/Videos. |
| DATA-09 | Manuelle Statistiken ergänzen und importierte Werte ausdrücklich überschreiben; keine Veränderung des Backends. |
| DATA-10 | Mannschaftsbezogene Jugenddaten wie Ergebnisse, Tabellen, Mannschaftsbilanzen, Gegnervergleiche und verifizierte Torverläufe dürfen regulär für Daten-Reels genutzt werden, sofern der Torverlauf ausschließlich Spielzeit und Zwischenstände enthält. Individuelle Jugendstatistiken sowie Spieler-, Torschützen- und Aufstellungsdaten bleiben ausgeschlossen bzw. nur nach bewusster redaktioneller Freigabe und bei vorliegenden rechtlichen Voraussetzungen zulässig. |
| DATA-11 | Datenstand pro Projekt einfrieren; gespeicherte Entwürfe nicht unbemerkt aktualisieren. |
| DATA-12 | Themenvorschläge anzeigen; Entwurf erst nach manueller Auswahl, Veröffentlichung immer manuell. |
| DATA-13 | Sportliche Relevanz und ausgewogene Mannschaftsrotation für redaktionelle Vorschläge berücksichtigen. |
| DATA-14 | Standardworkflow für ein einzelnes Ergebnis-Reel: Zeitraum und Mannschaft wählen → konkretes Spiel aus allen passenden Ergebnissen wählen → Ergebnis-Count-up wählen → Dauer in Sekunden festlegen → Szene hinzufügen. Das technisch notwendige Einfrieren des Datenstands erfolgt automatisch pro Szene und ist kein redaktioneller Arbeitsschritt. Sichtbare Dauerangaben im normalen Datenworkflow erfolgen in Sekunden, nicht in Frames. |
| DATA-15 | Redaktionelle Empfehlungen müssen vor der Übernahme eine editierbare Szenendauer in Sekunden anbieten und danach im normalen Szeneneditor weiterhin zeitlich bearbeitbar sein. Bei Storys mit Gegnerbezug werden vorhandene lokale Vereinslogos standardmäßig in das Reel-Design eingebunden. Spielverläufe priorisieren lesbare Haltezeiten für echte Schlüsselmomente (z. B. maximaler Rückstand, Führungswechsel, Halbzeit, Endstand) und blenden technische Validierungs-/Provenienztexte aus der redaktionellen Darstellung aus. |

Zuschauerstatistiken sind nicht Bestandteil des vereinbarten Zielumfangs. Keine generative KI zur Story-Erkennung erforderlich.

### 6.2 Bestehende Dateninfrastruktur

- Private führende Pipeline: `hannesmodes-sghnms/sghnms_handball_data`.
- Bestehender Verbraucher: `hannesmodes-sghnms/sghnms_analytics`, veröffentlichte Daten unter `data/`.
- Weiterer Verbraucher: `hannesmodes-sghnms/sghnms_Widget`, insbesondere `standings.json`.
- Bestehende Datenverarbeitung und Qualitätsregeln wiederverwenden, keine zweite unabhängige Handball-Statistik-Engine aufbauen.

Laut der im Rahmen der Discovery eingesehenen Backend-README gibt es folgende öffentliche Exportverträge (genaue Schemata und Freigabeumfang vor Integration prüfen):

| Export | Verwendung |
| --- | --- |
| `overview.json` | SG-Gesamtbilanz und Gruppenstatistiken |
| `teams.json` | Teams, Mannschaftszuordnung und Metadaten |
| `matches.json` | Ergebnisse, Gegnerbilanzen, Meilensteine |
| `upcoming-matches.json` | Bevorstehende Begegnungen |
| `standings.json` | Tabellen und historische Platzierungen |
| `team-analytics.json` | Team- und Leistungsstatistiken |
| `players.json` | Individuelle Statistiken |
| `player-scoring-history.json` | Individuelle sportliche Entwicklung |
| `match-analytics/index.json`, `match-analytics/<match-id>.json` | Spielverläufe und Ereignisse |
| `coverage.json`, `quality.json` | Datenabdeckung und Qualitätsprüfung |

Bestehende Exporte nutzen und bei Bedarf über die vorhandene Publication Pipeline gezielt erweitern. Keine Tokens, Zugangsdaten, privaten Rohdaten oder privaten API-Antworten in öffentliche Dateien übernehmen. Eine Freigabe im UI ist keine technische Zugriffsbeschränkung auf einer öffentlich erreichbaren Pages-Anwendung. Für personenbezogene, nicht zur Veröffentlichung freigegebene Daten ist vor Umsetzung ein sicherer, lokaler oder tatsächlich zugriffsgeschützter Weg festzulegen; solche Daten dürfen nicht durch den öffentlichen Export neu zugänglich werden.

### 6.3 Datenqualität und Reproduzierbarkeit

- Offizielles Endergebnis als maßgebliche Ergebnisquelle verwenden.
- Fehlerhafte Ereignisdaten (insbesondere Abweichung Ereignisscore zu Endergebnis) nicht für Torverläufe, Torserien oder andere ereignisbasierte Aussagen nutzen. Offizielle Ergebnisse können trotzdem in Ergebnisstatistiken eingehen.
- Fehlende Detaildaten nicht als Nullwerte interpretieren. Ausfälle des Upstreams nicht als gültige leere Daten behandeln. Letzten gültigen Stand mit Zeitstempel erhalten.
- Bestehende lokale Wall-Clock-Zeitsemantik des Backends beachten (handball.net-Zeitwerte nicht blind als UTC umrechnen); Zeitzone Europe/Berlin.
- Pro Reel Quellen, Zeitstempel, Datenumfang, Filter, Berechnungs-/Schemaversion, Originalwert, manuelle Überschreibung und Qualitätsstatus dokumentieren. Daten-Snapshot im Projekt einfrieren.
- Zeitraumspezifische Aggregationen auf konsistenten Exportverträgen und den etablierten Wettbewerbsregeln aufbauen. Fehlende Historie nicht erfinden.

### 6.4 Story Engine

Regelbasierte redaktionelle Vorschläge, z. B. erster Saisonsieg, Tor-Meilensteine, Ende einer Niederlagenserie, Siege gegen Tabellenführer, Siegesserien, Tabellenplatzveränderungen, Derby/Gegnerbilanz, Aufholjagd und Monats-/Jahres-/Saisonrückblick. Regeln müssen fachlich überprüfbar sein; bei unzureichender Datenbasis keine unbelegte Geschichte erzeugen.

Vorgeschlagene lokale Themenhistorie für eine ausgewogene Berichterstattung über alle Mannschaften. Nicht ausschließlich Tabellenführer, große Siege oder Top-Torschützen priorisieren. Die Redaktion entscheidet über Auswahl, Entwurf und Veröffentlichung.

**Architekturvorschlag:** Freigegebene Backend-Exporte → Reel Data Adapter (Validierung, Filter, Datenstand, erforderliche Aggregationen) → Data Explorer und Story Engine → Data Motion Registry → gemeinsame Szenen-/Rendering-Engine.

## 7. 3D-Parallax und räumliche Fotoanimation (Block 7)

Cinematic Parallax ist Teil des MVP. Räumliche Effekte sind außerdem als optionale Komponenten anderer Templates vorgesehen. Keine generative Rekonstruktion verdeckter Bildbereiche, keine künstliche Bewegung der abgebildeten Personen oder sportlichen Handlung.

| ID | Anforderung |
| --- | --- |
| DEPTH-01 | Motive: Porträts, Actionfotos, Mannschaftsfotos, Sporthallen/Veranstaltungen, Trikots/Merchandise. |
| DEPTH-02 | Kamerabewegungen: leichter Orbit, Dolly In/Out, horizontaler Slide, vertikaler Crane, kombinierte Bewegungen. |
| DEPTH-03 | Automatische Eignungsvorschläge, aber Anwendung ausschließlich nach manueller Aktivierung. |
| DEPTH-04 | Fokuspunkt, Tiefenwirkung, Kamerarichtung und Bewegungsradius manuell korrigierbar. |
| DEPTH-05 | Szenendauer automatisch empfehlen, manuell anpassen. |
| DEPTH-06 | Originalmotiv schützen, Kamerabewegungen begrenzen; Authentizität hat Vorrang vor Stärke des Effekts. |
| DEPTH-07 | Berechnungsqualität geräteabhängig anpassen. |
| DEPTH-08 | Bei ungeeignetem Motiv oder Gerät 2D-Alternative anbieten und manuell bestätigen lassen. |
| DEPTH-09 | Modell erst bei Nutzung von 3D-Parallax laden; für Offlinebetrieb vorher verfügbar machen. |
| DEPTH-10 | Tiefenkarten lokal pro Projekt speichern; keine Neuberechnung bei bloßen Änderungen der Kamerafahrt. |
| DEPTH-11 | Tiefenkarten optional im Editor anzeigen. |

Manuelle Pixelbearbeitung der Vordergrundmaske wurde nicht ausgewählt. Automatische Masken und animierte Freistellungen bleiben Bestandteil des Designumfangs.

**Technische Kandidaten (nicht entschieden):** lokale Tiefenschätzung via Depth Anything V2 Small / Transformers.js / ONNX Runtime, WebGPU oder WASM, Three.js/WebGL für Layer- oder Depth-Parallax. Modellgewichte und Runtime versioniert selbst hosten, nur nach Lizenz- und Größenprüfung. Tiefenkarte ist eine relative Schätzung, keine vollständige 3D-Rekonstruktion. Neu sichtbare, ursprünglich verdeckte Bereiche lassen sich ohne generative Rekonstruktion nicht authentisch wiederherstellen. Effekt begrenzen, Bildbereich maskieren bzw. zuschneiden oder nach Bestätigung auf 2D ausweichen.

PoC mit echten Handballmotiven besonders auf Überlappungen, Gliedmaßen, Bälle, Tornetze und Gruppenfotos prüfen. Keine Qualitätsgarantie allein aufgrund erfolgreicher Modellinferenz. Tiefenberechnung und Vorschau geräteabhängig benchmarken. Kein externes Bild- oder Video-KI-API.

## 8. Audio und Musik (Block 8)

| ID | Anforderung |
| --- | --- |
| AUDIO-01 | Keine Musikbibliothek, weder integriert noch über externe Musik-APIs. |
| AUDIO-02 | Kein Upload, kein Import und keine Einfügefunktion für eigenständige Audiodateien. |
| AUDIO-03 | Musik ausschließlich nachträglich außerhalb des Generators, insbesondere in Instagram, hinzufügen. |
| AUDIO-04 | Standardexport ohne Ton; Originalton vorhandener Videoclips auf Wunsch pro Szene aktivieren. |
| AUDIO-05 | Getrennte Lautstärkeregelung und Ducking, soweit bei Originalton und optionalen Soundeffekten sinnvoll. Kein Hintergrundmusik-Mixer. |
| AUDIO-06 | Fade-in/Fade-out automatisch mit manueller Anpassung für unterstützte Audiospuren. |
| AUDIO-07 | Optionale manuelle Soundeffekte; keine Upload-Funktion dafür. |
| AUDIO-08 | Keine integrierte Musiklizenzverwaltung, keine automatische Beat-Synchronisation. |

Die Antworten „Musikauswahl manuell“ und „Startposition manuell“ werden wegen des ausdrücklich ausgeschlossenen Musikimports und der ausgeschlossenen Bibliothek als außerhalb des Generators liegend verstanden. Kein Musik-Trim-Editor. Vorgeschlagene Soundeffekt-Implementierung: nur eigene synthetisierte oder nachweislich für die Nutzung und Weiterverteilung freigegebene fest bereitgestellte Effekte. Automatisches Ducking kann z. B. Effekte bei aktivem Originalton absenken; ansonsten entfällt es mangels Musikspur. Details im ADR festhalten. Der Originalton kann geschützte Hallenmusik enthalten und bleibt daher standardmäßig aus. Rechtlich geeignete Instagram-Musik bleibt Verantwortung der Redaktion, besonders bei kommerziellen Inhalten.

## 9. Rendering und Export (Block 9)

| ID | Anforderung |
| --- | --- |
| EXP-01 | Standard 1080 × 1920 px, 9:16 Story/Reel Full HD. |
| EXP-02 | Längere Smartphone-Vollbildformate erst nach erfolgreichem Instagram-Kompatibilitätstest; frei definierbare Auflösung. |
| EXP-03 | 30 FPS als verbindliche Framerate; 60 FPS nicht gefordert. |
| EXP-04 | MP4 mit H.265/HEVC als bevorzugtem Standard-Codec. H.264/AVC nur als vorgeschlagener bestätigungspflichtiger Fallback. |
| EXP-05 | Qualitätsprofile kompakt, Standard, hohe Qualität. |
| EXP-06 | Maximale Videolänge 90 Sekunden. |
| EXP-07 | Ziel: 15-Sekunden-Standard-Reel in maximal 120 Sekunden rendern. Referenzgerät und Testfall in Phase 0 konkret festlegen. |
| EXP-08 | Vorschauqualität automatisch an Geräteleistung anpassen; Exportqualität davon unabhängig. |
| EXP-09 | Wenn gewünschte Exportparameter technisch nicht unterstützt werden, Alternativen anzeigen und erst nach Bestätigung anwenden. |
| EXP-10 | Fortschritt in Prozent, geschätzte verbleibende Zeit, kontrollierter Renderabbruch. Pause/Resume nicht gefordert. |
| EXP-11 | Separates PNG-Cover in gleicher Auflösung wie Reel, mit visuellen Feed-/Profil-Safe-Zones; Frame oder gestaltetes Cover. |
| EXP-12 | Automatische Dateinamen mit manueller Anpassung, z. B. `sghnms-reel-dynamic-sports-2026-11-29.mp4`. |
| EXP-13 | MP4 und PNG getrennt oder zusammen als ZIP herunterladen; mobiles Teilen optional bei Browserunterstützung. |
| EXP-14 | Technische Prüfung von Auflösung, Codec, Dauer und Integrität; visuelle Warnhinweise bei fehlenden Medien, zu geringer Auflösung, Textüberläufen und Safe-Zone-Verletzungen. |
| EXP-15 | Keine technischen Wasserzeichen. Optionales SG-Branding bleibt möglich. |

### 9.1 Codec- und Qualitätsstrategie

H.265 ist bevorzugter Default, aber keine Annahme universeller Browser-/Hardware-Unterstützung. Vor dem Export konkrete Konfiguration prüfen und möglichst kurzen echten Test-Encode/Decode vorsehen. MP4 als tatsächliches Containerformat prüfen; niemals WebM nur in `.mp4` umbenennen. Bei nicht unterstütztem HEVC explizit AVC oder geeignete andere Parameter anbieten, niemals still umstellen. Wenn kein funktionsfähiger MP4-Pfad vorhanden ist, klare Fehlermeldung. H.265 ist kein patentfreier Codec; keine eigenen Software-Encoder mit unklarer Lizenz ausliefern. Vorhandene Browser-/System-Encoder bevorzugen.

Vorgeschlagene Startwerte für Full-HD-Benchmarks (keine verifizierten Qualitätsäquivalente):

| Profil | HEVC | AVC |
| --- | ---: | ---: |
| Kompakt | 2,5 Mbit/s | 4 Mbit/s |
| Standard | 5 Mbit/s | 8 Mbit/s |
| Hohe Qualität | 8 Mbit/s | 12 Mbit/s |

Zielbitrate, tatsächliche Größe, sichtbare Qualität, Geschwindigkeit und Instagram-Rekompression praktisch vergleichen. Bei Audiowiedergabe einen kompatiblen Audio-Codec (Kandidat AAC) validieren. Farbraum, Orientierung, Zeitstempel, Framerate, Track-Längen und Instagram-Kompatibilität prüfen. Längere Formate nicht allein wegen Smartphone-Displaymaßen als Instagram-tauglich deklarieren; tatsächlichen Upload und Darstellung testen.

### 9.2 Rendering-Prinzip

- Live-Vorschau ohne vollständiges Encoding; Einzelbild/Scrubbing und finaler Export verwenden dieselbe Szenenlogik und Timeline.
- Frames deterministisch nach Zeitindex rendern und fortlaufend encodieren, Backpressure berücksichtigen, Frames/Ressourcen freigeben. Nicht das komplette Video als unkomprimierte Frame-Sammlung im RAM halten.
- Rendering, Encoding, Container-Muxing, Audio-Mixing und Exportprüfung als getrennte Komponenten.
- Hintergrundthreads/Worker und Hardwarebeschleunigung nutzen, soweit verfügbar und durch PoC validiert. Kein Server-Rendering und keine externen Uploads als versteckter Fallback.
- Ausgabeprofile responsiv aus dem Szenenmodell erzeugen, nicht ausschließlich durch nachträglichen Zuschnitt. Safe-Zone-Overlays sind Vorschauhilfen, keine eingebrannten Markierungen. Instagram-UI und Zuschnittbereiche können sich verändern.
- Lokale Diagnose enthält tatsächlich benutzten Codec, Auflösung, Bitrate, Dauer, Renderzeit und Fehlerstatus; keine Medieninhalte oder personenbezogenen Daten.

## 10. Repository, Integration, PWA und Betrieb (Block 10)

### 10.1 Bestehende Umgebung

- Repository: https://github.com/hannesmodes-sghnms/sghnms_Grafikgenerator
- Live-URL: https://hannesmodes-sghnms.github.io/sghnms_Grafikgenerator/
- Bestehender Name laut README: SGHNMS Social Generator.
- Laut während der Discovery gelesener README/package.json: statische GitHub Pages Anwendung, Node.js >=20 für Build-Skripte, JavaScript, `html2canvas` für clientseitigen PNG-Export, bestehende Modi für Spieltag, Ergebnisse, Einzelspiel, Einzelergebnis, Inklusionsspieltag und Inklusionsergebnisse; vorhandene Logos, Schriften, Team-/Hallen-Mappings und statische Daten.
- Produktion aus `main`, laut eingesehener Dokumentation Pages-Workflow `.github/workflows/deploy-pages.yml`, statischer Build nach `dist/`, Datenaktualisierung und QA im bestehenden Workflow. Vor Implementierung aktuellen Repository-Stand erneut prüfen; keine Annahme, dass die damaligen Dateien unverändert sind.

### 10.2 Verbindliche Betriebsanforderungen

| ID | Anforderung |
| --- | --- |
| OPS-01 | Gleiches Repository, gleiche GitHub Pages URL, gemeinsame Navigation. Grafikgenerator ist und bleibt der Default-Tab; Reelgenerator zusätzlicher Tab. |
| OPS-02 | Schrittweises Auslagern tatsächlich gemeinsamer Komponenten. Kein vollständiger Rewrite des Grafikgenerators. Bestehende Grafikfunktionen und Exportdesign bleiben stabil. |
| OPS-03 | Kurzlebige Feature- und Spike-Branches mit Pull Requests gegen `main`. Keine separate Preview-Website, kein zweites Repository und kein verpflichtender dauerhafter Preview-Branch. Vor öffentlicher Freigabe ist der Reel-Tab ausschließlich bei `?reel=true` sichtbar; der Grafikgenerator bleibt Standard und unverändert. Kein ungeprüfter direkter Push. |
| OPS-04 | Bibliotheken, Assets und Modelle versioniert selbst hosten. Keine laufzeitkritische CDN-Abhängigkeit; Lizenz und GitHub-/Pages-Größenlimits prüfen. |
| OPS-05 | Bestehende freigegebene Backend-Exporte nutzen, gezielt erweitern falls notwendig. |
| OPS-06 | Vollständig offlinefähige, installierbare PWA nach erstmaliger Bereitstellung erforderlicher Ressourcen. |
| OPS-07 | Projektliste, Speicherübersicht und gezieltes Löschen. Keine automatische Löschung alter Projekte vereinbart. |
| OPS-08 | Unit-, Integrations-, visuelle Regressions-, Cross-Browser-, reale mobile Geräte- und automatisierte Exporttests. |
| OPS-09 | Lokale Diagnose und exportierbare Fehlerberichte; kein zentrales Tracking. |
| OPS-10 | Updates automatisch beim Neuladen, mit konsistent versionierten Assets. Laufende Produktion/Rendering nicht durch Updates unterbrechen. |
| OPS-11 | README, technische Architektur, AGENTS.md, Template-Entwicklung, Bedienungsanleitung und ADR pflegen. |
| OPS-12 | Öffentlich erreichbare Anwendung, ausschließlich lokale Projekte/Medien. Kein Login oder Backend für private Medien vorgesehen. |

### 10.3 Vorgeschlagene Modulstruktur

```text
sghnms_Grafikgenerator/
  public/
    index.html                # Grafikgenerator als Default, gemeinsame Navigation
    assets/                   # vorhandene SG-Assets
    data/                     # freigegebene Daten
    shared/                   # Branding, Konfiguration, Datenadapter, UI
    reels/
      index.html              # optionaler direkter Einstieg
      editor/
      engine/                 # scenes, rendering, encoding, audio
      templates/
      effects/
      parallax/
      media/
      storage/
      analytics/
      export/
  scripts/
  tests/                      # graphics, reels, integration
  docs/reelgenerator/
  .github/workflows/
  AGENTS.md
  README.md
```

Exakte Pfade nach Bestandsanalyse und PoC festlegen. Grafikgenerator darf keine Reel-Bundles, CSS, Modelle, Worker oder Reel-Daten laden, solange der zusätzliche Tab nicht genutzt wird; der Tab ist vor Freigabe ausschließlich bei `?reel=true` sichtbar. Die Query ist ein UI-Feature-Flag, keine Zugriffsbeschränkung. Getrennte Module, abgestimmte gemeinsame Design-/Daten-Komponenten und Regressionsschutz. Bestehende URL und direkte Verlinkungen erhalten. Statische Pages-Ausgabe muss alle erforderlichen Dateien korrekt paketieren; kein Rendering in GitHub Actions pro Reel.

### 10.4 Offline- und Speicherarchitektur

Vorgeschlagene Komponenten: Service Worker, Web App Manifest, Cache Storage, IndexedDB, Storage Manager, Version Manager und Diagnostic Manager.

- Installierbare PWA, vollständige lokale Produktion nach Bereitstellung der erforderlichen App-, Medien-, Font-, Modell- und Encoder-Ressourcen; keine externe Verbindung für Rendering voraussetzen.
- Tiefenmodell lazy load bei erster Nutzung gemäß Block 7. Offline-Bereitschaft transparent anzeigen; erforderliche Modelle/Ressourcen müssen vor Offline-Einsatz heruntergeladen worden sein. Datenaktualisierung und App-Updates benötigen Verbindung, eingefrorene Projekte nicht.
- Lokale Projekte, Medien, Tiefenkarten, Presets, Historie und Daten-Snapshots speichern; Quoten und mögliche browserseitige Speicherbereinigung beachten. Browser-Speicher ist kein garantiert dauerhaftes Backup. Bei Speicherengpässen warnen und kontrollierte Löschung anbieten, nicht still löschen.
- Löschung eines Projekts entfernt auch nicht mehr benötigte projektbezogene Medien, Proxys und Tiefenkarten. Gemeinsame Ressourcen nicht unbeabsichtigt löschen.
- Versionierte Caches und rückwärtskompatible Projektmigrationen; keine Mischung inkompatibler Asset-Versionen. Updates bei Neuladen, erst nach Sicherung der laufenden Bearbeitung. Caches des Grafikgenerators und anderer Pages-Projekte nicht unbeabsichtigt übernehmen oder löschen.
- Lokale Diagnose ohne Medien, Dateinamen mit personenbezogenen Informationen, Zugangsdaten oder Jugenddaten; Fehlerbericht bewusst exportieren.
- Öffentliche Anwendung bedeutet nicht öffentliche Projekte. Keine Fotos, Videos, Projektinhalte oder privaten Rohdaten in Repository, CI-Artefakte, Logs oder externe Dienste schreiben.

## 11. MVP, Entwicklungsplanung und Abnahme (Block 11)

### 11.1 Entwicklung und Freigaben

| ID | Entscheidung |
| --- | --- |
| PLAN-01 | MVP: Dynamic Sports, Documentary, Photo Collage und Cinematic Parallax. Edo-Text-Overlays im MVP. |
| PLAN-02 | Vorgeschlagene Phasenreihenfolge übernehmen, jedoch Cinematic Parallax in die MVP-Phase vorziehen; spätere 3D-Phase vervollständigt den restlichen Funktionsumfang. |
| PLAN-03 | Schrittweise produktive Freigabe abgeschlossener Module. |
| PLAN-04 | Verbindlicher PoC vor Implementierung der eigentlichen Anwendung; keine endgültige Framework-Entscheidung allein aus Dokumentation. |
| PLAN-05 | Eigenständige Entwicklung innerhalb freigegebener Phasen. Beginn weiterer Phasen bleibt eine gesonderte Freigabe. |
| PLAN-06 | Automatische PR-Freigabe nach erfolgreicher QA, soweit technisch eingerichtet. Erforderliche manuelle Geräte-/visuelle Prüfungen sind als QA-Gates zu berücksichtigen. |
| PLAN-07 | Gesamtspezifikation vor Entwicklungsbeginn im Repository hinterlegen. |
| PLAN-08 | Reale SG-Medien für lokale visuelle Abnahme, ausschließlich öffentlich freigegebenes oder geeignet lizenziertes Testmaterial in CI und Repository. |

Automatische PR-Freigabe bedeutet nicht, Tests zu überspringen, Branch-Protection zu umgehen oder fehlende Prüfungen als erfolgreich zu markieren. Aktuelle GitHub-Einstellungen und tatsächliche Auto-Merge-Möglichkeit prüfen und ggf. bewusst einrichten. Die technische Validierung in Phase 0 ist verpflichtend; keine implizite Freigabe weiterer Phasen allein durch Merge eines Dokumentations-PR.

### 11.2 Roadmap

| Phase | Inhalt | Ergebnis / Gate |
| --- | --- | --- |
| 0 – Proof of Concept | Frameworkvergleich; MP4 mit HEVC/AVC; echtes mobiles Encoding/Decoding; HEIC/MOV; Smart Crop; einfache Datenanimation; 3D-Parallax; Offline/Speicher; Instagram-Test; Lizenzen inklusive Edo. | Dokumentierte, nachvollziehbare Technologieauswahl, unterstützte Plattformen und Fallbacks. Vor produktiver Implementierung Freigabe. |
| 1 – Application Foundation | Zusätzlicher Tab, Grafikgenerator Default; gemeinsame Assets; versioniertes Szenenmodell; Medienimport und Speicherung; PWA; CI/Tests; Export-Grundlage. | Stabile Basis, keine Grafikregression. |
| 2 – Media to Reel & 3D Motion (MVP) | Vier Templates inkl. funktionierendem Cinematic Parallax; drei Entwürfe; Szeneneditor und Vorschau; Smart Crop; Pan/Zoom/Rotation; Collage, Basisübergänge; Video/Originalton; Edo-Overlay; MP4/PNG; lokale Projekte. | Erste produktiv nutzbare Version. 3D darf nicht ausschließlich als Platzhalter oder 2D-Ersatz ausgeliefert werden. |
| 3 – Advanced Editor & Creative Reel | Editorial, Product Showcase; erweiterte Masken, Typografie, Bearbeitung, vollständige Änderungshistorie, eigene Presets, Mehrfachbearbeitung, Regenerierung. | Kreativer Vollumfang und effizienter Editor. |
| 4 – Data to Reel | Data Motion, Adapter, Datenvisualisierungen, Data Explorer, Story Engine, Mannschaftsrotation, Freigaben, SG Wrapped. | Datengetriebene Produktion mit allen vereinbarten Formaten. |
| 5 – 3D Motion Erweiterungen | Vervollständigung der in Block 7 vereinbarten Bewegungen, Korrekturen, Vorschläge und geräteabhängigen Optimierung, soweit nicht bereits im MVP erledigt. | Vollständiger 3D-Zielumfang. |
| 6 – Final QA & Production Hardening | Belastungs-/90-Sekunden-Tests, Cross-Browser, reale Geräte, Offline/Updates, Instagram, Grafikregression, Performance und Dokumentation. | Abnahme des vollständigen Zielumfangs. |

QA läuft in jeder Phase, nicht erst in Phase 6. Die Zuordnung einzelner Detailfunktionen zu MVP oder späterer Phase ist in der Discovery teilweise nur als Roadmap beschrieben; konkret in Phase 0 in einen nach IDs nachvollziehbaren Backlog auflösen. Das MVP muss tatsächlich nutzbar und exportfähig sein, auch wenn fortgeschrittene Editor-, Daten- und 3D-Funktionen später ergänzt werden.

### 11.3 Verbindliche Plattform-Testmatrix

- macOS – Chrome
- macOS – Safari
- Windows – Chrome / Edge (beide prüfen)
- Desktop – Firefox
- iPhone – Safari
- iPad – Safari
- Android – Chrome

Browser-Versionen, Betriebssysteme, Gerätemodelle und Hardwarefähigkeiten in Testprotokollen festhalten. Browser-Emulation ersetzt keine Tests physischer Geräte, GPU-Funktionen oder Hardware-Encoder. Nicht unterstützte Konfigurationen transparent behandeln, akzeptierte Fallbacks gesondert dokumentieren. Wenn Kernanforderungen wie mobiler MP4-Export nicht erfüllbar sind, Phase 0 nicht als erfolgreich abschließen; Alternativen zur Entscheidung vorlegen.

### 11.4 Verbindliche Abnahmekriterien

| ID | Kriterium | Vorgeschlagener Nachweis |
| --- | --- | --- |
| ACC-01 | Standard-Reel in 2–5 Minuten aktiver Arbeitszeit | Repräsentativen Workflow vom vorhandenen Material bis Exportstart messen, getrennt von Renderzeit. |
| ACC-02 | 15-Sekunden-Reel innerhalb 120 Sekunden rendern | Definiertes Referenzprojekt/-gerät, Full HD, 30 FPS, Standardprofil; Codec und separat gemessene Modellvorbereitung protokollieren. |
| ACC-03 | Vollständiger Funktionsumfang auf Desktop und Smartphone | Funktionale Testmatrix inkl. Touch, Storage und realen Geräten; nur bestätigte technische Fallbacks. |
| ACC-04 | Visuell hochwertige Reels ohne gewöhnlichen Diashow-Charakter | Manuelle visuelle Abnahme anhand realer SG-Motive für die jeweiligen Templates; Bewegungen, Typografie, Zuschnitte, Artefakte, Timing bewerten. |
| ACC-05 | Vollständige Offline-Produktion nach Bereitstellung aller Komponenten | Netzwerk deaktivieren, PWA öffnen, Projekt bearbeiten, Vorschau/Parallax, MP4/PNG exportieren, erneut öffnen. |
| ACC-06 | Keine Übertragung lokaler Medien an externe Dienste | Netzwerkprüfung beim Import, Editieren, Inferenz und Export, Prüfung von Logs/CI-Artefakten. |
| ACC-07 | Keine funktionalen Regressionen im Grafikgenerator | Bestehende Grafikmodi, Daten-/Logo-Mappings, PNG/ZIP, Layouts und Navigation auf Desktop/Mobil testen. |
| ACC-08 | Keine zusätzlichen laufenden Kosten | Architektur-/Betriebsprüfung: keine verpflichtenden Paid APIs, Rendering-Server oder externen Abos. Vorhandene GitHub-Limits beachten. |
| ACC-09 | Erfolgreicher Instagram-Upload als Reel und Story | Reale Testuploads mit HEVC/AVC und 1080 × 1920, Darstellung, Ton, Cover/Safe-Zones prüfen; Sonderformate einzeln freigeben. |
| ACC-10 | Reproduzierbare Exporte gespeicherter Projekte | Projekt erneut öffnen, gleiche Medien, eingefrorene Daten, Scene Schema, Seed und Versionen; Szenen/Timing/visuelle Darstellung vergleichen. |

Reproduzierbarkeit bedeutet in erster Linie inhaltlich und visuell gleichwertige Exporte bei gleichen Projektparametern. Byte-identische MP4-Dateien über unterschiedliche Hardware-Encoder oder Browser hinweg sind nicht vorauszusetzen; wenn erforderlich, müsste das gesondert definiert und geprüft werden.

## 12. Technische Evaluierung – offene Entscheidungen und PoC

### 12.1 Technologiekandidaten

| Kandidat | Zu prüfende Rolle |
| --- | --- |
| Mediabunny | Browserbasierte Mediendatei-Verarbeitung, Encoding, Decoding und MP4-Muxing |
| WebCodecs | Native Video-/Audio-Encoder und Decoder; Hardwarebeschleunigung, sofern vorhanden |
| Canvas 2D / WebGL | Layouts, Typografie, Compositing und Animationen |
| Three.js | Räumliche Kamerabewegungen und Depth-/Layer-Parallax |
| Transformers.js / ONNX Runtime / Depth Anything V2 Small | Lokale Tiefenschätzung; WebGPU/WASM und Speicherbedarf |
| HyperFrames | Vergleichskandidat für programmatische Video-Templates und Rendering; keine serverseitige CLI auf GitHub Pages voraussetzen |
| Remotion | Vergleichskandidat für Motion Graphics und datengetriebene Templates; Lizenzbedingungen für konkreten Einsatz prüfen |
| FFmpeg WASM | Möglicher begrenzter Fallback für Konvertierung; Performance, Lizenz und nötige Browser-Isolation prüfen |

Die Bibliotheken sind keine verpflichtenden Abhängigkeiten. Keine unnötige Kombination mehrerer konkurrierender Frameworks. Kandidaten vor Auswahl auf aktuelle Versionen, Lizenz (inkl. Modellgewichten und Codec-Komponenten), Browser-Kompatibilität, Wartbarkeit, offlinefähiges Selbsthosting, Bundlegröße und tatsächliche Leistung prüfen. GitHub Pages erlaubt keine eigene serverseitige Rendering-Runtime; erforderliche Header/Browser-Isolation nicht voraussetzen. Falls das gewählte Framework nur mit Server oder kostenpflichtigem Dienst funktioniert, ist es für die produktive Zielarchitektur nicht geeignet, sofern der Projektverantwortliche die Vorgaben nicht ausdrücklich ändert.

### 12.2 Benchmark und Entscheidungsgates

Vorgeschlagenes identisches Vergleichsprojekt: 12 Fotos (Hoch-/Querformat und Gruppenbild), zwei echte Videoclips, 30 Sekunden, Full HD bei 30 FPS, mehrere Übergänge, animierte Collage, Pan, Smart Crop, Parallax, Statistik, Typografie (inkl. Edo nach Lizenzklärung) und SG-Branding. Zusätzlich ein 15-Sekunden-Referenzprojekt für ACC-02 sowie Belastungstests mit 30 Mediendateien und 90 Sekunden.

Zu messen: tatsächliche Renderzeit, Modell-Initialisierung und Inferenzzeit getrennt, Speicherbedarf bzw. Browserabstürze, Vorschau-Flüssigkeit, Codec-Unterstützung, Ausgabequalität, Dateigröße, Audio-/Videosynchronität, Offline-Fähigkeit, Wiederholbarkeit und Exportstabilität. Messmethodik, Gerät, Browser, Versionen, Testmedien und Ergebnis dokumentieren. CI-Tests und manuelle reale Gerätetests getrennt ausweisen.

| Gate | Offener Prüfpunkt | Bedingung für Freigabe |
| --- | --- | --- |
| POC-01 | Clientseitiger MP4-Export | HEVC bevorzugt; kompatibler bestätigungspflichtiger AVC-Pfad; echte Exporte auf vereinbarten Plattformen. |
| POC-02 | Medienformate und Smart Crop | HEIC/HEIF, MP4/MOV mit konkreten Codecs sowie Orientierung, Zuschnitte und Gruppenbilder erfolgreich prüfen. |
| POC-03 | 3D-Parallax | Echtes räumliches Rendering ohne generative Rekonstruktion; mit SG-Motiven visuell abnehmen und mobile Fallbacks dokumentieren. |
| POC-04 | Performance | Referenzhardware und Testprojekt definieren; 15-Sekunden-Export-Ziel und Speicherbedarf messen. |
| POC-05 | PWA und Selbsthosting | Offline-Export inkl. bereitgestelltem Modell, Versionierung, Speicher und Größenlimits validieren. |
| POC-06 | Instagram | Tatsächliche Uploads von HEVC und AVC als Reel/Story; Safe Zones und längere Formate einzeln prüfen. |
| POC-07 | Lizenzen | Bibliotheken, Codecs, Modellgewichte, Edo, Design-Assets, Testmedien und Soundeffekte für den geplanten öffentlichen und kommerziellen Nutzungskontext prüfen. |
| POC-08 | Datenintegration | Öffentliche Exportverträge, Datenqualität und sichere Behandlung individueller Jugenddaten prüfen; einfache Datenanimation prototypisch belegen. |
| POC-09 | Bestandsintegration | Aktuelle Repository-Struktur, Pages-Workflow, QA, Branch-Regeln, Auto-Merge und Grafikregression analysieren. |

Jedes Gate mit bestanden / nicht bestanden / blockiert sowie Evidenz und offenen Abweichungen dokumentieren. Fehlende physische Geräte, ungeklärte Lizenzrechte oder nicht gemessene Leistung sind keine bestandenen Gates. Blocker transparent benennen und Alternativen zur Entscheidung vorlegen. Keine produktive Implementierung beginnen, bevor der PoC entsprechend PLAN-04 freigegeben ist.

## 13. Vorgeschlagenes versioniertes Szenenmodell

Das Szenenmodell ist unabhängig von Vorschauauflösung, Encoder und Benutzeroberfläche zu halten. Konkrete Schemafelder und Validierungsregeln werden nach dem PoC festgelegt. Illustrativer Strukturentwurf (noch kein verbindlicher JSON-Vertrag):

```json
{
  "schemaVersion": 1,
  "projectId": "local-project-id",
  "template": { "id": "dynamic-sports", "version": 1 },
  "seed": 42,
  "output": { "width": 1080, "height": 1920, "fps": 30, "codecPreference": "hevc", "quality": "standard" },
  "timingMode": "flexible",
  "globalMotionIntensity": 0.65,
  "media": [{ "id": "asset-1", "storageKey": "local-asset-1", "type": "image" }],
  "dataSnapshot": null,
  "scenes": [{
    "id": "scene-1",
    "durationSeconds": 3,
    "enabled": true,
    "locked": false,
    "mediaRefs": ["asset-1"],
    "layout": { "type": "full-bleed" },
    "motion": { "type": "pan", "direction": "left-to-right" },
    "transitionOut": { "type": "cut" },
    "textOverlays": [{ "text": "SG Handball Neumünster", "font": "Edo", "fill": "#FFFFFF", "stroke": "#000000" }],
    "originalAudioEnabled": false,
    "manualOverrides": []
  }]
}
```

Zu ergänzen: Medien- und Zeitreferenzen, Trim/Clipdauer, normalisierte Koordinaten, Layouts/Masken, Übergangsüberlappungen, Typografie und Branding, Tiefenkartenreferenzen, Historie, Cover-Konfiguration, Daten-Snapshots und Migrationen. Stabile IDs, eindeutige Timing-Semantik und validierte Ressourcenreferenzen sind Voraussetzung für reproduzierbare Vorschau und Exporte. Kein Remote-Upload lokaler Projekte.

## 14. Repository-Dokumentation und Regeln für Entwicklungsagenten

Vor Anwendungsentwicklung soll die abgestimmte Spezifikation in das Repository aufgenommen werden. Vorgeschlagene Struktur für die anschließende Aufteilung (diese Projektquelle enthält bereits die fachlichen Grundlagen, die einzelnen Repository-Dokumente sind noch nicht erstellt):

```text
docs/reelgenerator/
  PRODUCT_SPECIFICATION.md
  TECHNICAL_ARCHITECTURE.md
  FUNCTIONAL_REQUIREMENTS.md
  DEVELOPMENT_ROADMAP.md
  ACCEPTANCE_CRITERIA.md
  FRAMEWORK_EVALUATION.md
  DATA_CONTRACTS.md
  SCENE_SCHEMA.md
  TEMPLATE_DEVELOPMENT.md
  PRIVACY_AND_LICENSING.md
  TEST_STRATEGY.md
  USER_GUIDE.md
  adr/
    001-client-side-rendering.md
    002-local-first-storage.md
    003-shared-repository.md
    004-scene-based-editor.md
    005-no-generative-video.md
    006-audio-restrictions.md
    007-codec-strategy.md
    008-offline-first-pwa.md
```

Bestehende `README.md` und `AGENTS.md` ergänzen, nicht unbesehen ersetzen. ADR unterscheiden zwischen vorgeschlagen, entschieden und durch PoC validiert. Bedienungsanleitung beschreibt nur tatsächlich implementierte Funktionen. Jede Anforderung über ihre ID auf Phase, PR, Tests und Abnahmestatus zurückführen. Vor Änderungen aktuellen Branch, vorhandene Dokumentation und AGENTS-Regeln prüfen. Keine direkt auf `main` entwickelten Features. PR-QA nutzt vorhandene Repository-Dateien und bestehende QA-Probes, ohne einen neuen Testdatensatz aufzubauen oder handball.net abzurufen.

### Nicht verhandelbare Leitplanken

1. Bestehender Grafikgenerator bleibt Standard-Tab und funktional stabil.
2. Keine zusätzliche kostenpflichtige Infrastruktur, keine verpflichtenden Paid APIs, kein serverseitiges Rendering als versteckter Fallback.
3. Medien und Projekte bleiben lokal; keine privaten Rohdaten, Tokens oder Mannschaftsfotos im öffentlichen Repository.
4. Keine generative Video-KI; lokale nicht-generative Tiefen- und Motivanalyse ist zulässig.
5. Keine Musikbibliothek, kein Audio-Datei-Upload, keine Beat-Synchronisation, keine automatische Veröffentlichung.
6. H.265 bevorzugt; Änderungen an Codec, Auflösung und Exportqualität nur nach Bestätigung.
7. Offlinebetrieb nach Bereitstellung aller nötigen Ressourcen; keine versteckte CDN-Abhängigkeit.
8. QA und Regressionstests pro Phase; keine ungeprüften automatischen Freigaben; reale Gerätetests nicht vortäuschen.
9. Ausgewogene redaktionelle Berücksichtigung aller Mannschaften; Datenqualität, Jugendfreigaben und Nutzungsrechte respektieren.
10. Keine produktive Implementierung vor verbindlicher PoC-Freigabe; neue Entwicklungsphasen nur nach Freigabe.

## 15. Aktueller Projektstatus und nächster Schritt

Architecture Discovery abgeschlossen; elf Fragenblöcke sind konsolidiert. Es liegt eine fachliche Spezifikation vor, keine bereits implementierte oder technisch abgenommene Lösung. Diese Datei ist für die ChatGPT-Projektquellen bestimmt. Die vorliegende Version aktualisiert die Discovery hinsichtlich des vereinbarten Entwicklungs- und Testbetriebs.

Die Initialisierung erfolgt als Dokumentations- und Infrastruktur-PR im bestehenden Repository ohne produktiven Anwendungscode. Anschließend folgt nach Freigabe Phase 0. Die wichtigsten offenen Punkte sind konkrete Framework-Auswahl, HEVC-/MP4-Kompatibilität insbesondere auf Mobilgeräten, reale Renderleistung, 3D-Qualität, Edo-Lizenz, Offline-/Speichergrenzen, sichere Datenbereitstellung und tatsächliche Instagram-Kompatibilität längerer Formate. Die vereinbarte automatische PR-Freigabe ist technisch und organisatorisch noch zu verifizieren.
