# Changelog

All notable changes to PrintMyCard are listed here, newest first.

## [1.0.0] - 2026-12-03

PrintMyCard now runs entirely in the browser and is hosted on GitHub Pages.

### Added
- In-browser 3MF generation (`Frontend/lib/cardGenerator.ts`), using manifold-3d (WebAssembly), opentype.js, qrcode and fflate. No backend is needed.
- GitHub Pages deploy workflow that builds and publishes on every push to `main`.
- GitHub and LinkedIn lines are now included in the printed model when enabled. The old server ignored them.
- The 3MF is packaged as a single multi-part object with colour hints for each part, and it rests on the build plate.
- A README with a demo GIF, and this changelog.

### Changed
- Repository renamed from `3d-printed-business-card-gen` to `PrintMyCard`.
- Text size and spacing match the old OpenSCAD output to within 0.06 mm, so existing layouts are unchanged.
- Tailwind CSS is now compiled at build time instead of loaded from the CDN script.
- Routing uses hash URLs (`/#/design`), so refreshing a page works on static hosting.
- Generation takes well under a second, and the progress overlay reflects that.

### Fixed
- The QR code on the back of the card was mirror-imaged when the card was flipped over. It now reads correctly.

### Removed
- The site no longer needs the Python/FastAPI server, OpenSCAD or an ngrok tunnel. `model_generator/` remains for reference only.
- Committed build output (`Frontend/dist`, `.vite`) and the unused Gemini API key settings.

## [0.1.0] - 2026-01-18

First version, built at nwHacks 2026.

### Added
- Landing page with an animated 3D card preview.
- Card designer with a live React Three Fiber preview: name, bio, school, email, phone, GitHub, LinkedIn and QR code fields, card and text colours, corner radius and bold Monocraft text.
- Python/FastAPI backend that used OpenSCAD and trimesh to carve text and a QR code into the card and export a 3MF.
- Mobile layout and a generation progress overlay.
- Deployment on Vercel, with the backend exposed through ngrok.
