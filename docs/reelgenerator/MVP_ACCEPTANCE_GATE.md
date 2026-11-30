# Phase 2 – integrierter technischer Abnahmekandidat

Basis 9b760ab4e2978ae8f08920dd2335358fb4f756d0. CI-first gemäß Owner-Entscheidung; kein stiller Übergang in Phase 3. Dieses Dokument bereitet eine bedingte Entscheidung vor, erklärt aber keine Freigabe. Neue Benchmark-Matrix aus diesem PR muss erst tatsächlich vollständig erfolgreich sein.

| Gate | Aktueller Stand vor Nachmessung |
|---|---|
| Vier MVP-Templates, lokale Projekte, drei Entwürfe, Szenen, Smart Crop, 3D, Originalton, Edo, MP4/PNG/ZIP | Funktionsumfang in CI implementiert; echter 3D-Pfad nachgewiesen auf Chrome |
| ACC-01 aktive Produktionszeit | Offen: 2–5 min mit realem SG-Material separat messen |
| ACC-02 120 s | Vorher 3/16 CI-Exporte im Ziel, Referenzgerät offen; Nachmessung ausstehend |
| ACC-03 Plattformmatrix | Teilweise: CI Chrome/WebKit; WebKit-Inferenz weiterhin fehlgeschlagen, reale Geräte/Firefox/Windows/Android/iPad/iPhone nicht vollständig geprüft |
| ACC-04 visuelle Qualität | Offen: reale SG-Motive je Template, Zuschnitt, Bewegung, Artefakte, Branding, Timing |
| ACC-05 Offline | Technische CI erfolgreich inklusive echter Tiefenkarte/Export/Reopen; reale Installation offen |
| ACC-06 lokale Medien | Technische CI: keine externen Requests; keine privaten CI-Medien |
| ACC-07 Grafikregression | Technische CI erfolgreich, keine Änderung an Grafikstandard oder Datenrefresh; reale Grafikprüfung offen |
| ACC-08 laufende Kosten | Keine verpflichtenden Paid APIs oder Renderdienste; CI-Minuten und Pages-Limits im Blick behalten |
| ACC-09 Instagram | Offen: echter Reel-/Story-Upload, Codec, Ton, Cover, Safe Zones |
| ACC-10 Reproduzierbarkeit | Vorher 16/16 technische Integrität; frische Matrix nach Runtime-Änderungen ausstehend |

## Nachmessung

Alle vier Templates × zwei Codecs × zwei Exporte, gleiche sechs Quellen, Seed 42, 450 Frames, Standardprofil, erzwungene SwiftShader-Umgebung wie #83. Acht isolierte Jobs mit unabhängiger Dekodierung, Referenzpixelvergleich, Coverhash, Originalhash, Reopen, Tiefenkartenwiederverwendung und Profiling. Aggregation erfordert acht neue vollständige Artefakte aus dem aktuellen Workflow. Zeitanteile sind Wall/CPU, keine isolierte GPU-Zeit. 120s bleibt unverändert; verfehlte Zeitwerte werden ausgewiesen, nicht als bestandene Performance-Abnahme behandelt. Keine erneute WebKit-Diagnose auf unverändertem Runtime-Code nötig; #86 dokumentiert Fehler. Browser-default GPU auf physischem Gerät bleibt separat zu messen. Keine Beweisbehauptung für Speedup aus verschiedenen virtuellen Runnern.

## Bedingte Abnahme und Grenzen

Erst nach grüner aktueller CI inklusive vollständiger Benchmark-Integrität kann der Owner den technischen Stand bedingt akzeptieren oder weitere Phase-2-Arbeit verlangen. Keine automatische Phasenfreigabe. Offene reale Geräte, Instagram, visuelle Abnahme, Performance und rechtliche Prüfpunkte bleiben echte Gates; siehe LICENSE_INVENTORY.md (Edo explizit freigegeben, HEIC-WASM nicht ausliefern, übrige Fragen nicht stillschweigend erledigt). Das exakte Feature-Flag bleibt bis zur ausdrücklichen öffentlichen Freigabe erhalten.

Für späteren lokalen Test: repräsentatives 15s-Projekt auf Referenzgerät mit Codec, Browser/OS, Hardware, Modellvorbereitung und Renderzeit dokumentieren; alle Templates mit echten SG-Motiven visuell vergleichen; Desktop/Tablet/Smartphone, Touch und Offline-Install/Reopen prüfen; HEVC/AVC Reel/Story in Instagram hochladen, Ton/Kompression/Cover überprüfen. Keine privaten Medien in Repo oder CI. Die Phase-0-Referenz und der aktuelle sechs-Medien-Benchmark sind unterschiedliche Workloads.

## Actual #87 results (merged d7dbcbfb4a123742dbb312bf5680b281743abd77)

Run 46408055351, eight benchmark jobs and aggregate job 141820447858 all passed; 16/16 outputs, 7200 frames, 7/16 within 120s. Mean render milliseconds AVC/HEVC: Dynamic Sports 91909/165947; Documentary 82935/178193; Photo Collage 129205/103627; Cinematic Parallax 154327/244091. Mean video submit 89003/161811, 79487/171847, 124920/101245, 146385/233102 ms respectively. Depth preparation 57140/74657 ms for Cinematic. Same virtual Intel Chrome/SwiftShader environment, distinct runner instances; no causal speedup claim. All regular QA green. ACC-10 automated export repeat integrity satisfied on tested fixture; ACC-02 CI target missed on 9/16, physical reference gate untested; WebKit depth remains failed. Conditional Phase 2 decision still open; no public release. Owner asks to speed up development via evidence reuse and scoped CI; workflow-only change does not invalidate this runtime evidence.

## Owner decision 2026-11-30

Phase 2 **conditionally accepted**; Phase 3 explicitly authorized in full, autonomously in grouped packages with selective CI. All unresolved acceptance criteria transferred to [Phase 6 backlog](PHASE6_OPEN_GATES.md), not marked passed. #88 CI 115/115, application/storage/audio/graphics green, PWA retest 46411370233 job 141824632556 successful (61 assets, no origin hits), merged d9e8c7d955d1c91a5bf2e12c3faf716c6fb6c5a6. No public release or Phase 4 approval.
