<div align="center">

# PrintMyCard

**Design a 3D-printable business card in your browser and download a colour 3MF ready for your slicer.**

[**Open PrintMyCard →**](https://deanmenkis.github.io/PrintMyCard/)

<img src="docs/demo.gif" alt="Designing a card on PrintMyCard" width="640" />

Built at nwHacks 2026.

</div>

---

## Features

- **Live 3D preview.** Edit the card and the 3D model updates as you type.
- **One-click 3MF.** The card body, raised text and QR code are separate parts, so you can give each its own filament colour.
- **QR code on the back.** Point it at your portfolio, LinkedIn or any link.
- **Customise it.** Choose the card and text colours, corner radius and bold text, and turn the GitHub and LinkedIn lines on or off.
- **Runs entirely in your browser.** There's no server or account, and your details never leave your device.

## How it works

Everything runs client-side, so the site is just static files on GitHub Pages:

| Piece | Library |
| --- | --- |
| UI | React, Tailwind CSS, Zustand |
| 3D preview | Three.js via React Three Fiber |
| Solid modelling (CSG) | [manifold-3d](https://github.com/elalish/manifold) compiled to WebAssembly |
| Text outlines | [opentype.js](https://opentype.js.org/) with the [Monocraft](https://github.com/IdreesInc/Monocraft) font |
| QR code | [qrcode](https://www.npmjs.com/package/qrcode) |
| 3MF packaging | [fflate](https://github.com/101arrowz/fflate) |

The card is an 85 × 54 × 1.6 mm rounded rectangle. Text and the QR code are carved 0.4 mm into the card, and matching inlays are generated as separate parts to fill those recesses. The text inlays stand 0.4 mm proud of the surface. The geometry code is in [`Frontend/lib/cardGenerator.ts`](Frontend/lib/cardGenerator.ts).

## Run locally

Requires Node.js 20 or newer.

```bash
cd Frontend
npm install
npm run dev
```

Then open http://localhost:3000.

## Deploy

Every push to `main` runs [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml), which builds `Frontend/` and publishes it to GitHub Pages. (In the repo settings, Pages → Source must be set to **GitHub Actions**.)

To build for a subpath yourself:

```bash
BASE_PATH=/PrintMyCard/ npm run build
```

## Project layout

```
Frontend/            Web app (Vite + React)
  components/        UI and 3D scenes
  lib/               In-browser 3MF generator
  public/fonts/      Monocraft font files
model_generator/     Original Python/OpenSCAD backend (legacy, not used by the site)
docs/                README assets
```

## Changelog

See [CHANGELOG.md](CHANGELOG.md).
