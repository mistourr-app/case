# Credits

## Closing Argument

Case titles, suspect names, clue text and code: in-house, 2026.

## Quiet Grid 0.4.6

Design system by Studio. Vendored CSS, themes and fonts live in
`src/styles/vendor/quiet-grid/`; the vendor manifest records version and
SHA-256 hashes. Do not edit vendor files by hand.

## Fonts

- **Inter** — SIL Open Font License 1.1. License text is vendored at
  `src/styles/vendor/quiet-grid/fonts/Inter-LICENSE.txt`.
- **JetBrains Mono** — SIL Open Font License 1.1. License text is vendored at
  `src/styles/vendor/quiet-grid/fonts/JetBrainsMono-OFL.txt`.

## Icons

The board magnifier and interface glyphs are simple in-house SVG geometry.
No third-party icon set is required at runtime.

## Audio

Sound and haptics are generated at runtime by the Quiet Grid 0.4.6 feedback
core. There is no procedural ambient bed.

**Ambient music: “Ana” provided by mobygratis.**

- File: `assets/audio/moby/ana.mp3` (2,760,701 B)
- Source: <https://mobygratis.com/tracks/ana>
- License: custom **non-commercial**, **revocable**; not CC0. No commercial use.
- Modification: none; artist metadata stripped only.
- Playback: `<audio loop>` through the shared AudioContext; runtime cache
  `closing-argument-audio-v1`; **not precached**; silence if unavailable.
- Visible credit: Settings → Ambient.
- Removal plan: delete the file, remove the in-app credit, and clear the
  `closing-argument-audio-v1` runtime cache. No procedural fallback remains.

## Privacy

No account, ads, analytics or network requests after the first load. The PWA
service worker caches only the app shell and local assets.
