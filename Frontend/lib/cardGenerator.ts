/**
 * In-browser port of the old Python/OpenSCAD model generator
 * (model_generator/server.py, Carver.py, QRGenerator.py).
 *
 * Geometry is built with manifold-3d (WASM CSG), text outlines come from
 * opentype.js, the QR matrix from the `qrcode` package, and the result is
 * packed into a 3MF file with fflate. No server needed.
 */
import type { CrossSection as CrossSectionT, Manifold as ManifoldT, ManifoldToplevel } from 'manifold-3d';
import type { Font, PathCommand } from 'opentype.js';
import QRCode from 'qrcode';
import { zipSync, strToU8 } from 'fflate';

// --- Constants carried over from server.py -------------------------------
export const CARD_WIDTH = 85;
export const CARD_HEIGHT = 54;
export const CARD_THICKNESS = 1.6;
export const EDGE_PADDING = 6;
const CARVE_DEPTH = 0.4; // DEFAULT_DEPTH
const TEXT_RAISE = 0.4; // extra_height for raised text
const QR_MODULE_SIZE = 1.35;
const QR_BORDER = 2;
const FILLET_RADIUS = 3.0; // server.py hard-codes 3mm
const NAME_TEXT_SIZE = 4.5;
const BODY_TEXT_SIZE = 3.1;
const EPSILON = 0.1;
const CURVE_STEPS = 8;
// OpenSCAD's text(size=s) maps the font's em square to s / 0.72 mm.
const OPENSCAD_EM_FACTOR = 1 / 0.72;
// OpenSCAD 2021's shaper advances Monocraft glyphs ~703/720 of their nominal
// width; measured against the old backend so layouts stay identical.
const OPENSCAD_ADVANCE_FACTOR = 703.1 / 720;

export interface CardInput {
  name: string;
  email: string;
  jobTitle: string;
  school: string;
  phoneNumber: string;
  github?: string | null;
  linkedin?: string | null;
  qrUrl?: string | null;
  color: string;
  fontColor: string;
}

type Vec2 = [number, number];

/** Layout positions, identical to what Dashboard.tsx used to POST. */
export function cardPositions() {
  const xLeft = -CARD_WIDTH / 2 + EDGE_PADDING;
  const yTop = CARD_HEIGHT / 2 - EDGE_PADDING;
  const yBottom = -CARD_HEIGHT / 2 + EDGE_PADDING;
  return {
    name: { x: xLeft, y: yTop },
    jobTitle: { x: xLeft, y: yTop - 8 },
    school: { x: xLeft, y: yTop - 14 },
    phone: { x: xLeft, y: yBottom },
    email: { x: xLeft, y: yBottom + 6 },
    github: { x: xLeft, y: yBottom + 12 },
    linkedin: { x: xLeft, y: yBottom + 18 },
    qrCode: { x: 0, y: 0 },
  };
}

/** Flatten an opentype path into closed polygons (y up, font units scaled). */
function textPolygons(font: Font, text: string, size: number): Vec2[][] {
  const em = size * OPENSCAD_EM_FACTOR;
  const scale = em / font.unitsPerEm;
  // getPath uses y-down screen coords; we flip y below.
  const commands: PathCommand[] = [];
  let pen = 0;
  for (const glyph of font.stringToGlyphs(text)) {
    commands.push(...glyph.getPath(pen, 0, em).commands);
    pen += (glyph.advanceWidth ?? 0) * scale * OPENSCAD_ADVANCE_FACTOR;
  }
  const polys: Vec2[][] = [];
  let cur: Vec2[] = [];
  let last: Vec2 = [0, 0];
  const push = (x: number, y: number) => {
    cur.push([x, -y]);
    last = [x, y];
  };
  const close = () => {
    if (cur.length >= 3) polys.push(cur);
    cur = [];
  };
  for (const c of commands) {
    switch (c.type) {
      case 'M':
        close();
        push(c.x, c.y);
        break;
      case 'L':
        push(c.x, c.y);
        break;
      case 'Q': {
        const [x0, y0] = last;
        for (let i = 1; i <= CURVE_STEPS; i++) {
          const t = i / CURVE_STEPS, u = 1 - t;
          push(u * u * x0 + 2 * u * t * c.x1 + t * t * c.x, u * u * y0 + 2 * u * t * c.y1 + t * t * c.y);
        }
        break;
      }
      case 'C': {
        const [x0, y0] = last;
        for (let i = 1; i <= CURVE_STEPS; i++) {
          const t = i / CURVE_STEPS, u = 1 - t;
          push(
            u * u * u * x0 + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t * t * t * c.x,
            u * u * u * y0 + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t * t * t * c.y,
          );
        }
        break;
      }
      case 'Z':
        close();
        break;
    }
  }
  close();
  return polys;
}

/** QR matrix as rows of booleans, padded with `border` empty modules. */
function qrMatrix(url: string, border: number): boolean[][] {
  const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
  const n = qr.modules.size;
  const total = n + 2 * border;
  const m: boolean[][] = [];
  for (let r = 0; r < total; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < total; c++) {
      const rr = r - border, cc = c - border;
      row.push(rr >= 0 && cc >= 0 && rr < n && cc < n ? !!qr.modules.get(rr, cc) : false);
    }
    m.push(row);
  }
  return m;
}

export interface GeneratedCard {
  body: ManifoldT;
  text: ManifoldT | null;
  qr: ManifoldT | null;
}

/** Build the card body (with carved recesses), raised text, and QR inlay. */
export function buildCard(wasm: ManifoldToplevel, font: Font, input: CardInput): GeneratedCard {
  const { Manifold, CrossSection } = wasm;
  const topZ = CARD_THICKNESS / 2;
  const pos = cardPositions();
  const garbage: { delete(): void }[] = [];
  const keep = <T extends { delete(): void }>(o: T) => (garbage.push(o), o);

  // Rounded base: square offset by r, extruded, centered on z (generate_rounded_base).
  const r = FILLET_RADIUS;
  const baseSection = keep(
    keep(CrossSection.square([CARD_WIDTH - 2 * r, CARD_HEIGHT - 2 * r], true)).offset(r, 'Round', 2, 60),
  );
  let body = baseSection.extrude(CARD_THICKNESS, 0, 0, [1, 1], true);

  const cutouts: ManifoldT[] = [];
  const textParts: ManifoldT[] = [];

  const fields: [string | null | undefined, { x: number; y: number }, number][] = [
    [input.name, pos.name, NAME_TEXT_SIZE],
    [input.jobTitle, pos.jobTitle, BODY_TEXT_SIZE],
    [input.school, pos.school, BODY_TEXT_SIZE],
    [input.email, pos.email, BODY_TEXT_SIZE],
    [input.phoneNumber, pos.phone, BODY_TEXT_SIZE],
    [input.github, pos.github, BODY_TEXT_SIZE],
    [input.linkedin, pos.linkedin, BODY_TEXT_SIZE],
  ];

  for (const [value, p, size] of fields) {
    const text = (value ?? '').trim();
    if (!text) continue;
    const polys = textPolygons(font, text, size);
    if (!polys.length) continue;
    const raw = keep(new CrossSection(polys, 'NonZero'));
    if (raw.isEmpty()) continue;
    // halign="left" (pen origin at x), valign="center" (glyph bbox centered on y)
    const b = raw.bounds();
    const section = keep(raw.translate([p.x, p.y - (b.min[1] + b.max[1]) / 2]));
    const zBottom = topZ - CARVE_DEPTH;
    cutouts.push(keep(keep(section.extrude(CARVE_DEPTH + EPSILON)).translate([0, 0, zBottom])));
    textParts.push(keep(keep(section.extrude(CARVE_DEPTH + TEXT_RAISE)).translate([0, 0, zBottom])));
  }

  let qr: ManifoldT | null = null;
  const url = (input.qrUrl ?? '').trim();
  if (url) {
    const matrix = qrMatrix(url, QR_BORDER);
    const n = matrix.length;
    const total = n * QR_MODULE_SIZE;
    const minX = pos.qrCode.x - total / 2;
    const maxY = pos.qrCode.y + total / 2;
    // The QR sits on the back face. Mirror columns so it reads correctly
    // when the card is flipped over (the Python version came out mirrored).
    const rects: Vec2[][] = [];
    for (let row = 0; row < n; row++) {
      let col = 0;
      while (col < n) {
        if (!matrix[row][col]) { col++; continue; }
        const start = col;
        while (col < n && matrix[row][col]) col++;
        const x1 = minX + (n - col) * QR_MODULE_SIZE;
        const x2 = minX + (n - start) * QR_MODULE_SIZE;
        const y2 = maxY - row * QR_MODULE_SIZE;
        const y1 = y2 - QR_MODULE_SIZE;
        rects.push([[x1, y1], [x2, y1], [x2, y2], [x1, y2]]);
      }
    }
    const qrSection = keep(new CrossSection(rects, 'Positive'));
    cutouts.push(keep(keep(qrSection.extrude(CARVE_DEPTH + EPSILON)).translate([0, 0, -topZ - EPSILON])));
    qr = keep(qrSection.extrude(CARVE_DEPTH)).translate([0, 0, -topZ]);
  }

  if (cutouts.length) {
    const cutAll = keep(Manifold.union(cutouts));
    const carved = body.subtract(cutAll);
    body.delete();
    body = carved;
  }
  const text = textParts.length ? Manifold.union(textParts) : null;

  for (const g of garbage) g.delete();
  return { body, text, qr };
}

// --- 3MF export ------------------------------------------------------------

function meshXml(m: ManifoldT, id: number, name: string, pid: number, pindex: number): string {
  const mesh = m.getMesh();
  const { vertProperties: vp, triVerts: tv, numProp } = mesh;
  const parts: string[] = [];
  parts.push(`<object id="${id}" type="model" name="${name}" pid="${pid}" pindex="${pindex}"><mesh><vertices>`);
  const f = (v: number) => (Math.round(v * 1e5) / 1e5).toString();
  for (let i = 0; i < vp.length; i += numProp) {
    parts.push(`<vertex x="${f(vp[i])}" y="${f(vp[i + 1])}" z="${f(vp[i + 2])}"/>`);
  }
  parts.push('</vertices><triangles>');
  for (let i = 0; i < tv.length; i += 3) {
    parts.push(`<triangle v1="${tv[i]}" v2="${tv[i + 1]}" v3="${tv[i + 2]}"/>`);
  }
  parts.push('</triangles></mesh></object>');
  return parts.join('');
}

function hexColor(c: string): string {
  const s = c.replace('#', '');
  const full = s.length === 3 ? s.split('').map((x) => x + x).join('') : s;
  return `#${full.slice(0, 6).toUpperCase()}FF`;
}

/** Package the parts as one multi-part object so slicers keep them together. */
export function exportCard3MF(card: GeneratedCard, input: CardInput): Uint8Array {
  const pieces: { m: ManifoldT; name: string; mat: number }[] = [{ m: card.body, name: 'card_body', mat: 0 }];
  if (card.text) pieces.push({ m: card.text, name: 'text', mat: 1 });
  if (card.qr) pieces.push({ m: card.qr, name: 'qr_code', mat: 1 });

  const MAT_ID = 1;
  const objects = pieces.map((p, i) => meshXml(p.m, i + 2, p.name, MAT_ID, p.mat));
  const assemblyId = pieces.length + 2;
  // Slicers put z=0 on the bed; lift the card so it rests on it.
  const lift = CARD_THICKNESS / 2;
  const components = pieces.map((_, i) => `<component objectid="${i + 2}"/>`).join('');

  const model =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">' +
    '<metadata name="Application">PrintMyCard</metadata>' +
    '<resources>' +
    `<basematerials id="${MAT_ID}">` +
    `<base name="Card" displaycolor="${hexColor(input.color)}"/>` +
    `<base name="Text" displaycolor="${hexColor(input.fontColor)}"/>` +
    '</basematerials>' +
    objects.join('') +
    `<object id="${assemblyId}" type="model" name="business_card"><components>${components}</components></object>` +
    '</resources>' +
    `<build><item objectid="${assemblyId}" transform="1 0 0 0 1 0 0 0 1 0 0 ${lift}"/></build>` +
    '</model>';

  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>' +
    '</Types>';
  const rels =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>' +
    '</Relationships>';

  return zipSync({
    '[Content_Types].xml': strToU8(contentTypes),
    '_rels/.rels': strToU8(rels),
    '3D/3dmodel.model': strToU8(model),
  });
}

export function disposeCard(card: GeneratedCard) {
  card.body.delete();
  card.text?.delete();
  card.qr?.delete();
}
