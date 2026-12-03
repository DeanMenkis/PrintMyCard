/// <reference types="vite/client" />
import type { ManifoldToplevel } from 'manifold-3d';
import type { Font } from 'opentype.js';
import type { CardInput } from './cardGenerator';

const FONT_URL = `${import.meta.env.BASE_URL}fonts/Monocraft-ttf/weights/Monocraft-Bold.ttf`;

let wasmPromise: Promise<ManifoldToplevel> | null = null;
let fontPromise: Promise<Font> | null = null;

function loadManifold(): Promise<ManifoldToplevel> {
  if (!wasmPromise) {
    wasmPromise = (async () => {
      const [{ default: Module }, { default: wasmUrl }] = await Promise.all([
        import('manifold-3d'),
        import('manifold-3d/manifold.wasm?url'),
      ]);
      const wasm = await Module({ locateFile: () => wasmUrl });
      wasm.setup();
      return wasm;
    })().catch((e) => {
      wasmPromise = null;
      throw e;
    });
  }
  return wasmPromise;
}

function loadFont(): Promise<Font> {
  if (!fontPromise) {
    fontPromise = (async () => {
      const [{ parse }, res] = await Promise.all([import('opentype.js'), fetch(FONT_URL)]);
      if (!res.ok) throw new Error(`Failed to load font (${res.status})`);
      return parse(await res.arrayBuffer());
    })().catch((e) => {
      fontPromise = null;
      throw e;
    });
  }
  return fontPromise;
}

/** Start downloading the WASM + font early so generation feels instant. */
export function preloadGenerator() {
  loadManifold().catch(() => {});
  loadFont().catch(() => {});
}

/** Generate the card entirely in the browser and return a 3MF blob. */
export async function generateCard3MF(input: CardInput): Promise<Blob> {
  const [wasm, font, gen] = await Promise.all([loadManifold(), loadFont(), import('./cardGenerator')]);
  const card = gen.buildCard(wasm, font, input);
  try {
    const bytes = gen.exportCard3MF(card, input);
    return new Blob([bytes], { type: 'model/3mf' });
  } finally {
    gen.disposeCard(card);
  }
}
