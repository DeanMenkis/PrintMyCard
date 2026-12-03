# PrintMyCard

Design a 3D-printable business card in your browser and download it as a `.3mf` file ready for your slicer.

**Live site:** https://deanmenkis.github.io/PrintMyCard/

Everything runs client-side: the 3D preview (React Three Fiber), and the model generation (CSG via [manifold-3d](https://github.com/elalish/manifold) WebAssembly, text outlines via [opentype.js](https://opentype.js.org/), QR via [qrcode](https://www.npmjs.com/package/qrcode)). No server, no accounts, nothing leaves your device.

## Run locally

```bash
cd Frontend
npm install
npm run dev
```

Then open http://localhost:3000.

## Deploy

Pushing to `main` runs `.github/workflows/deploy-pages.yml`, which builds `Frontend/` and publishes it to GitHub Pages. (Repo settings → Pages → Source must be **GitHub Actions**.)

## Layout

- `Frontend/` – the web app (Vite + React + Tailwind)
  - `lib/cardGenerator.ts` – builds the card geometry and writes the 3MF
  - `lib/generateInBrowser.ts` – lazy-loads the WASM engine + font and runs the generator
- `model_generator/` – the original Python/OpenSCAD FastAPI backend. No longer used by the site; kept for reference.
