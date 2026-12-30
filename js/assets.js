// 寫實食材貼圖載入與像素級梅納反應（Maillard）多階段烤色預計算系統
import { INGREDIENTS } from './config.js?v=20261230c';

const ASSET_V = '20261230c';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(new Error(`Failed to load ${src}: ${err}`));
    const sep = src.includes('?') ? '&' : '?';
    img.src = `${src}${sep}v=${ASSET_V}`;
  });
}

function clamp(v, lo = 0, hi = 255) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Compute approximate normalized distance from transparent silhouette edge (0 = rim, 1 = deep interior)
function computeEdgeMap(alphaData, w, h) {
  const dist = new Float32Array(w * h);
  const INF = 1e6;
  for (let i = 0; i < w * h; i++) {
    dist[i] = alphaData[i * 4 + 3] > 28 ? INF : 0;
  }
  // Forward chamfer pass
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (dist[idx] === 0) continue;
      let d = dist[idx];
      const up = dist[idx - w] + 1;
      const left = dist[idx - 1] + 1;
      const ul = dist[idx - w - 1] + 1.414;
      const ur = dist[idx - w + 1] + 1.414;
      if (up < d) d = up;
      if (left < d) d = left;
      if (ul < d) d = ul;
      if (ur < d) d = ur;
      dist[idx] = d;
    }
  }
  // Backward chamfer pass
  let maxD = 1;
  for (let y = h - 2; y >= 1; y--) {
    const row = y * w;
    for (let x = w - 2; x >= 1; x--) {
      const idx = row + x;
      if (dist[idx] === 0) continue;
      let d = dist[idx];
      const dn = dist[idx + w] + 1;
      const rt = dist[idx + 1] + 1;
      const dl = dist[idx + w - 1] + 1.414;
      const dr = dist[idx + w + 1] + 1.414;
      if (dn < d) d = dn;
      if (rt < d) d = rt;
      if (dl < d) d = dl;
      if (dr < d) d = dr;
      dist[idx] = d;
      if (d < INF && d > maxD) maxD = d;
    }
  }
  const scale = Math.min(maxD, Math.min(w, h) * 0.22);
  for (let i = 0; i < w * h; i++) {
    dist[i] = Math.min(1, dist[i] / Math.max(1, scale));
  }
  return dist;
}

function generateCookedStage(baseCanvas, edgeMap, profile, stageIndex) {
  // stageIndex: 1 = medium-rare/half, 2 = perfectly grilled well/caramelized, 3 = burnt charcoal
  const w = baseCanvas.width;
  const h = baseCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  ctx.drawImage(baseCanvas, 0, 0);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Grill sear bar parameters (realistic iron grate scorch marks)
  const stripeSpacing = Math.max(22, Math.round(w * 0.14));
  const stripeWidth = stripeSpacing * 0.21;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a = data[i + 3];
      if (a < 8) continue;

      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

      // Edge browns faster & crisper than center
      const edgeProx = 1 - edgeMap[y * w + x];
      const crispEdge = edgeProx * edgeProx;

      // Subtle organic noise from coordinates (deterministic, crisp)
      const n = Math.sin(x * 0.17 + y * 0.11) * Math.cos(x * 0.09 - y * 0.19) * 0.5 + 0.5;

      // Diagonal grill sear lines
      const diag = (x * 0.86 + y * 0.51 + Math.sin(y * 0.06) * 2.5);
      const mod = ((diag % stripeSpacing) + stripeSpacing) % stripeSpacing;
      const distLine = Math.min(mod, stripeSpacing - mod);
      const searBand = Math.max(0, 1 - distLine / stripeWidth);
      const sear = searBand * searBand * (0.65 + 0.35 * n);

      let nr = r, ng = g, nb = b;

      if (profile === 'prawn') {
        // Raw grey-pearl prawn -> vivid mouth-watering coral-orange-red Japanese grilled ebi!
        if (stageIndex === 1) {
          // Half-cooked: lively warm coral-pink transition while keeping segment contrast
          nr = clamp(128 + lum * 138);
          ng = clamp(42 + lum * 124);
          nb = clamp(24 + lum * 78);
        } else if (stageIndex === 2) {
          // Perfectly grilled ebi: vibrant coral-vermilion shell & creamy-orange flesh + crisp sear marks
          const contrast = Math.pow(lum, 0.92);
          nr = clamp(148 + contrast * 122);
          ng = clamp(32 + contrast * 126);
          nb = clamp(10 + contrast * 58);
          const dark = sear * 0.44 + crispEdge * 0.20;
          nr = clamp(nr * (1 - dark * 0.48));
          ng = clamp(ng * (1 - dark * 0.68));
          nb = clamp(nb * (1 - dark * 0.78));
        } else {
          // Charred prawn: textured dark espresso-charcoal keeping shell relief
          const c = Math.pow(lum, 1.15);
          nr = clamp((36 + c * 74) * (1 - sear * 0.42));
          ng = clamp((16 + c * 32) * (1 - sear * 0.5));
          nb = clamp((11 + c * 20) * (1 - sear * 0.5));
        }
      } else if (profile === 'wagyu' || profile === 'gyutan') {
        // Preserve photographic snowflake marbling & fiber micro-contrast at every stage!
        const isFat = lum > 0.60 && sat < 0.40;
        if (stageIndex === 1) {
          // Medium-rare: rich seared rosy-mahogany lean + warm melting golden marbling
          if (isFat) {
            nr = clamp(r * 0.96);
            ng = clamp(g * 0.80);
            nb = clamp(b * 0.58);
          } else {
            nr = clamp(r * 0.82 + 12);
            ng = clamp(g * 0.52 + 4);
            nb = clamp(b * 0.36);
          }
          const e = crispEdge * 0.24 + sear * 0.20;
          nr = clamp(nr * (1 - e * 0.42));
          ng = clamp(ng * (1 - e * 0.58));
          nb = clamp(nb * (1 - e * 0.68));
        } else if (stageIndex === 2) {
          // Juicy Maillard caramelized mahogany-brown with gleaming amber marbling & dark sear stripes
          if (isFat) {
            nr = clamp(r * 0.84);
            ng = clamp(g * 0.54);
            nb = clamp(b * 0.24);
          } else {
            nr = clamp(r * 0.62 + 16);
            ng = clamp(g * 0.32 + 4);
            nb = clamp(b * 0.16);
          }
          const dark = sear * 0.52 + crispEdge * 0.30;
          nr = clamp(nr * (1 - dark * 0.54));
          ng = clamp(ng * (1 - dark * 0.68));
          nb = clamp(nb * (1 - dark * 0.76));
        } else {
          // Charred steak: textured dark espresso-charcoal (keeps marbling & sear crust texture!)
          const c = Math.pow(lum, 1.2);
          const v = 16 + c * 58 + n * 10;
          nr = clamp(v * 1.18 * (1 - crispEdge * 0.32) * (1 - sear * 0.45));
          ng = clamp(v * 0.82 * (1 - crispEdge * 0.35) * (1 - sear * 0.48));
          nb = clamp(v * 0.68 * (1 - crispEdge * 0.35) * (1 - sear * 0.48));
        }
      } else if (profile === 'pork') {
        const isFat = lum > 0.66 && sat < 0.32;
        if (stageIndex === 1) {
          nr = clamp(lum * 234 + (isFat ? 16 : 8));
          ng = clamp(lum * 180 + (isFat ? 6 : 0));
          nb = clamp(lum * 126);
          const e = crispEdge * 0.20 + sear * 0.18;
          nr = clamp(nr * (1 - e * 0.34));
          ng = clamp(ng * (1 - e * 0.52));
          nb = clamp(nb * (1 - e * 0.68));
        } else if (stageIndex === 2) {
          // Crispy golden-amber pork belly with glistening caramelized fat & crisp grill stripes
          if (isFat) {
            nr = clamp(r * 0.90);
            ng = clamp(g * 0.64);
            nb = clamp(b * 0.30);
          } else {
            nr = clamp(lum * 198 + 26);
            ng = clamp(lum * 112 + 8);
            nb = clamp(lum * 50);
          }
          const dark = sear * 0.48 + crispEdge * 0.34;
          nr = clamp(nr * (1 - dark * 0.48));
          ng = clamp(ng * (1 - dark * 0.65));
          nb = clamp(nb * (1 - dark * 0.76));
        } else {
          const v = 18 + Math.pow(lum, 1.2) * 58 + n * 10;
          nr = clamp(v * 1.16 * (1 - sear * 0.4));
          ng = clamp(v * 0.80 * (1 - sear * 0.42));
          nb = clamp(v * 0.62 * (1 - sear * 0.42));
        }
      } else if (profile === 'chicken') {
        if (stageIndex === 1) {
          nr = clamp(lum * 242 + 12);
          ng = clamp(lum * 198 + 4);
          nb = clamp(lum * 134);
          const e = crispEdge * 0.22 + sear * 0.18;
          nr = clamp(nr * (1 - e * 0.32));
          ng = clamp(ng * (1 - e * 0.50));
          nb = clamp(nb * (1 - e * 0.68));
        } else if (stageIndex === 2) {
          nr = clamp(lum * 212 + 24);
          ng = clamp(lum * 128 + 8);
          nb = clamp(lum * 48);
          const dark = sear * 0.46 + crispEdge * 0.36;
          nr = clamp(nr * (1 - dark * 0.46));
          ng = clamp(ng * (1 - dark * 0.64));
          nb = clamp(nb * (1 - dark * 0.78));
        } else {
          const v = 18 + Math.pow(lum, 1.2) * 56 + n * 9;
          nr = clamp(v * 1.18 * (1 - sear * 0.38));
          ng = clamp(v * 0.80 * (1 - sear * 0.4));
          nb = clamp(v * 0.60 * (1 - sear * 0.4));
        }
      } else if (profile === 'sausage') {
        if (stageIndex === 1) {
          nr = clamp(r * 0.92 + 12);
          ng = clamp(g * 0.62);
          nb = clamp(b * 0.40);
          const e = crispEdge * 0.18 + sear * 0.16;
          nr = clamp(nr * (1 - e * 0.38));
          ng = clamp(ng * (1 - e * 0.56));
          nb = clamp(nb * (1 - e * 0.68));
        } else if (stageIndex === 2) {
          nr = clamp(r * 0.78 + 14);
          ng = clamp(g * 0.36);
          nb = clamp(b * 0.17);
          const slitBoost = lum < 0.38 ? 0.36 : 0;
          const dark = sear * 0.48 + crispEdge * 0.26 + slitBoost;
          nr = clamp(nr * (1 - dark * 0.48));
          ng = clamp(ng * (1 - dark * 0.65));
          nb = clamp(nb * (1 - dark * 0.74));
        } else {
          const v = 16 + Math.pow(lum, 1.2) * 52;
          nr = clamp(v * 1.24 * (1 - sear * 0.38));
          ng = clamp(v * 0.74 * (1 - sear * 0.4));
          nb = clamp(v * 0.58 * (1 - sear * 0.4));
        }
      } else {
        // shiitake mushroom
        if (stageIndex === 1) {
          nr = clamp(r * 0.92);
          ng = clamp(g * 0.77);
          nb = clamp(b * 0.54);
          const e = crispEdge * 0.20 + sear * 0.16;
          nr = clamp(nr * (1 - e * 0.34));
          ng = clamp(ng * (1 - e * 0.50));
          nb = clamp(nb * (1 - e * 0.64));
        } else if (stageIndex === 2) {
          nr = clamp(r * 0.72);
          ng = clamp(g * 0.48);
          nb = clamp(b * 0.23);
          const dark = sear * 0.44 + crispEdge * 0.32;
          nr = clamp(nr * (1 - dark * 0.44));
          ng = clamp(ng * (1 - dark * 0.60));
          nb = clamp(nb * (1 - dark * 0.72));
        } else {
          const v = 16 + Math.pow(lum, 1.2) * 48;
          nr = clamp(v * 1.12);
          ng = clamp(v * 0.84);
          nb = clamp(v * 0.68);
        }
      }

      data[i] = nr;
      data[i + 1] = ng;
      data[i + 2] = nb;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}

// Create a solid white silhouette mask for clipping dynamic sauces & sheen accurately
function buildMaskCanvas(baseCanvas) {
  const c = document.createElement('canvas');
  c.width = baseCanvas.width;
  c.height = baseCanvas.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(baseCanvas, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

// Build all 4 Maillard cooking stages + darkened 3D side-thickness canvas for a single face image
function buildFaceStages(img, w, h, cookProfile) {
  const stage0 = document.createElement('canvas');
  stage0.width = w;
  stage0.height = h;
  const s0ctx = stage0.getContext('2d', { willReadFrequently: true });
  s0ctx.drawImage(img, 0, 0, w, h);

  const rawData = s0ctx.getImageData(0, 0, w, h).data;
  const edgeMap = computeEdgeMap(rawData, w, h);

  const stage1 = generateCookedStage(stage0, edgeMap, cookProfile, 1);
  const stage2 = generateCookedStage(stage0, edgeMap, cookProfile, 2);
  const stage3 = generateCookedStage(stage0, edgeMap, cookProfile, 3);
  return [stage0, stage1, stage2, stage3];
}

export class AssetManager {
  constructor() {
    this.ingredients = {};
    this.charcoalImg = null;
    this.woodImg = null;
    this.plateImg = null;
    this.ready = false;
  }

  async loadAll(onProgress) {
    const total = INGREDIENTS.length * 2 + 3;
    let loaded = 0;
    const tick = () => {
      loaded++;
      if (onProgress) onProgress(loaded / total);
    };

    const [charcoal, wood, plate] = await Promise.all([
      loadImage('assets/sprites/charcoal_bed.jpg').then((i) => { tick(); return i; }),
      loadImage('assets/sprites/wood_table.jpg').then((i) => { tick(); return i; }),
      loadImage('assets/sprites/plate_ceramic.png').then((i) => { tick(); return i; }),
    ]);

    this.charcoalImg = charcoal;
    this.woodImg = wood;
    this.plateImg = plate;

    await Promise.all(
      INGREDIENTS.map(async (ing) => {
        const [frontImg, backImg] = await Promise.all([
          loadImage(ing.sprite).then((i) => { tick(); return i; }),
          loadImage(ing.spriteBack || ing.sprite).then((i) => { tick(); return i; }),
        ]);

        const maxDim = 260;
        const scale = Math.min(1, maxDim / Math.max(frontImg.width, frontImg.height));
        const w = Math.max(48, Math.round(frontImg.width * scale));
        const h = Math.max(48, Math.round(frontImg.height * scale));

        const frontStages = buildFaceStages(frontImg, w, h, ing.cookProfile);
        const backStages = buildFaceStages(backImg, w, h, ing.cookProfile);
        const mask = buildMaskCanvas(frontStages[0]);

        this.ingredients[ing.id] = {
          rawImg: frontImg,
          backImg,
          w,
          h,
          stages: frontStages,
          faces: [frontStages, backStages],
          mask,
        };
      })
    );

    this.ready = true;
  }
}
