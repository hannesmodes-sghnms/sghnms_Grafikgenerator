# Reelgenerator — UX-, Engagement- und Visual-Review

Stand: 2026-12-01. Owner feedback incorporated. This is a product/UX backlog, not release acceptance. Keep `?reel=true` until explicit release.

## Product principle

The generator should feel like a **guided SG social-production tool**, not a video editor, analytics dashboard or presentation builder. The fastest common path is:

**Inhalt → drei Entwürfe → Gestaltung → Vorschau/Export**

Advanced controls remain available, but are secondary. The output must be understandable without UI interaction: one focal message per scene, 9:16, brand-consistent, readable in the Reels safe area, with motion explaining change rather than decorating a slide.

Research inputs:
- NN/g progressive disclosure: show frequent primary actions first, defer specialist controls; avoid more than two disclosure levels: https://www.nngroup.com/articles/progressive-disclosure/
- NN/g cognitive load in forms: long forms should reveal only what is relevant to the current task: https://www.nngroup.com/articles/4-principles-reduce-cognitive-load/
- Flourish chart framework: choose the visual from the story, mobile first, animate change smoothly and briefly: https://flourish.studio/learn/chart-types/
- Datawrapper line-chart guidance: smoothing can distort; show observation markers when dates/intervals matter: https://www.datawrapper.de/blog/line-charts
- Meta Reels creative essentials: vertical 9:16, audio and key elements in safe zones: https://business.facebook.com/business/learn/video/reels-best-practices
- Current sports-score pattern reference (secondary source, not a platform standard): big score, clock/status, restrained context and readable final hold: https://www.videotto.com/blog/animated-sports-score-and-stat-graphics
- Broadcast scoreboard information hierarchy: team identity, score, clock/period and game state should be understood at a glance: https://www.ligrsystems.com/blog/sports-scoreboard-graphics

## Priority catalogue

| Priority | Finding | UX decision | Status |
| --- | --- | --- | --- |
| P0 | First screen asks users to understand seven template names before doing anything. | Lead with three frequent intents: Sport & Highlights, Reportage, Statistiken & Ergebnisse. Keep four specialist styles under “Weitere Stile”. | Implemented in #125 |
| P0 | The editor previously presented internal foundations/diagnostics before the creative flow. | Persistent production navigation: Inhalt, Entwurf, Gestaltung, Export, SG-Daten; contextual “next step” copy. Data-first projects bring SG data forward. | Implemented in #125 |
| P0 | Project presets/history compete with the main workflow. | Collapse project settings/presets/history by default. Keep all functions one disclosure level away. | Implemented in #125 |
| P0 | Offline provisioning occupied the first mobile viewport before the creative task. | Keep “Offline & lokaler Speicher” collapsed initially; lifecycle controls remain directly available when requested. | Implemented in #125 |
| P0 | Match-flow visual looked like an analytics chart. | No line chart. Broadcast-style score count-up: Tore SG · Spielzeit · Tore Gegner. Continuous clock, score pulse on goals, short holds at 10/20/HZ/40/50 and verified lead changes, final hold. | Implemented in #125 |
| P0 | Standings animation moved the whole plot and used angular steps. | Stable rank scale, moving calendar window, current position fixed on the right, observation dots retained, monotone smooth S-curves between actual observations. Never smooth away the fact that positions are only known at published dates. | Implemented in #125 |
| P0 | Data reels looked visually separate from the established graphics CD. | Reuse `sghnms_bg.png` + `assets/canva/slide-bg.png` in data reels and title cards. New branding defaults use established #001f44 / #bf0b0f. Existing saved branding colors are not silently rewritten. | Implemented in #125 |
| P0 | Default slide/wipe transitions can read as PowerPoint. | Dynamic Sports defaults to cut/motion blur; Photo Collage defaults to crossfade. Slide/wipe remain manual choices, not automatic style. | Implemented in #125 |
| P0 | Preview is too far from many editing controls. | Desktop: make the live preview a sticky companion while editing; mobile: keep preview one tap away via production navigation. Never duplicate renderer state. | Implemented in #125 |
| P0 | Many common duration controls expose “Frames, 30 = 1 s”. | Primary UI should be seconds; frame precision belongs in advanced mode/diagnostics. Keep internal frame model unchanged. | Next implementation |
| P0 | Text/branding position uses 0–1 coordinate fields as primary controls. | Use direct manipulation + semantic presets (oben links, unten links, Mitte). Numeric coordinates under Advanced only. | Next implementation |
| P1 | Data section exposes coverage, quality, flow, stories, Wrapped, opponent checks, manual overrides and raw visual choices at once. | Task cards: Spielverlauf, Tabelle, Gegnercheck, Rückblick, Eigene Statistik. Data quality and manual overrides under “Erweitert”. | Planned |
| P1 | “Three drafts” are technically distinct but comparison still asks users to inspect a select menu one by one. | Show three visual cards/thumbnails with labels “Dynamisch”, “Ausgewogen”, “Ruhig”; one tap selects, playback follows. | Planned |
| P1 | Result scenes still contain too much technical provenance copy. | Keep provenance in a small footer/diagnostic; main frame gets headline, hero value and one explanatory annotation. | Planned |
| P1 | Generic statistic tiles/rings can become dashboard-like. | Do not use dashboard grids as the default story. Prefer hero count-up, direct comparison or one annotated trend. Tiles/ring remain optional. | Planned |
| P1 | Scene editor exposes layout, crop, zoom, composition, mask, blur, motion, depth, curve, transition and sound together. | “Schnell bearbeiten” = Dauer, Ausschnitt, Bewegung, Text. “Erweitert” = masks/depth/curve/effects. | Planned |
| P1 | Branding is a free-form block although SG has a CD. | Add SG presets: Standard, Ergebnis/Data, Merch/Partner. Use existing CD background/headline/card assets where they fit; custom colors remain advanced overrides. | Planned |
| P1 | Audio can be enabled for export but normal preview remains silent. | Add a short “Ton prüfen” preview or explicit audio status before export. Reels without music can still be handed off to Instagram for music addition. | Planned |
| P1 | Safe-zone helper is optional and easy to forget. | New projects start with Reel-safe-zone guidance on; user may hide it. Validate key overlays, not just text overflow. | Implemented in #125 |
| P1 | Export presents codec mechanics instead of the user goal. | Primary: “Video & Cover exportieren”. Secondary “Export-Einstellungen” contains codec/quality. Keep no silent codec fallback. | Planned |
| P0 | Project list and creation form remain visually dominant after a project is open, especially on mobile. | Collapse to a compact project switcher/drawer after opening; restore full creator only when “Neues Reel” is chosen. | Next implementation |
| P2 | Error/status messages are accurate but often technical. | Two layers: human action message first, technical detail in disclosure/diagnostic. | Planned |
| P2 | No reduced-motion editorial mode. | Respect `prefers-reduced-motion` in preview UI; exports stay deterministic and use selected creative style. | Planned |
| P2 | No in-product quality checklist before export. | Lightweight preflight: duration, safe zone, missing audio capability, missing cover, low source resolution, unprepared depth. No blocking for editorial preferences unless technically invalid. | Planned |
| P2 | Engagement quality is not explicitly scored. | Add an editorial heuristic, not a “viral score”: opening focal frame, scene duration, repeated static frames, excessive text, repeated transition type, data-scene density. Never claim predicted reach. | Planned |

## CI visual review findings

The synthetic first-time browser flow produces desktop/mobile screenshots plus actual production-renderer snapshots for match flow and standings. First review of the #125 evidence:
- shared SG background immediately improves brand recognition and visually connects data Reels to the graphics generator;
- score count-up is much clearer than the previous analytical line visual; remove duplicated team copy and explanatory stop legend (implemented after first evidence run);
- standings curve reads quickly and the fixed red current marker works; observation dots must remain visible;
- mobile flow is structurally understandable but the offline block and project-creation panel consumed too much vertical space; offline is now collapsed, project switcher remains next;
- desktop sticky preview solves the “edit blind” problem, but the left creation/project column should become compact after project selection;
- provenance copy is still visually technical; reduce it to quiet scope/date attribution and move detailed evidence to diagnostics.

## Output design rules

### Media reels
- First 0.5–1.0 seconds must contain a recognizable subject or strong SG/title frame; no mandatory logo intro.
- Prefer cuts, motion blur, restrained crossfades and in-scene camera movement over slide/wipe transitions.
- Avoid animating every property simultaneously. One primary motion per scene.
- Static photos should feel filmed: crop, pan/zoom/parallax, or composition changes — not a slideshow of unchanged cards.
- Groups are protected from aggressive crop; portraits/action can use stronger motion.
- Use title cards sparingly and on the shared SG background.

### Data reels
- One question per scene: “Wie lief das Spiel?”, “Wie entwickelte sich der Tabellenplatz?”, “Wie ist die Bilanz?”
- One hero value/message, one supporting context layer. Avoid dashboard grids as the default.
- Source/quality details belong in a quiet footer or technical diagnostic.
- Animation must encode time/change. Holds are editorial punctuation, not decoration.
- Exact observations remain visibly marked when a smooth connector is used.

### Match flow
- **Primary visual:** `TORE SG | SPIELZEIT | TORE GEGNER`.
- Clock moves continuously. Scores change only at verified goal events.
- Short score pulse on the side that scored.
- Holds: every ten minutes, halftime for a normal 60-minute senior match, every verified lead change, final score.
- A lead change means the non-zero leader changes; a temporary tie alone is not labeled as a lead change.
- No line chart, no inferred score, no player details.

### Standings
- Rank scale stays fixed so the viewer can compare vertical movement.
- Calendar moves through a fixed reading point on the right.
- Smooth connector uses horizontal control points and cannot overshoot the two observed ranks.
- Published observation dots stay visible. A smooth connector is visual continuity, not an assertion of intermediate standings.
- Current rank and points are always readable without interpreting the curve.

## Acceptance heuristics for the next UX pass

A first-time editor should be able to:
1. Start a media reel without understanding template internals.
2. Import media and reach three drafts without opening an advanced section.
3. Understand which action comes next without reading documentation.
4. See the current Reel result while adjusting the most common controls on desktop.
5. Produce a standard export without choosing a codec unless the preferred codec is unsupported.
6. Build a verified match-flow scene without seeing chart terminology.
7. Build a standings reel whose current rank is understandable within ~1 second.
8. Reach any advanced capability in no more than one explicit “Erweitert” disclosure from the relevant task.
9. Recognize the visual as SG content before reading the club name.
10. Complete the flow without encountering frame numbers or normalized 0–1 coordinates unless advanced precision is intentionally opened.

## Guardrails

Do not fake intermediate scores, standings, player statistics or source quality. Do not silently change codecs, enable 3D, crop groups, or overwrite frozen data. Preserve existing project storage and deterministic export. Existing saved branding remains render-compatible; CD improvements are defaults/new visual surfaces unless a versioned migration is deliberately approved.
