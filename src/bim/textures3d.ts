import * as THREE from 'three';
import type { FloorTileKind, WallPhotoTheme } from './showcaseHouseEngine';

export interface ShowcaseTexturesBundle {
  floorTiles: Record<FloorTileKind, THREE.CanvasTexture>;
  floorBumps: Record<'marble' | 'wood' | 'grid' | 'mosaic', THREE.CanvasTexture>;
  toiletWallDado: THREE.CanvasTexture;
  roofWaterproof: THREE.CanvasTexture;
  switchboardFace: THREE.CanvasTexture;
  photoFrames: Record<WallPhotoTheme, THREE.CanvasTexture>;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  aniso: number,
  repeat = true
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.max(1, aniso);
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  t.needsUpdate = true;
  return t;
}

function finalizeLinearTex(canvas: HTMLCanvasElement, aniso: number): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.anisotropy = Math.max(1, aniso);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createMarbleLivingTile(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(101);
  ctx.fillStyle = '#F7F5F0';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle tile-to-tile warmth variation (2x2 large format slabs)
  for (let r = 0; r < 2; r++) {
    for (let col = 0; col < 2; col++) {
      const shade = 242 + Math.floor((rand() - 0.5) * 10);
      ctx.fillStyle = `rgb(${shade + 2}, ${shade}, ${shade - 5})`;
      ctx.fillRect(col * 256, r * 256, 256, 256);

      // Soft diagonal Calacatta veining
      ctx.save();
      ctx.beginPath();
      ctx.rect(col * 256, r * 256, 256, 256);
      ctx.clip();
      for (let v = 0; v < 5; v++) {
        ctx.beginPath();
        ctx.strokeStyle = v % 2 === 0 ? 'rgba(148,153,163,0.22)' : 'rgba(180,158,132,0.16)';
        ctx.lineWidth = 1.5 + rand() * 3.5;
        let x = col * 256 - 20 + rand() * 80;
        let y = r * 256 + rand() * 256;
        ctx.moveTo(x, y);
        for (let step = 0; step < 5; step++) {
          x += 55 + rand() * 25;
          y += (rand() - 0.45) * 55;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Hairline precision grout joints
  ctx.strokeStyle = '#D6D3CB';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 256, 256);
  ctx.strokeRect(256, 0, 256, 256);
  ctx.strokeRect(0, 256, 256, 256);
  ctx.strokeRect(256, 256, 256, 256);
  return finalizeColorTex(c, aniso);
}

function createWoodBedroomTile(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(202);
  ctx.fillStyle = '#B8895A';
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  for (let row = 0; row < 8; row++) {
    const offset = row % 2 === 0 ? 0 : 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      const y = row * plankH;
      const baseR = 178 + Math.floor((rand() - 0.5) * 28);
      const baseG = 135 + Math.floor((rand() - 0.5) * 24);
      const baseB = 90 + Math.floor((rand() - 0.5) * 18);
      ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      ctx.fillRect(x, y, 256, plankH);

      // Horizontal wood grain streaks
      for (let g = 0; g < 10; g++) {
        ctx.strokeStyle = `rgba(92,58,28,${0.08 + rand() * 0.14})`;
        ctx.lineWidth = 1 + rand() * 1.4;
        const gy = y + 4 + rand() * (plankH - 8);
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.bezierCurveTo(
          x + 85,
          gy + (rand() - 0.5) * 6,
          x + 170,
          gy + (rand() - 0.5) * 6,
          x + 256,
          gy + (rand() - 0.5) * 4
        );
        ctx.stroke();
      }
      ctx.strokeStyle = '#735032';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, 256, plankH);
    }
  }
  return finalizeColorTex(c, aniso);
}

function createKitchenStoneTile(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(303);
  ctx.fillStyle = '#E2E4E6';
  ctx.fillRect(0, 0, 512, 512);
  const size = 128;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      const dark = (r + col) % 2 === 1;
      const base = dark ? 196 : 226;
      const v = Math.floor((rand() - 0.5) * 10);
      ctx.fillStyle = `rgb(${base + v},${base + v - 2},${base + v - 4})`;
      ctx.fillRect(col * size, r * size, size, size);
      // Speckled stone anti-skid grain
      for (let s = 0; s < 45; s++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(100,116,139,0.16)' : 'rgba(255,255,255,0.22)';
        ctx.fillRect(col * size + rand() * size, r * size + rand() * size, 2.5, 2.5);
      }
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 3;
      ctx.strokeRect(col * size, r * size, size, size);
    }
  }
  return finalizeColorTex(c, aniso);
}

function createToiletMosaicTile(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(404);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, 0, 512, 512);
  const cell = 64;
  for (let r = 0; r < 8; r++) {
    for (let col = 0; col < 8; col++) {
      const pick = rand();
      ctx.fillStyle =
        pick < 0.16 ? '#93C5FD' : pick < 0.38 ? '#E2E8F0' : pick < 0.68 ? '#CBD5E1' : '#F1F5F9';
      ctx.fillRect(col * cell + 3, r * cell + 3, cell - 6, cell - 6);
      // Subtle anti-skid diagonal diamond relief dot
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(col * cell + 7, r * cell + 7, cell - 14, 4);
    }
  }
  return finalizeColorTex(c, aniso);
}

function createToiletWallDadoTile(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(505);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, 512, 512);

  const rowH = 64;
  const colW = 128;
  for (let r = 0; r < 8; r++) {
    const isAccentBand = r === 3;
    const offset = r % 2 === 0 ? 0 : 64;
    for (let col = -1; col < 5; col++) {
      const x = col * colW + offset;
      const y = r * rowH;
      if (isAccentBand) {
        ctx.fillStyle = (col + r) % 2 === 0 ? '#0284C7' : '#38BDF8';
        ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
        // Geometric highlighter line
        ctx.fillStyle = 'rgba(255,255,255,0.38)';
        ctx.fillRect(x + 8, y + rowH * 0.45, colW - 16, 4);
      } else {
        const s = 238 + Math.floor((rand() - 0.5) * 14);
        ctx.fillStyle = `rgb(${s - 4},${s + 2},${s + 6})`;
        ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
        // Subtle ceramic gloss sheen top band
        const grad = ctx.createLinearGradient(x, y, x, y + rowH);
        grad.addColorStop(0, 'rgba(255,255,255,0.45)');
        grad.addColorStop(0.35, 'rgba(255,255,255,0.0)');
        grad.addColorStop(1, 'rgba(100,116,139,0.08)');
        ctx.fillStyle = grad;
        ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      }
    }
  }
  return finalizeColorTex(c, aniso);
}

function createSitOutPaverTile(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(606);
  ctx.fillStyle = '#57534E';
  ctx.fillRect(0, 0, 512, 512);
  const s = 128;
  for (let r = 0; r < 4; r++) {
    const off = r % 2 === 0 ? 0 : 64;
    for (let col = -1; col < 5; col++) {
      const x = col * s + off;
      const y = r * s;
      const warm = rand() > 0.35;
      ctx.fillStyle = warm
        ? `rgb(${168 + Math.floor(rand() * 18)}, ${134 + Math.floor(rand() * 16)}, ${108 + Math.floor(rand() * 12)})`
        : `rgb(${135 + Math.floor(rand() * 18)}, ${132 + Math.floor(rand() * 14)}, ${126 + Math.floor(rand() * 12)})`;
      ctx.fillRect(x + 4, y + 4, s - 8, s - 8);
      for (let k = 0; k < 30; k++) {
        ctx.fillStyle = 'rgba(0,0,0,0.07)';
        ctx.fillRect(x + 6 + rand() * (s - 12), y + 6 + rand() * (s - 12), 4, 3);
      }
    }
  }
  return finalizeColorTex(c, aniso);
}

function createCorridorVitrifiedTile(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#EFEBE2';
  ctx.fillRect(0, 0, 512, 512);
  const s = 256;
  for (let r = 0; r < 2; r++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#F2EEE6' : '#E8E2D6';
      ctx.fillRect(col * s + 2, r * s + 2, s - 4, s - 4);
      // Corner diamond inlay accent
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.moveTo(col * s + 14, r * s + 2);
      ctx.lineTo(col * s + 26, r * s + 14);
      ctx.lineTo(col * s + 14, r * s + 26);
      ctx.lineTo(col * s + 2, r * s + 14);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#C7BFA9';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 256, 256);
  ctx.strokeRect(256, 0, 256, 256);
  ctx.strokeRect(0, 256, 256, 256);
  ctx.strokeRect(256, 256, 256, 256);
  return finalizeColorTex(c, aniso);
}

function createPlayEpdmTile(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(707);
  const palette = ['#4ADE80', '#22C55E', '#38BDF8', '#FBBF24'];
  const s = 128;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = palette[(r * 2 + col) % palette.length];
      ctx.fillRect(col * s + 2, r * s + 2, s - 4, s - 4);
      for (let k = 0; k < 55; k++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.12)';
        ctx.fillRect(col * s + 4 + rand() * (s - 8), r * s + 4 + rand() * (s - 8), 3, 3);
      }
    }
  }
  return finalizeColorTex(c, aniso);
}

function createRoofWaterproofTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#E0F2FE';
  ctx.fillRect(0, 0, 512, 512);
  // Reflective elastomeric solar-coat grid with subtle fibre crosshatch
  ctx.strokeStyle = 'rgba(14,165,233,0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  // Subtle waterproofing heat-weld roll seams
  ctx.strokeStyle = 'rgba(2,132,199,0.42)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();
  return finalizeColorTex(c, aniso);
}

function createGridBump(aniso: number, divs: number, lw: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#DCDCDC';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = lw;
  const step = 256 / divs;
  for (let i = 0; i <= divs; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(256, i * step);
    ctx.stroke();
  }
  return finalizeLinearTex(c, aniso);
}

function createSwitchboardFaceTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 220);
  // Crisp outer glass bezel
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, 512, 220);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(14, 14, 484, 192);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 484, 192);

  // 4 rocker switches on left
  for (let i = 0; i < 4; i++) {
    const sx = 34 + i * 52;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(sx, 48, 42, 124);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx, 48, 42, 124);
    // Neon indicator strip
    ctx.fillStyle = i < 2 ? '#22C55E' : '#64748B';
    ctx.fillRect(sx + 10, 62, 22, 6);
    // Subtle rocker shadow line
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(sx + 4, 108, 34, 4);
  }

  // Rotary fan speed regulator
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(250, 48, 72, 124);
  ctx.strokeStyle = '#CBD5E1';
  ctx.strokeRect(250, 48, 72, 124);
  ctx.beginPath();
  ctx.arc(286, 110, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#E2E8F0';
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(286, 110);
  ctx.lineTo(298, 94);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 4;
  ctx.stroke();

  // 3-pin universal socket
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(338, 48, 92, 124);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.strokeRect(338, 48, 92, 124);
  ctx.fillStyle = '#1E293B';
  // Top earth pin
  ctx.beginPath();
  ctx.arc(384, 80, 9, 0, Math.PI * 2);
  ctx.fill();
  // Live & Neutral pins
  ctx.beginPath();
  ctx.arc(364, 126, 7, 0, Math.PI * 2);
  ctx.arc(404, 126, 7, 0, Math.PI * 2);
  ctx.fill();

  // USB-C dual charging port module
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(442, 48, 40, 124);
  ctx.strokeStyle = '#CBD5E1';
  ctx.strokeRect(442, 48, 40, 124);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(452, 82, 20, 8);
  ctx.fillRect(452, 116, 20, 8);
  ctx.fillStyle = '#0EA5E9';
  ctx.fillRect(458, 144, 8, 4);

  return finalizeColorTex(c, aniso, false);
}

function createPhotoFrameArt(theme: WallPhotoTheme, aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 360);
  // Crisp off-white museum mat border
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, 512, 360);
  const px = 28;
  const py = 24;
  const pw = 512 - 56;
  const ph = 360 - 48;

  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();

  if (theme === 'coastal') {
    const sky = ctx.createLinearGradient(0, py, 0, py + ph);
    sky.addColorStop(0, '#0284C7');
    sky.addColorStop(0.55, '#7DD3FC');
    sky.addColorStop(0.6, '#FEF3C7');
    sky.addColorStop(1, '#0F766E');
    ctx.fillStyle = sky;
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(px + pw * 0.72, py + ph * 0.42, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0369A1';
    ctx.fillRect(px, py + ph * 0.58, pw, ph * 0.42);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(px, py + ph * 0.86, pw, ph * 0.14);
  } else if (theme === 'botanical') {
    ctx.fillStyle = '#ECFDF5';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#14532D';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(px + pw * 0.5, py + ph);
    ctx.quadraticCurveTo(px + pw * 0.46, py + ph * 0.5, px + pw * 0.52, py + 40);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const ly = py + 80 + i * 38;
      ctx.fillStyle = i % 2 === 0 ? '#15803D' : '#16A34A';
      ctx.beginPath();
      ctx.ellipse(px + pw * 0.5 + (i % 2 === 0 ? -52 : 52), ly, 58, 22, i % 2 === 0 ? -0.4 : 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme === 'mountain') {
    const bg = ctx.createLinearGradient(0, py, 0, py + ph);
    bg.addColorStop(0, '#FDE68A');
    bg.addColorStop(0.5, '#FCA5A5');
    bg.addColorStop(1, '#334155');
    ctx.fillStyle = bg;
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(px, py + ph);
    ctx.lineTo(px + 120, py + 110);
    ctx.lineTo(px + 240, py + ph);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(px + 140, py + ph);
    ctx.lineTo(px + 300, py + 80);
    ctx.lineTo(px + pw, py + ph);
    ctx.fill();
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(px + 300, py + 80);
    ctx.lineTo(px + 266, py + 132);
    ctx.lineTo(px + 332, py + 132);
    ctx.fill();
  } else if (theme === 'abstract') {
    ctx.fillStyle = '#F5EFE6';
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.arc(px + 140, py + 150, 95, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(px + 245, py + 70, 145, 200);
    ctx.fillStyle = '#0F766E';
    ctx.beginPath();
    ctx.moveTo(px + 180, py + 290);
    ctx.lineTo(px + 340, py + 160);
    ctx.lineTo(px + 420, py + 290);
    ctx.fill();
  } else if (theme === 'courtyard') {
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#D97706';
    ctx.fillRect(px, py + 190, pw, 122);
    ctx.fillStyle = '#78350F';
    ctx.fillRect(px + 65, py + 75, 326, 155);
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(px + 140, py + 115, 176, 115);
    ctx.fillStyle = '#15803D';
    ctx.beginPath();
    ctx.arc(px + 115, py + 205, 42, 0, Math.PI * 2);
    ctx.arc(px + 345, py + 205, 38, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // architectural monochrome sketch
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.strokeRect(px + 75, py + 85, 210, 180);
    ctx.fillStyle = '#334155';
    ctx.fillRect(px + 235, py + 55, 130, 210);
    ctx.fillStyle = '#D97706';
    ctx.fillRect(px + 115, py + 130, 85, 135);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(px + 250, py + 80 + i * 28);
      ctx.lineTo(px + 350, py + 80 + i * 28);
      ctx.stroke();
    }
  }

  ctx.restore();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);

  return finalizeColorTex(c, aniso, false);
}

export function createShowcaseTextures(maxAnisotropy: number): ShowcaseTexturesBundle {
  const floorTiles: Record<FloorTileKind, THREE.CanvasTexture> = {
    marble_living: createMarbleLivingTile(maxAnisotropy),
    wood_bedroom: createWoodBedroomTile(maxAnisotropy),
    kitchen_stone: createKitchenStoneTile(maxAnisotropy),
    toilet_mosaic: createToiletMosaicTile(maxAnisotropy),
    sit_out_paver: createSitOutPaverTile(maxAnisotropy),
    corridor_vitrified: createCorridorVitrifiedTile(maxAnisotropy),
    play_epdm: createPlayEpdmTile(maxAnisotropy),
  };

  const floorBumps = {
    marble: createGridBump(maxAnisotropy, 2, 2),
    wood: createGridBump(maxAnisotropy, 8, 2),
    grid: createGridBump(maxAnisotropy, 4, 3),
    mosaic: createGridBump(maxAnisotropy, 8, 4),
  };

  const toiletWallDado = createToiletWallDadoTile(maxAnisotropy);
  const roofWaterproof = createRoofWaterproofTexture(maxAnisotropy);
  const switchboardFace = createSwitchboardFaceTexture(maxAnisotropy);

  const photoFrames: Record<WallPhotoTheme, THREE.CanvasTexture> = {
    coastal: createPhotoFrameArt('coastal', maxAnisotropy),
    botanical: createPhotoFrameArt('botanical', maxAnisotropy),
    architectural: createPhotoFrameArt('architectural', maxAnisotropy),
    mountain: createPhotoFrameArt('mountain', maxAnisotropy),
    abstract: createPhotoFrameArt('abstract', maxAnisotropy),
    courtyard: createPhotoFrameArt('courtyard', maxAnisotropy),
  };

  return {
    floorTiles,
    floorBumps,
    toiletWallDado,
    roofWaterproof,
    switchboardFace,
    photoFrames,
    dispose: () => {
      Object.values(floorTiles).forEach((t) => t.dispose());
      Object.values(floorBumps).forEach((t) => t.dispose());
      toiletWallDado.dispose();
      roofWaterproof.dispose();
      switchboardFace.dispose();
      Object.values(photoFrames).forEach((t) => t.dispose());
    },
  };
}
