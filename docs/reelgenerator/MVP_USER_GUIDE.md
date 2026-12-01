# Reelgenerator – Bedienung

Stand 01.12.2026. Nur opt-in, keine öffentliche Freigabe. [Generator öffnen](https://hannesmodes-sghnms.github.io/sghnms_Grafikgenerator/?reel=true), dann Reel-Tab wählen. Ohne exakten Parameter bleibt der Grafikgenerator Standard. Der Parameter ist keine Zugangskontrolle.

## Ein Reel erstellen

1. Projekttitel eingeben. Entweder Template wählen und Projekt anlegen oder direkt Dateien über „Oder direkt mit Medien starten“ auswählen. Beim Medieneinstieg ist Dynamic Sports vorläufig gesetzt; vor Szenenerstellung kann das Template gewechselt werden.
2. Fotos/Videos per Auswahl, Drag & Drop, ZIP oder dateibasierter Zwischenablage hinzufügen. Fehler werden pro Datei gemeldet. JPEG, PNG, WebP; HEIC/HEIF und MP4/MOV nur bei nativer Dekodierbarkeit. Bei nicht unterstütztem HEIC lokal in JPEG/PNG konvertieren. Originaldateien bleiben unverändert.
3. Vor dem ersten Entwurf Medien in der Bibliothek nach oben/unten verschieben. Danach Szenen sortieren; das Template ist vor versehentlicher Neugenerierung geschützt.
4. Zieldauer optional einstellen und drei Entwürfe erzeugen. Vorschau vergleichen, einen Entwurf übernehmen. Alle ausgewählten Medien bleiben berücksichtigt. Je nach Material können Varianten ähnlich sein.
5. Szenen bearbeiten: Reihenfolge, Dauer, Layout/Ausschnitt, Bewegung/Richtung, Übergang, Bildoptimierung, Text und optionales SG-Branding. Sperren und manuelle Overrides schützen vor automatischer Regenerierung. Bewegungen und Übergänge können separat oder gemeinsam regeneriert werden; keine vollständige Neugruppierung. Bei fester Gesamtlänge werden nur zulässige Szenen angepasst.
6. Smart Crop analysiert lokal Fotos ohne Identifizierung. Gruppen/unklare Motive bleiben konservativ vollständig sichtbar; manuell kontrollieren. Cinematic Parallax benötigt WebGL2 und echte lokal berechnete Tiefenkarten. Erstberechnung kann lange dauern. Wenn 3D nicht funktioniert, manuell 2D wählen oder einen unterstützten Browser verwenden; keine stille Umstellung.
7. Bei Videos Ausschnitt über Start-/Endframe setzen, 30 Frames = 1 Sekunde. Originalton ist standardmäßig aus; pro Szene aktivieren, Lautstärke/Fades einstellen. Die Vorschau bleibt stumm. Keine Musikimporte, Musik anschließend außerhalb des Generators.
8. Gesamtes Reel oder ausgewählte Szene abspielen. Direkte Frame-Auswahl, optionales Scrubbing, Full-HD-Einzelbild und Safe-Zone-Hilfe. Hilfslinien erscheinen nicht im Export.
9. Cover als Frame oder mit eigenständigem Titel gestalten. Standardauflösung 1080 × 1920, 30 FPS. Qualität kompakt/Standard/hoch; HEVC bevorzugt, AVC ausdrücklich auswählen, wenn erforderlich. Kein stiller Codec- oder Audio-Fallback. Export als MP4, PNG oder ZIP. Datei im Browser herunterladen und manuell veröffentlichen. Fortschritt und Abbruch verfügbar.
10. Projekte bleiben in diesem Browser; später über Projektliste öffnen. Gezieltes Löschen entfernt Originale und Tiefenkarten. Kein Cloud-Backup oder geräteübergreifender Transfer.

## Offline und Fehler

Vor dem Offline-Einsatz online das Offline-Paket bereitstellen und vollständigen Status prüfen. Optional dauerhaften Speicher anfragen. Updates werden beim Schließen aller Generator-Tabs aktiviert. Browserdaten können trotz lokaler Speicherung verloren gehen; Originale separat behalten. Keine privaten Medien in GitHub, Codespaces, CI oder Diagnosen hochladen.

Bei Fehlern zunächst Status/technische Exportdiagnose prüfen. JSON über „Technische Diagnose als JSON herunterladen“ sichern. Der exportierte Bericht enthält technische Werte, keine Projekttitel, Dateinamen, Texte oder Medien; vor Weitergabe trotzdem prüfen. Bei Codec-/AAC-Fehler explizit andere unterstützte Option wählen. Bei Tiefen-Timeout keine Wiederholungsschleife, anderen Browser oder manuell bestätigte 2D-Bewegung verwenden.

## Bekannte Grenzen

Der aktuelle interne Stand umfasst Medien- und Data-Motion-Reels, Editor-Historie, Presets, lokale Tiefen-/Maskenfunktionen, Story Engine, SG Wrapped und aggregierte SG-Datenquellen. Die veröffentlichte Pages-Version wurde mit echten SG-Daten auf Chromium Desktop (1280×900) und Mobile (390×844) live geprüft; ein 15-Sekunden-AVC-Export wurde vollständig decodiert und eine 90-Sekunden-Mixed-Timeline über mehrere Frames gerendert. Die aktuelle integrierte Anwendung hat zusätzlich Firefox/WebKit-CI, 90-Sekunden-/30-Medien-Stress unter Chromium und WebKit, Offline-Reproduzierbarkeit und die Diagnose-Datenschutzprüfung bestanden. Reale Geräte und Instagram-End-to-End sind weiterhin offen; WebKit im CI ist kein physischer Safari-/iOS-Nachweis. Individuelle Jugendstatistiken bleiben ohne separate redaktionelle/rechtliche Freigabe ausgeschlossen. Der Reel-Tab bleibt opt-in und ist nicht öffentlich freigegeben. Aktueller Stand in [Phase 6](PHASE6_FINAL_QA.md); für den realen Referenztest siehe [Geräteabnahme](PHASE6_DEVICE_ACCEPTANCE.md). 

## Phase 3 Editor-Erweiterung (Kandidat)
Änderungshistorie: Rückgängig/Wiederholen oder gezielt einen Stand auswählen. Lokal über Projekt-Neuöffnung erhalten, 30 Schritte bzw. 2 MiB Metadaten. Originalimport und endgültiges Entfernen setzen die Historie zurück; Szenenentfernung bleibt rückgängig machbar. Szenen über Checkboxen auswählen und Dauer, Bewegung, Übergang oder Fotooptimierung als einen Schritt anwenden. Gesperrte Szenen zuerst entsperren; bei gemeinsam genutzten Fotos alle betreffenden Szenen auswählen. Textposition im tatsächlichen Vorschaubild tippen/ziehen, Größe per Regler einstellen, danach ausdrücklich speichern. Die Markierung wird nicht exportiert.

## Creative Reel (Phase 3 candidate)
Editorial und Product Showcase ergänzen die vier MVP-Templates. Für einzelne Fotos Bildkomposition, Rechteck-/Ellipsen-/animierte Wischmaske oder Bewegungsunschärfe auswählen. Bei Parallax müssen diese Effekte deaktiviert sein. Keine automatische Hintergrundentfernung. Motion Blur steht auch als Übergang zur Verfügung. Optional Intro/Outro mit eigenem Text und Dauer einschalten; die Titelkarten liegen über bestehenden Frames, die Gesamtlänge und Tonspur ändern sich nicht. Für ältere Projekte bleibt alles standardmäßig unverändert. 

## Produktionskomfort (Phase 3 candidate)
Eigene Presets mit Namen speichern, erneut auswählen und vor der Szenenerstellung übernehmen; vorhandene Presets können nach Bestätigung überschrieben oder gelöscht werden. Vorherige Szenen und Medien bleiben geschützt, Presets enthalten keine Originale. Branding um Claim, Gegner- und Partnernamen, Farben, Position und Größe ergänzen. Soundeffekte pro Szene separat speichern; Impuls/Swoosh werden lokal synthetisiert, Lautstärke und Ducking einstellbar. Originalton bleibt optional, keine Musik-/Audioimporte. Vollständige Neuinszenierung variiert automatische Fotoausschnitte, flexible Fotodauer, Bewegungen und Übergänge, ohne manuelle oder gesperrte Szenen zu überschreiben. Undo/Redo verfügbar. 

### Automatische Tiefenmasken und lokale Logos (Kandidat)
Bei Einzelfotos ohne Parallax kann eine automatische Vordergrundmaske oder animierte Vordergrundfreistellung gewählt werden. Sie nutzt relative Tiefe, nicht semantische Personensegmentierung; bei unklarer Trennung Fehlermeldung statt stiller Ersatzmaske. Vorschau prüfen, ggf. geometrische Maske auswählen. Gegner- und Partnerlogo separat lokal als PNG/JPEG/WebP wählen, nur freigegebene Inhalte verwenden. Speichern erzeugt eine kleine PNG-Variante (max. 128 px), keine Originaldatei im Projekt. Löschen und Rückgängig über Branding/Historie; Presets enthalten keine Logo-Bilddaten. Keine Netzwerksuche.

### Medienbeschriftung (Kandidat)
Unter Medienbeschriftung Foto oder Video auswählen, optional Mannschaft und individuellen Bildtext eintragen und speichern. Die Angaben bleiben am Medium, auch wenn es in mehreren Szenen verwendet wird. Sie ändern weder das Original noch bestehende Overlays. In der Bearbeitung einer ungesperrten Szene eine Beschriftung ihrer Medien auswählen und als zusätzlichen Szenentext übernehmen; anschließend wie jeden anderen Text bearbeiten. Leere Felder speichern entfernt die Beschriftung. Undo/Redo für Metadaten und Übernahme verfügbar; endgültige Originalentfernung entfernt auch zugehörige Beschriftung und setzt die Historie zurück.

## Data Motion (Phase 4 candidate)
Im Bereich SG-Daten Quelle auswählen, optional Mannschaft, Wettbewerb und Zeitraum filtern; Datenstand ausdrücklich einfrieren. Data Motion kann nun ohne Fotos/Videos drei Entwürfe erstellen. Alternativ eine Datenszene mit Visualisierung, Datenauswahl und Dauer hinzufügen, auch in vorhandene Foto-/Video-Reels. Datenszenen lassen sich wie andere Szenen sortieren, bearbeiten, deaktivieren, duplizieren, mit Text/Branding kombinieren und exportieren. Nur der eingefrorene Stand zählt; neue Daten aktualisieren die Liste, nicht das Projekt. Datenstand erst nach Entfernen aller darauf verweisenden Szenen ersetzen. Ergebnisanimation zeigt offiziellen Endstand als Count-up, nicht echte Torfolge; Tor-Rangliste vergleicht absolute Tore, keine Tabellenstärke. Tabellenentwicklung und Tabellenhistorie verwenden Kalenderdaten (Europe/Berlin); an Tagen ohne Beobachtung wird der letzte bekannte Stand fortgeführt und gekennzeichnet. Bei älteren Quellen ohne Datumsbeobachtungen erst Daten aktualisieren und neu einfrieren; vor der ersten Beobachtung keine erfundenen Platzierungen. Keine personenbezogenen Statistiken in diesem Paket.

### Data Explorer und redaktionelle Vorschläge (Kandidat)
Mannschaftsgruppe, Mannschaft und Wettbewerb wählen; Kalenderzeitraum per Bezugsdatum einstellen oder letzte X Spiele auswählen. Vorschläge nutzen ausschließlich die gewählte Auswahl. Der erste Sieg einer Auswahl ist nicht zwingend der erste Saisonsieg. Bei gleichem Datum ohne belegte Uhrzeit werden keine Serien behauptet. Tabellen-Themen nutzen datierte veröffentlichte Beobachtungen. Die lokale Rotation berücksichtigt auch Niederlagen und enge Spiele, nicht nur Tabellenführer. Thema bewusst auswählen, dann als Datenszene übernehmen; dies zählt als redaktionelle Übernahme (nicht Veröffentlichung), speichert die Belege im Projekt und erzeugt eine editierbare Überschrift. Keine automatische Erstellung oder Veröffentlichung. Bereits vorhandene Datenszenen schützen ihre Quelle.

### Verifizierte Torverläufe (Kandidat)
Seniorenspiel im aktuellen Ergebnisfilter auswählen und ausdrücklich prüfen/übernehmen. Nur bei freigegebenen, übereinstimmenden Ereignissen und Spieluhr wird eine animierte Torfolge erzeugt. Andernfalls bleibt das offizielle Ergebnis unabhängig verfügbar. Ein geprüfter Torverlauf wird mit Quelle, Zeitstempel und Qualitätsstatus im Projekt gespeichert und kann offline erneut gerendert werden. Neue Prüfungen benötigen Internet. Keine Spieler- oder Aufstellungsdaten gespeichert; keine Jugend-Detailabfragen. Ein optionaler Aufholjagd-Titel bezieht sich ausschließlich auf tatsächlich belegte Ereignisse.


### Direkte Gegnerbilanz (Kandidat)
Offizielle Ergebnisse filtern und Datenstand einfrieren. Bei einer Datenszene „Direkte Gegnerbilanz“ und das konkrete Mannschaftspaar auswählen. Die Statistik enthält ausschließlich belegte Begegnungen innerhalb des eingefrorenen Filters mit eindeutiger Gegner-Mannschafts-ID. Gleichnamige Mannschaften werden nicht zusammengefasst. Ältere Projekte ohne IDs bleiben nutzbar; für die neue Ansicht bei Bedarf einen neuen Datenstand bewusst einfrieren. Keine automatische Aktualisierung oder Behauptung vollständiger historischer Daten.


### Coverage & Quality (Kandidat)
Unter SG-Daten zeigt Coverage die separat veröffentlichten Gesamt- und Mannschaftszahlen mit Zeitstempel. Quality zeigt die überprüfbaren Qualitätsinformationen zu den aktuell gefilterten offiziellen Ergebnissen; unbekannte oder nicht passende Nachweise bleiben ausdrücklich unbekannt. Einzelspiel im Diagnosefeld wählen, um Status, Endstand-/Spieluhrprüfung und Warncodes zu sehen. Offline bleibt der letzte gültige Stand verfügbar. Keine Rohdaten oder personenbezogenen Inhalte werden gespeichert; eine neue animierte Torfolge verlangt weiterhin die separate Online-Validierung.


### Manuelle Statistik und Override (Kandidat)
Unter SG-Daten „Manuelle Statistik“: eigene Bezeichnung, Zahl, optionale Einheit, Quelle und gewünschte Dauer eingeben. Ein Datenstand ist dafür nicht nötig. Für eine redaktionelle Überschreibung zuerst offizielle Ergebnisse filtern und einfrieren, dann einen vorhandenen aggregierten Wert (Spiele, Siege, Remis, Niederlagen, Tore, Gegentore, Tordifferenz) wählen, neuen Wert und Begründung angeben und bestätigen. Nur die manuelle Szene verwendet den neuen Wert; die originale Quelle und alle anderen Szenen bleiben unverändert. Quelle und Originalwert sind im Export gekennzeichnet. Die Szene lässt sich wie andere Szenen bearbeiten und rückgängig machen. Eine Zahl pro Szene; kein automatischer Import individueller Daten.


### Gegnerprofile kommender Spiele (Kandidat)
Unter SG-Daten „Gegnercheck · kommende Ligaspiele“ die Gegnerprofile bewusst laden. Nach Mannschaft und Datum filtern, Begegnung auswählen und die veröffentlichte Gegnerbilanz prüfen. Nicht verfügbare Profile oder Profile ohne absolvierte Spiele können nicht übernommen werden. Die Szene enthält Spielansetzung, Bilanz, Torverhältnis, Tore pro Spiel und bis zu fünf gemeldete letzte Ergebnisse. Sie speichert die Mannschaftsdaten und ihren Quellzeitpunkt direkt in der Szene, unabhängig von anderen eingefrorenen Datenständen. Offline ist der letzte gültige Stand nutzbar; eine Übernahme erfordert bei lokalem Stand eine Bestätigung. Keine individuellen Statistiken im Projekt oder lokalen Katalog.


### SG Wrapped (Kandidat)
Wähle unter SG-Daten „Offizielle Ergebnisse“, den gewünschten Wettbewerbs- und Mannschaftsfilter sowie einen Kalenderzeitraum (Monat, Quartal, Jahr oder Saison). Im Bereich SG Wrapped zwischen kompakter und ausführlicher Szenenfolge wählen und die Bilanz und Kapitel prüfen. Laufende Zeiträume werden als Zwischenstand ausgewiesen; historische Datenabdeckung wird nicht als vollständig unterstellt. Mit „Rückblick als Szenenfolge übernehmen“ wird der Datenstand eingefroren und eine editierbare Folge aus vorhandenen Data-Motion-Visualisierungen in einem Schritt hinzugefügt. Das funktioniert in allen bestehenden Templates, bei flexibler Gesamtlänge. Gleiche eingefrorene Daten dürfen weiterverwendet werden; andere durch Datenszenen geschützte Datenstände werden nicht ersetzt. Bestehende Fotos/Videos bleiben erhalten; die Übernahme lässt sich in einem Schritt rückgängig machen. Keine neuen Netzwerkzugriffe oder individuellen Jugendstatistiken.


### Mehrere Datenstände pro Reel (Kandidat)
Erstelle zunächst Datenszenen mit einem eingefrorenen Projekt-Datenstand. Wähle anschließend „Datenszenen unabhängig einfrieren“ und bestätige. Jede bisherige Datenszene behält exakt ihre bisherige Quelle und ihren Filter. Jetzt kannst du unter SG-Daten einen anderen Ergebnisfilter, Tabellenstand oder geprüften Torverlauf übernehmen. Auch Stories, SG Wrapped und Overrides bleiben mit ihrem ursprünglichen Datenstand verbunden. Im Szeneneditor wird die eigene eingefrorene Quelle angezeigt. Die Trennung und Quellenwahl sind rückgängig machbar. Eine neue Torfolge benötigt weiterhin Online-Validierung; bestehende Szenen funktionieren offline. Die Summe der eingefrorenen offiziellen Datenstände ist auf 750.000 serialisierte Zeichen begrenzt; bei großen Auswahlen kleinere Zeiträume oder einzelne Mannschaften wählen.


### Zusätzliche Themenvorschläge (Kandidat)
Die Story Engine schlägt direkte Gegnerbilanzen ab zwei Begegnungen innerhalb des gewählten Filters vor. Sie verwendet exakte Mannschafts-IDs. Bereits im aktuellen Projekt eingefrorene geprüfte Torverläufe können als Aufholsiege, aufgeholte Unentschieden oder Spiele mit mindestens zwei Führungswechseln vorgeschlagen werden. Dafür wird kein neuer Detailabruf gestartet. Die ausgewogene Mannschaftsrotation und manuelle Übernahme bleiben erhalten. Bei geschütztem gemeinsamem Datenstand zunächst Datenszenen unabhängig einfrieren.


### Automatische Mannschafts-Gegnerprofile (Kandidat)
Der Reelgenerator aktualisiert beim Öffnen neben den vier bestehenden aggregierten Quellen auch upcoming-team-matches.json. Manuelle Aktualisierung bleibt möglich. Bei fehlender oder fehlerhafter Quelle bleibt der letzte gültige lokale Datenstand verfügbar; ohne lokalen Stand wird die Quelle als nicht verfügbar angezeigt. Kein Rückgriff auf den bisherigen Netzwerkexport mit individuellen Torschützen. Bereits eingefrorene Szenen behalten ihre ursprüngliche Quelle. Die Umstellung wird erst nach Veröffentlichung des Backend-Vertrags freigegeben.


### Automatische verifizierte Senior-Torverläufe (Kandidat)
Nach Veröffentlichung von senior-match-flows.json wird dieser Katalog beim Öffnen des Reel-Editors automatisch zusammen mit den anderen aggregierten Daten geladen. Im Bereich „Verifizierte Torverläufe“ erscheinen nur Spiele, deren Mannschaft, Gegner-ID, Datum, Heim/Auswärts-Zuordnung, Endstand und Datenzeitpunkt exakt zum aktuellen matches.json passen. Die Torfolge und Story-Fakten werden im Browser nochmals validiert. Beim Übernehmen wird keine einzelne match-analytics-Datei abgerufen. Die Story Engine kann dadurch Aufholsiege, aufgeholte Remis und Führungswechsel aus allen veröffentlichten verifizierten Seniorenspielen des gewählten Filters vorschlagen. Bereits eingefrorene ältere Torverläufe bleiben kompatibel und offline nutzbar.


### Story-Vorschläge für kommende Spiele (Kandidat)
Im Gegnercheck erscheint zusätzlich eine Themenauswahl für kommende Spiele. Jede Begegnung mit auswertbarem Mannschaftsprofil kann vorgeschlagen werden. Die Reihenfolge folgt zunächst der lokalen Mannschaftsrotation und danach dem Spieltermin; eine starke oder schwache Gegnerbilanz verändert die Priorität nicht. Die Auswahl übernimmt denselben eingefrorenen Gegnercheck wie die manuelle Begegnungsauswahl und zählt als Themenübernahme für die Rotation. Offline beziehungsweise bei einem nur lokal vorhandenen Stand ist die bestehende Bestätigung erforderlich.


### Phase 5 · 3D-Eignung und Empfehlungen (Kandidat)
Bei einer einzelnen Fotoszene kann „3D-Eignung prüfen“ bewusst gestartet werden. Die Prüfung läuft lokal auf der relativen Tiefenkarte und erkennt weder Personen noch Motivklassen. Sie bewertet nur die technische Tiefenstaffelung als gut, vorsichtig oder ungeeignet und verändert die Szene nicht. Erst selbst eine 3D-Bewegung auswählen; dann kann eine vorgeschlagene Dauer in das Editorfeld übernommen werden. Auch diese Änderung wird erst mit „Szeneneinstellungen speichern“ wirksam. Wenn WebGL2 fehlt oder das Foto technisch ungeeignet ist, kann nach Bestätigung eine konservative 2D-Bewegung in die Editorfelder übernommen werden. Es gibt keinen stillen 3D-/2D-Fallback.


### Phase 5 · Geräteabhängige Tiefenqualität (Kandidat)
Neue Tiefenkarten werden lokal je nach grober Geräte-/Browserleistung als „sparsam“, „ausgewogen“ oder „hoch“ berechnet. Unklare Leistungsdaten führen konservativ zu „ausgewogen“. Die gewählte Stufe steht im Tiefenbericht und wird mit dem Artefakt eingefroren. Bereits gespeicherte Tiefenkarten werden auf einem anderen Gerät nicht automatisch neu berechnet oder herabgestuft; dadurch bleiben gespeicherte Projekte reproduzierbar. Ältere Projekte ohne Qualitätsfeld behalten den bisherigen High-Vertrag. Es werden keine Leistungsdaten übertragen.
