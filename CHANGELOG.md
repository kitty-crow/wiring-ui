# Changelog

This project follows [Semantic Versioning](https://semver.org/) for application releases.
Prior to 1.0.0 the editor remains a **beta**: the wire/project format is currently
schema version 1, which is independent of the application version.

## 0.9.2 (2026-12-01)

- Per-cell horizontal and vertical text alignment, including multiline and merged cells.
- Cell text and background colours moved to the top of Properties, with a direct Format cell context-menu action.
- Preserve cell formatting when saving, undoing, copying, or moving merged-cell owners.

## 0.9.1 (2026-12-01)

- Right-click individual table dividers to merge cells or hide/show individual grid segments.
- Actual rectangular cell spans with shared editing, text preservation, split, auto-fit and persistent geometry; row/column changes retain surviving merges.

## 0.9.0 (2026-12-01)

- Hold middle mouse and drag for temporary canvas panning without changing the active tool or drawing.
- Editable, drawable tables: configurable rows/columns, per-cell text, fills, text colours, borders, row/column insertion/removal, auto-fit, sizing and selection handles.
- Table data participates in the version-1 portable project format, selection, clipboard, groups and undo.

## 0.8.0 (2026-12-01)

- Marquee and Shift selection across components, cables, annotations, shapes, symbols and nodes.
- Persistent flat groups, Group/Ungroup context and property actions, shortcuts, movement and clipboard support.
- Prevent native pointer focus from closing new annotation editor.

## 0.7.1 (2026-12-01)

- Direct canvas annotation editing: click and type, double-click to edit, multiline input, cancellation and undo.
- No placeholder annotations on cancelled or empty placement.

## 0.7.0 (2026-12-01)

- Optional cable outlines with independent colour and per-side thickness, including insulated crossovers.
- Triangle drawing tool (A), and live Shift constraints for squares, circles and equilateral triangles.
- Existing version-1 drawings retain their appearance when no border is specified.

## 0.6.0 — 2026-10-28

**First consciously versioned beta baseline.** The original `0.1.0` package
value was never advanced during initial development; the Git history does **not**
contain earlier tagged releases. Therefore this is not a claim that versions
0.2.0–0.5.0 were previously shipped.

The history from 26–28 October 2026 establishes these functional milestones:

- **Editor foundation:** offline standalone HTML packaging, Pages CI, strict TS
  architecture guards, canvas rendering, pan/zoom, save/load, undo/redo and
  persistent project/settings storage.
- **Wiring:** terminals, orthogonal routes, movable bends, free ends, reconnecting
  conductors, actual junction topology, insulated crossovers and component
  obstacle avoidance.
- **Schematic editing:** keyboard commands, context menus, clipboard, macros,
  multi-selection, group rotation/mirroring, annotation and shape tools.
- **Electronic symbols:** independent label/value fields, engineering-character
  picker, terminal anchors and automatic insertion into existing cable runs.
- **Interface architecture:** typed static TSX markup, icon toolbar, document
  actions, responsive layouts and persistent auto-hiding inspector.
- **Distribution and testing:** PDF/image background templates, PNG/print
  output, downloadable editable HTML, Chromium interaction regressions and
  GitHub Actions deployment. The footer displays the build-time app version.

### Still outside the 1.0.0 scope

The editor is not yet a fully stabilised schematic CAD application:
advanced routing constraints, full WebGL schematic rendering,
comprehensive PDF workflows and electrical-rule checking remain outstanding.
This version does not imply those features are finished or that hardware
pinout validation is provided.

## Versioning policy

- **0.x.0:** a meaningful, user-visible capability milestone before 1.0.
- **0.x.y:** bug fixes, layout fixes and minor compatibility changes within a
  milestone.
- **1.0.0:** first release after the core feature set, document compatibility
  expectations and end-to-end editor behaviours are deliberately stabilised.
- The user-visible version comes from `package.json` at build time, including
  within an exported standalone HTML file; do not hard-code it in the TSX view.
