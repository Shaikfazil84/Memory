import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

export function configureColorTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function configureDataTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function createOakWoodTexture(maxAnisotropy = 4, dark = false): THREE.CanvasTexture {
  const key = `wood_${dark ? 'dark' : 'warm'}_${maxAnisotropy}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = dark ? '#4d3222' : '#8b5e3c';
  ctx.fillRect(0, 0, 512, 512);

  const plankHeight = 64;
  for (let row = 0; row < 8; row++) {
    const y = row * plankHeight;
    const toneShift = ((row * 37) % 18) - 9;
    ctx.fillStyle = dark
      ? `rgb(${74 + toneShift}, ${48 + Math.floor(toneShift * 0.6)}, ${33 + Math.floor(toneShift * 0.4)})`
      : `rgb(${142 + toneShift}, ${96 + Math.floor(toneShift * 0.7)}, ${62 + Math.floor(toneShift * 0.5)})`;
    ctx.fillRect(0, y, 512, plankHeight - 2);

    // Subtle wood grain fibers
    ctx.strokeStyle = dark ? 'rgba(28, 16, 10, 0.25)' : 'rgba(92, 55, 28, 0.22)';
    ctx.lineWidth = 1.2;
    for (let g = 0; g < 14; g++) {
      const gy = y + 4 + g * 4.2;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + ((g % 3) - 1) * 3, 340, gy - ((g % 2) - 0.5) * 3, 512, gy);
      ctx.stroke();
    }

    // Plank seam
    ctx.fillStyle = 'rgba(20, 12, 8, 0.45)';
    ctx.fillRect(0, y + plankHeight - 2, 512, 2);
    const jointX = ((row * 193) % 420) + 40;
    ctx.fillRect(jointX, y, 2, plankHeight);
  }

  const tex = configureColorTexture(canvas, 4, 4, maxAnisotropy);
  textureCache.set(key, tex);
  return tex;
}

export function createMarbleTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const key = `marble_${maxAnisotropy}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#f4ede8');
  grad.addColorStop(0.5, '#ebe1d9');
  grad.addColorStop(1, '#e3d6cc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(176, 152, 138, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    let x = (i * 47) % 512;
    let y = 0;
    ctx.moveTo(x, y);
    while (y < 512) {
      y += 42;
      x += Math.sin(y * 0.03 + i) * 24;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Tile grout lines
  ctx.strokeStyle = 'rgba(150, 130, 118, 0.28)';
  ctx.lineWidth = 2;
  for (let p = 128; p < 512; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  const tex = configureColorTexture(canvas, 3, 3, maxAnisotropy);
  textureCache.set(key, tex);
  return tex;
}

export function createGrassTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const key = `grass_v2_${maxAnisotropy}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b6436';
  ctx.fillRect(0, 0, 512, 512);

  // Soft mottled turf patches (deterministic pseudo-random via sin hash, zero moire striping)
  const hash = (n: number) => {
    const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
    return s - Math.floor(s);
  };

  for (let i = 0; i < 420; i++) {
    const x = hash(i * 3 + 1) * 512;
    const y = hash(i * 3 + 2) * 512;
    const r = 16 + hash(i * 3 + 3) * 34;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(78, 122, 66, 0.14)' : 'rgba(42, 76, 39, 0.14)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 3600; i++) {
    const x = hash(i * 5 + 11) * 512;
    const y = hash(i * 5 + 17) * 512;
    const h = 4 + hash(i * 5 + 23) * 6;
    const shade = i % 3 === 0 ? 'rgba(104, 152, 86, 0.42)' : i % 3 === 1 ? 'rgba(52, 88, 48, 0.45)' : 'rgba(84, 130, 72, 0.38)';
    ctx.strokeStyle = shade;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (hash(i * 5 + 29) - 0.5) * 3, y - h);
    ctx.stroke();
  }

  const tex = configureColorTexture(canvas, 10, 10, maxAnisotropy);
  textureCache.set(key, tex);
  return tex;
}

export function createHeartParticleTexture(): THREE.CanvasTexture {
  const key = 'particle_heart';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  const grad = ctx.createRadialGradient(64, 62, 10, 64, 62, 54);
  grad.addColorStop(0, '#ffd6e2');
  grad.addColorStop(0.55, '#ff7499');
  grad.addColorStop(1, '#e13b6c');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(64, 106);
  ctx.bezierCurveTo(20, 78, 12, 46, 32, 28);
  ctx.bezierCurveTo(46, 16, 60, 26, 64, 38);
  ctx.bezierCurveTo(68, 26, 82, 16, 96, 28);
  ctx.bezierCurveTo(116, 46, 108, 78, 64, 106);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function createSoftDotTexture(): THREE.CanvasTexture {
  const key = 'particle_soft_dot';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.75)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function createRugTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const key = `rug_${maxAnisotropy}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e7ddd3';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven noise
  for (let y = 0; y < 512; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(180,158,144,0.16)' : 'rgba(255,250,245,0.22)';
    ctx.fillRect(0, y, 512, 2);
  }

  // Ornamental border
  ctx.strokeStyle = '#a86f68';
  ctx.lineWidth = 14;
  ctx.strokeRect(24, 24, 464, 464);
  ctx.strokeStyle = '#c8a878';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, 428, 428);

  const tex = configureColorTexture(canvas, 1, 1, maxAnisotropy);
  textureCache.set(key, tex);
  return tex;
}

export function createMemoryFallbackTexture(
  slotIndex: number,
  title: string,
  subtitle: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  const palettes = [
    ['#4a2335', '#b9697b', '#f7d6c4'],
    ['#2a2d43', '#7f6a93', '#f2d3c2'],
    ['#3b2c2a', '#a86454', '#f6decb'],
    ['#26383b', '#5d8a82', '#e9dfd0'],
    ['#452936', '#c27d72', '#fbe6d4'],
  ];
  const pal = palettes[(slotIndex - 1) % palettes.length];

  const grad = ctx.createLinearGradient(0, 0, 512, 384);
  grad.addColorStop(0, pal[0]);
  grad.addColorStop(0.55, pal[1]);
  grad.addColorStop(1, pal[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 384);

  // Soft glowing sun/moon silhouette
  ctx.fillStyle = 'rgba(255, 242, 224, 0.28)';
  ctx.beginPath();
  ctx.arc(256, 155, 76, 0, Math.PI * 2);
  ctx.fill();

  // Gentle rolling hills silhouette
  ctx.fillStyle = 'rgba(24, 14, 20, 0.36)';
  ctx.beginPath();
  ctx.moveTo(0, 310);
  ctx.quadraticCurveTo(140, 245, 290, 285);
  ctx.quadraticCurveTo(410, 315, 512, 260);
  ctx.lineTo(512, 384);
  ctx.lineTo(0, 384);
  ctx.closePath();
  ctx.fill();

  // Inner gallery mat frame
  ctx.strokeStyle = 'rgba(255, 240, 228, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 472, 344);

  ctx.fillStyle = 'rgba(255, 248, 244, 0.9)';
  ctx.font = '600 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Memory ${String(slotIndex).padStart(2, '0')}`, 256, 66);

  ctx.fillStyle = '#fff9f5';
  ctx.font = '600 28px Georgia, serif';
  ctx.fillText(title.slice(0, 28), 256, 215);

  ctx.fillStyle = 'rgba(255, 242, 236, 0.85)';
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText(subtitle.slice(0, 42), 256, 250);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createFlagstonePathTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const key = `flagstone_v1_${maxAnisotropy}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Earthy mortar/moss bed
  ctx.fillStyle = '#5f5b52';
  ctx.fillRect(0, 0, 512, 512);

  const hash = (n: number) => {
    const s = Math.sin(n * 19.313 + 91.711) * 43758.5453;
    return s - Math.floor(s);
  };

  // Subtle moss & soil flecks in mortar
  for (let i = 0; i < 650; i++) {
    const x = hash(i * 3 + 1) * 512;
    const y = hash(i * 3 + 2) * 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(88, 108, 68, 0.34)' : 'rgba(66, 58, 49, 0.3)';
    ctx.beginPath();
    ctx.arc(x, y, 2 + hash(i * 3 + 3) * 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Irregular sun-warmed pale grey/cream flagstones
  const stones = [
    { x: 90, y: 80, rx: 74, ry: 52, rot: 0.14, c: '#d8d3c9' },
    { x: 258, y: 74, rx: 82, ry: 56, rot: -0.1, c: '#c8c3ba' },
    { x: 425, y: 86, rx: 72, ry: 54, rot: 0.18, c: '#dcd7cd' },
    { x: 64, y: 215, rx: 56, ry: 64, rot: -0.16, c: '#c5bfb5' },
    { x: 205, y: 204, rx: 88, ry: 58, rot: 0.08, c: '#e0dbd1' },
    { x: 372, y: 216, rx: 84, ry: 60, rot: -0.12, c: '#cbc6bd' },
    { x: 118, y: 344, rx: 92, ry: 56, rot: 0.12, c: '#d2cdc4' },
    { x: 288, y: 340, rx: 76, ry: 58, rot: -0.15, c: '#e3ded4' },
    { x: 444, y: 344, rx: 62, ry: 56, rot: 0.1, c: '#c9c4bb' },
    { x: 88, y: 462, rx: 78, ry: 44, rot: -0.08, c: '#dbd6cc' },
    { x: 254, y: 458, rx: 84, ry: 46, rot: 0.09, c: '#c4bfb6' },
    { x: 422, y: 460, rx: 74, ry: 44, rot: -0.14, c: '#d7d2c8' },
  ];

  for (let s = 0; s < stones.length; s++) {
    const st = stones[s];
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(st.rot);

    // Beveled stone shadow
    ctx.fillStyle = 'rgba(42, 38, 34, 0.42)';
    ctx.beginPath();
    ctx.ellipse(3, 5, st.rx, st.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flagstone body
    const grad = ctx.createRadialGradient(-st.rx * 0.25, -st.ry * 0.25, 6, 0, 0, st.rx);
    grad.addColorStop(0, '#ece8df');
    grad.addColorStop(0.65, st.c);
    grad.addColorStop(1, '#ada79d');
    ctx.fillStyle = grad;

    ctx.beginPath();
    for (let a = 0; a < 10; a++) {
      const ang = (a / 10) * Math.PI * 2;
      const wobble = 0.9 + hash(s * 31 + a) * 0.18;
      const px = Math.cos(ang) * st.rx * wobble;
      const py = Math.sin(ang) * st.ry * wobble;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Fine stone grain
    ctx.fillStyle = 'rgba(110, 102, 92, 0.12)';
    for (let g = 0; g < 18; g++) {
      const gx = (hash(s * 71 + g * 2) - 0.5) * st.rx * 1.2;
      const gy = (hash(s * 71 + g * 2 + 1) - 0.5) * st.ry * 1.2;
      ctx.fillRect(gx, gy, 3, 2);
    }
    ctx.restore();
  }

  const tex = configureColorTexture(canvas, 2, 7, maxAnisotropy);
  textureCache.set(key, tex);
  return tex;
}

export function createButterflyWingTexture(): THREE.CanvasTexture {
  const key = 'butterfly_wing_v1';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  // Wing anchored on right edge (x = 122) so leftWing hinges cleanly at body center
  const grad = ctx.createRadialGradient(84, 54, 8, 66, 64, 72);
  grad.addColorStop(0, '#fff4e6');
  grad.addColorStop(0.45, '#ff9ebb');
  grad.addColorStop(0.85, '#e84c82');
  grad.addColorStop(1, '#78224b');

  // Forewing + Hindwing silhouette
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(124, 54);
  ctx.bezierCurveTo(106, 12, 34, 6, 14, 34);
  ctx.bezierCurveTo(4, 50, 26, 72, 66, 72);
  ctx.bezierCurveTo(28, 78, 20, 110, 48, 118);
  ctx.bezierCurveTo(78, 126, 112, 98, 124, 72);
  ctx.closePath();
  ctx.fill();

  // Delicate dark vein accents & pearl spots
  ctx.strokeStyle = 'rgba(92, 22, 54, 0.55)';
  ctx.lineWidth = 2;
  for (const [tx, ty] of [
    [32, 34],
    [28, 54],
    [46, 98],
    [76, 108],
  ]) {
    ctx.beginPath();
    ctx.moveTo(120, 62);
    ctx.quadraticCurveTo(76, (62 + ty) * 0.5, tx, ty);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255, 245, 232, 0.85)';
  for (const [sx, sy, sr] of [
    [24, 36, 4.2],
    [19, 48, 3.2],
    [44, 108, 3.8],
  ]) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function createCenterGlowTexture(): THREE.CanvasTexture {
  const key = 'center_pedestal_glow';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 122);
  grad.addColorStop(0, 'rgba(255, 224, 175, 0.72)');
  grad.addColorStop(0.42, 'rgba(255, 148, 186, 0.35)');
  grad.addColorStop(0.78, 'rgba(226, 98, 148, 0.1)');
  grad.addColorStop(1, 'rgba(226, 98, 148, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function createLimestoneAshlarTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const key = `limestone_ashlar_v1_${maxAnisotropy}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ebe4da';
  ctx.fillRect(0, 0, 512, 512);

  const hash = (n: number) => {
    const s = Math.sin(n * 17.137 + 53.91) * 43758.5453;
    return s - Math.floor(s);
  };

  const rows = 8;
  const rowH = 512 / rows;
  const cols = 4;
  const colW = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 228 + Math.floor((hash(r * 13 + c * 7) - 0.5) * 14);
      ctx.fillStyle = `rgb(${shade}, ${shade - 6}, ${shade - 13})`;
      ctx.fillRect(c * colW + offset + 1, r * rowH + 1, colW - 2, rowH - 2);
    }
    ctx.fillStyle = 'rgba(130, 118, 106, 0.28)';
    ctx.fillRect(0, r * rowH, 512, 2);
  }

  for (let i = 0; i < 900; i++) {
    const x = hash(i * 3 + 1) * 512;
    const y = hash(i * 3 + 2) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(170, 158, 144, 0.14)' : 'rgba(255, 252, 246, 0.18)';
    ctx.fillRect(x, y, 2 + hash(i * 3 + 3) * 6, 1.5);
  }

  const tex = configureColorTexture(canvas, 3, 2, maxAnisotropy);
  textureCache.set(key, tex);
  return tex;
}

export function createRusticatedStoneBaseTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const key = `rusticated_stone_base_v1_${maxAnisotropy}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7c746b';
  ctx.fillRect(0, 0, 512, 256);

  const hash = (n: number) => {
    const s = Math.sin(n * 23.17 + 89.43) * 43758.5453;
    return s - Math.floor(s);
  };

  const rows = 4;
  const rowH = 256 / rows;
  const cols = 6;
  const colW = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      const v = 136 + Math.floor((hash(r * 19 + c * 11) - 0.5) * 28);
      ctx.fillStyle = `rgb(${v + 4}, ${v - 2}, ${v - 10})`;
      ctx.fillRect(bx + 3, by + 3, colW - 6, rowH - 6);

      ctx.strokeStyle = 'rgba(225, 218, 208, 0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 4, by + 4, colW - 8, rowH - 8);
    }
  }

  for (let i = 0; i < 650; i++) {
    const x = hash(i * 5 + 1) * 512;
    const y = hash(i * 5 + 2) * 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(65, 58, 50, 0.16)' : 'rgba(210, 200, 186, 0.14)';
    ctx.fillRect(x, y, 4, 3);
  }

  const tex = configureColorTexture(canvas, 4, 1, maxAnisotropy);
  textureCache.set(key, tex);
  return tex;
}

export function createSlateRoofTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const key = `slate_roof_v1_${maxAnisotropy}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3f454d';
  ctx.fillRect(0, 0, 512, 512);

  const hash = (n: number) => {
    const s = Math.sin(n * 31.11 + 41.73) * 43758.5453;
    return s - Math.floor(s);
  };

  const rows = 12;
  const cols = 10;
  const rowH = 512 / rows;
  const colW = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const sx = c * colW + offset;
      const sy = r * rowH;
      const v = 74 + Math.floor((hash(r * 29 + c * 17) - 0.5) * 24);
      ctx.fillStyle = `rgb(${v}, ${v + 5}, ${v + 12})`;
      ctx.beginPath();
      ctx.moveTo(sx + 1, sy);
      ctx.lineTo(sx + colW - 1, sy);
      ctx.lineTo(sx + colW - 1, sy + rowH - 5);
      ctx.lineTo(sx + colW * 0.5, sy + rowH);
      ctx.lineTo(sx + 1, sy + rowH - 5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(24, 28, 34, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  const tex = configureColorTexture(canvas, 5, 2, maxAnisotropy);
  textureCache.set(key, tex);
  return tex;
}

export function createWroughtIronBalconyTexture(): THREE.CanvasTexture {
  const key = 'wrought_iron_balcony_v1';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);

  ctx.strokeStyle = '#1b1d22';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 6, 248, 116);

  ctx.lineWidth = 4;
  for (let x = 28; x <= 228; x += 25) {
    ctx.beginPath();
    ctx.moveTo(x, 8);
    ctx.lineTo(x, 120);
    ctx.stroke();
  }

  for (const cx of [64, 128, 192]) {
    ctx.beginPath();
    ctx.arc(cx, 64, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 18, 64, 12, 0, Math.PI * 2);
    ctx.arc(cx + 18, 64, 12, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

const pbrCache = new Map<string, PBRTextureSet>();

function detHash(n: number): number {
  const s = Math.sin(n * 19.731 + 73.117) * 43758.5453;
  return s - Math.floor(s);
}

export function createOakWoodPBR(
  maxAnisotropy = 4,
  variant: 'warm' | 'walnut' | 'herringbone' = 'warm',
  repeatX = 4,
  repeatY = 4,
): PBRTextureSet {
  const key = `pbr_oak_${variant}_${repeatX}_${repeatY}_${maxAnisotropy}`;
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 512;
  const cCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  cCanvas.width = bCanvas.width = rCanvas.width = size;
  cCanvas.height = bCanvas.height = rCanvas.height = size;

  const cCtx = cCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  if (variant === 'herringbone') {
    cCtx.fillStyle = '#5c3c29';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#a8a8a8';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#555555';
    rCtx.fillRect(0, 0, size, size);

    const cols = 8;
    const rows = 16;
    const pw = size / cols;
    const ph = size / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = c * pw;
        const py = r * ph;
        const idx = r * cols + c;
        const shift = (detHash(idx * 7) - 0.5) * 24;
        const isLight = (r + c) % 2 === 0;
        const baseR = (isLight ? 104 : 84) + shift;
        const baseG = (isLight ? 68 : 54) + shift * 0.65;
        const baseB = (isLight ? 44 : 35) + shift * 0.45;

        cCtx.fillStyle = `rgb(${Math.round(baseR)}, ${Math.round(baseG)}, ${Math.round(baseB)})`;
        cCtx.fillRect(px + 1, py + 1, pw - 2, ph - 2);

        const roughVal = Math.round(74 + detHash(idx * 11) * 32);
        rCtx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
        rCtx.fillRect(px + 1, py + 1, pw - 2, ph - 2);

        bCtx.fillStyle = '#d8d8d8';
        bCtx.fillRect(px + 1, py + 1, pw - 2, ph - 2);

        // Diagonal/cross grain
        cCtx.strokeStyle = 'rgba(34, 18, 10, 0.24)';
        bCtx.strokeStyle = 'rgba(130, 130, 130, 0.45)';
        cCtx.lineWidth = 1;
        bCtx.lineWidth = 1;
        for (let g = 0; g < 6; g++) {
          const gy = py + 4 + g * (ph / 7);
          cCtx.beginPath();
          bCtx.beginPath();
          if (isLight) {
            cCtx.moveTo(px + 2, gy);
            cCtx.lineTo(px + pw - 2, gy + (detHash(idx + g) - 0.5) * 3);
            bCtx.moveTo(px + 2, gy);
            bCtx.lineTo(px + pw - 2, gy + (detHash(idx + g) - 0.5) * 3);
          } else {
            const gx = px + 4 + g * (pw / 7);
            cCtx.moveTo(gx, py + 2);
            cCtx.lineTo(gx + (detHash(idx + g) - 0.5) * 3, py + ph - 2);
            bCtx.moveTo(gx, py + 2);
            bCtx.lineTo(gx + (detHash(idx + g) - 0.5) * 3, py + ph - 2);
          }
          cCtx.stroke();
          bCtx.stroke();
        }

        // Chamfered micro-bevel seam
        cCtx.strokeStyle = 'rgba(26, 14, 8, 0.55)';
        cCtx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
        bCtx.strokeStyle = '#383838';
        bCtx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
        rCtx.strokeStyle = '#c8c8c8';
        rCtx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
      }
    }
  } else {
    const isWalnut = variant === 'walnut';
    const plankCount = 6;
    const plankH = size / plankCount;

    cCtx.fillStyle = isWalnut ? '#4e3324' : '#9c714c';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#cfcfcf';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = isWalnut ? '#5e5e5e' : '#6c6c6c';
    rCtx.fillRect(0, 0, size, size);

    for (let row = 0; row < plankCount; row++) {
      const y = row * plankH;
      const jointX = Math.floor(detHash(row * 17 + 5) * 360 + 70);
      const segments = [
        { x: 0, w: jointX, id: row * 2 },
        { x: jointX, w: size - jointX, id: row * 2 + 1 },
      ];

      for (const seg of segments) {
        const tone = (detHash(seg.id * 13 + 3) - 0.5) * 24;
        const r = (isWalnut ? 84 : 158) + tone;
        const g = (isWalnut ? 55 : 114) + tone * 0.72;
        const b = (isWalnut ? 39 : 76) + tone * 0.5;

        const grad = cCtx.createLinearGradient(seg.x, y, seg.x, y + plankH);
        grad.addColorStop(0, `rgb(${Math.round(r + 6)}, ${Math.round(g + 4)}, ${Math.round(b + 3)})`);
        grad.addColorStop(0.5, `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`);
        grad.addColorStop(1, `rgb(${Math.round(r - 7)}, ${Math.round(g - 5)}, ${Math.round(b - 4)})`);
        cCtx.fillStyle = grad;
        cCtx.fillRect(seg.x + 1, y + 1, seg.w - 2, plankH - 2);

        const roughBase = Math.round((isWalnut ? 84 : 94) + (detHash(seg.id * 29) - 0.5) * 24);
        rCtx.fillStyle = `rgb(${roughBase}, ${roughBase}, ${roughBase})`;
        rCtx.fillRect(seg.x + 1, y + 1, seg.w - 2, plankH - 2);

        bCtx.fillStyle = '#dadada';
        bCtx.fillRect(seg.x + 1, y + 1, seg.w - 2, plankH - 2);

        // Organic wood grain cathedral & fiber waves
        for (let gIdx = 0; gIdx < 24; gIdx++) {
          const gy = y + 3 + (gIdx / 24) * (plankH - 6);
          const wave = (detHash(seg.id * 41 + gIdx) - 0.5) * 7;
          const alpha = 0.08 + detHash(seg.id * 53 + gIdx) * 0.16;
          cCtx.strokeStyle = isWalnut
            ? `rgba(28, 15, 8, ${alpha})`
            : `rgba(92, 56, 30, ${alpha})`;
          cCtx.lineWidth = gIdx % 5 === 0 ? 1.8 : 1.0;
          cCtx.beginPath();
          cCtx.moveTo(seg.x + 1, gy);
          cCtx.bezierCurveTo(
            seg.x + seg.w * 0.33,
            gy + wave,
            seg.x + seg.w * 0.66,
            gy - wave * 0.8,
            seg.x + seg.w - 1,
            gy + (detHash(gIdx * 3) - 0.5) * 2,
          );
          cCtx.stroke();

          bCtx.strokeStyle = `rgba(120, 120, 120, ${alpha * 1.8})`;
          bCtx.lineWidth = 1.1;
          bCtx.beginPath();
          bCtx.moveTo(seg.x + 1, gy);
          bCtx.bezierCurveTo(
            seg.x + seg.w * 0.33,
            gy + wave,
            seg.x + seg.w * 0.66,
            gy - wave * 0.8,
            seg.x + seg.w - 1,
            gy,
          );
          bCtx.stroke();

          if (gIdx % 3 === 0) {
            rCtx.strokeStyle = 'rgba(145, 145, 145, 0.25)';
            rCtx.lineWidth = 1.2;
            rCtx.beginPath();
            rCtx.moveTo(seg.x + 1, gy);
            rCtx.lineTo(seg.x + seg.w - 1, gy);
            rCtx.stroke();
          }
        }

        // Subtle oak knot on every few planks
        if (detHash(seg.id * 71) > 0.55) {
          const kx = seg.x + 28 + detHash(seg.id * 83) * Math.max(20, seg.w - 56);
          const ky = y + 18 + detHash(seg.id * 89) * (plankH - 36);
          cCtx.fillStyle = isWalnut ? 'rgba(30, 17, 10, 0.36)' : 'rgba(98, 60, 32, 0.32)';
          cCtx.beginPath();
          cCtx.ellipse(kx, ky, 9, 4.5, 0.08, 0, Math.PI * 2);
          cCtx.fill();
          bCtx.fillStyle = 'rgba(90, 90, 90, 0.5)';
          bCtx.beginPath();
          bCtx.ellipse(kx, ky, 9, 4.5, 0.08, 0, Math.PI * 2);
          bCtx.fill();
        }
      }

      // Micro-bevel plank seams
      cCtx.fillStyle = 'rgba(24, 14, 8, 0.55)';
      cCtx.fillRect(0, y + plankH - 2, size, 2);
      cCtx.fillRect(jointX - 1, y, 2, plankH);

      bCtx.fillStyle = '#363636';
      bCtx.fillRect(0, y + plankH - 2, size, 2);
      bCtx.fillRect(jointX - 1, y, 2, plankH);

      rCtx.fillStyle = '#cfcfcf';
      rCtx.fillRect(0, y + plankH - 2, size, 2);
      rCtx.fillRect(jointX - 1, y, 2, plankH);
    }
  }

  const res: PBRTextureSet = {
    map: configureColorTexture(cCanvas, repeatX, repeatY, maxAnisotropy),
    bumpMap: configureDataTexture(bCanvas, repeatX, repeatY, maxAnisotropy),
    roughnessMap: configureDataTexture(rCanvas, repeatX, repeatY, maxAnisotropy),
  };
  pbrCache.set(key, res);
  return res;
}

export function createMarblePBR(
  maxAnisotropy = 4,
  repeatX = 3,
  repeatY = 3,
  tint: 'calacatta' | 'nero' = 'calacatta',
): PBRTextureSet {
  const key = `pbr_marble_${tint}_${repeatX}_${repeatY}_${maxAnisotropy}`;
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 512;
  const cCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  cCanvas.width = bCanvas.width = rCanvas.width = size;
  cCanvas.height = bCanvas.height = rCanvas.height = size;

  const cCtx = cCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  const isDark = tint === 'nero';
  const baseGrad = cCtx.createLinearGradient(0, 0, size, size);
  if (isDark) {
    baseGrad.addColorStop(0, '#232024');
    baseGrad.addColorStop(0.5, '#1b181c');
    baseGrad.addColorStop(1, '#292428');
  } else {
    baseGrad.addColorStop(0, '#f7f2ec');
    baseGrad.addColorStop(0.5, '#f0e9e1');
    baseGrad.addColorStop(1, '#eae1d6');
  }
  cCtx.fillStyle = baseGrad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#e5e5e5';
  bCtx.fillRect(0, 0, size, size);

  // Polished stone base roughness (very low = glossy reflection)
  rCtx.fillStyle = isDark ? '#323232' : '#2e2e2e';
  rCtx.fillRect(0, 0, size, size);

  // Soft cloudy mineral depth patches
  for (let i = 0; i < 48; i++) {
    const x = detHash(i * 5 + 1) * size;
    const y = detHash(i * 5 + 2) * size;
    const rad = 28 + detHash(i * 5 + 3) * 64;
    const g = cCtx.createRadialGradient(x, y, 2, x, y, rad);
    if (isDark) {
      g.addColorStop(0, 'rgba(65, 58, 62, 0.18)');
      g.addColorStop(1, 'rgba(25, 22, 26, 0)');
    } else {
      g.addColorStop(0, 'rgba(218, 206, 194, 0.24)');
      g.addColorStop(1, 'rgba(240, 232, 224, 0)');
    }
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(x, y, rad, 0, Math.PI * 2);
    cCtx.fill();

    // Subtle specular sheen difference across mineral clouds
    rCtx.fillStyle = i % 2 === 0 ? 'rgba(68, 68, 68, 0.12)' : 'rgba(32, 32, 32, 0.14)';
    rCtx.beginPath();
    rCtx.arc(x, y, rad * 0.7, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Realistic branching Calacatta grey & gold veins
  for (let v = 0; v < 14; v++) {
    const isGold = v % 4 === 0;
    cCtx.strokeStyle = isDark
      ? isGold
        ? 'rgba(214, 174, 108, 0.42)'
        : 'rgba(215, 210, 206, 0.24)'
      : isGold
        ? 'rgba(182, 142, 92, 0.28)'
        : 'rgba(128, 120, 114, 0.28)';
    cCtx.lineWidth = isGold ? 1.4 : 2.6 - (v % 3) * 0.6;

    let x = detHash(v * 23) * size;
    let y = 0;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    while (y < size) {
      y += 28;
      x += Math.sin(y * 0.025 + v * 1.4) * 18 + (detHash(v * 97 + y) - 0.5) * 14;
      cCtx.lineTo(x, y);
    }
    cCtx.stroke();

    // Secondary capillary vein
    cCtx.lineWidth = 0.8;
    cCtx.strokeStyle = isDark ? 'rgba(220, 200, 170, 0.14)' : 'rgba(150, 140, 132, 0.16)';
    cCtx.beginPath();
    let cx = x - 12;
    let cy = 0;
    cCtx.moveTo(cx, cy);
    while (cy < size) {
      cy += 36;
      cx += Math.cos(cy * 0.03 + v) * 20;
      cCtx.lineTo(cx, cy);
    }
    cCtx.stroke();
  }

  // Large-format rectified tile bevel seams (2x2 tiles per repeat)
  for (const p of [0, 256]) {
    cCtx.fillStyle = isDark ? 'rgba(12, 10, 14, 0.5)' : 'rgba(164, 152, 140, 0.35)';
    cCtx.fillRect(p, 0, 2, size);
    cCtx.fillRect(0, p, size, 2);

    bCtx.fillStyle = '#484848';
    bCtx.fillRect(p, 0, 2, size);
    bCtx.fillRect(0, p, size, 2);

    rCtx.fillStyle = '#bababa';
    rCtx.fillRect(p, 0, 2, size);
    rCtx.fillRect(0, p, size, 2);
  }

  const res: PBRTextureSet = {
    map: configureColorTexture(cCanvas, repeatX, repeatY, maxAnisotropy),
    bumpMap: configureDataTexture(bCanvas, repeatX, repeatY, maxAnisotropy),
    roughnessMap: configureDataTexture(rCanvas, repeatX, repeatY, maxAnisotropy),
  };
  pbrCache.set(key, res);
  return res;
}

export function createPlasterPBR(
  maxAnisotropy = 4,
  tone: 'cream' | 'gallery' = 'cream',
): PBRTextureSet {
  const key = `pbr_plaster_${tone}_${maxAnisotropy}`;
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const cCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  cCanvas.width = bCanvas.width = rCanvas.width = size;
  cCanvas.height = bCanvas.height = rCanvas.height = size;

  const cCtx = cCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  cCtx.fillStyle = tone === 'cream' ? '#d9ccc0' : '#352931';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = tone === 'cream' ? '#cfcfcf' : '#c0c0c0';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const x = detHash(i * 7 + 1) * size;
    const y = detHash(i * 7 + 2) * size;
    const rad = 14 + detHash(i * 7 + 3) * 32;
    const g = cCtx.createRadialGradient(x, y, 2, x, y, rad);
    if (tone === 'cream') {
      g.addColorStop(0, i % 2 === 0 ? 'rgba(235, 224, 212, 0.22)' : 'rgba(186, 170, 156, 0.22)');
      g.addColorStop(1, 'rgba(217, 204, 192, 0)');
    } else {
      g.addColorStop(0, i % 2 === 0 ? 'rgba(72, 54, 65, 0.18)' : 'rgba(34, 24, 30, 0.18)');
      g.addColorStop(1, 'rgba(53, 41, 49, 0)');
    }
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(x, y, rad, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = i % 2 === 0 ? 'rgba(148, 148, 148, 0.18)' : 'rgba(110, 110, 110, 0.18)';
    bCtx.beginPath();
    bCtx.arc(x, y, rad * 0.7, 0, Math.PI * 2);
    bCtx.fill();

    rCtx.fillStyle = i % 2 === 0 ? 'rgba(182, 182, 182, 0.16)' : 'rgba(225, 225, 225, 0.16)';
    rCtx.beginPath();
    rCtx.arc(x, y, rad * 0.7, 0, Math.PI * 2);
    rCtx.fill();
  }

  const res: PBRTextureSet = {
    map: configureColorTexture(cCanvas, 2, 2, maxAnisotropy),
    bumpMap: configureDataTexture(bCanvas, 2, 2, maxAnisotropy),
    roughnessMap: configureDataTexture(rCanvas, 2, 2, maxAnisotropy),
  };
  pbrCache.set(key, res);
  return res;
}

export function createTravertinePBR(maxAnisotropy = 4): PBRTextureSet {
  const key = `pbr_travertine_${maxAnisotropy}`;
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const cCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  cCanvas.width = bCanvas.width = rCanvas.width = size;
  cCanvas.height = bCanvas.height = rCanvas.height = size;

  const cCtx = cCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  cCtx.fillStyle = '#dfd5c7';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#a8a8a8';
  rCtx.fillRect(0, 0, size, size);

  // Horizontal sedimentary limestone striations & pores
  for (let y = 0; y < size; y += 3) {
    const shade = 205 + Math.floor((detHash(y * 13) - 0.5) * 28);
    cCtx.fillStyle = `rgba(${shade}, ${shade - 9}, ${shade - 22}, 0.25)`;
    cCtx.fillRect(0, y, size, 2);
    if (detHash(y * 31) > 0.72) {
      const px = detHash(y * 19) * size;
      const pw = 8 + detHash(y * 23) * 22;
      cCtx.fillStyle = 'rgba(130, 118, 104, 0.32)';
      cCtx.fillRect(px, y, pw, 2);
      bCtx.fillStyle = '#484848';
      bCtx.fillRect(px, y, pw, 2);
      rCtx.fillStyle = '#d8d8d8';
      rCtx.fillRect(px, y, pw, 2);
    }
  }

  const res: PBRTextureSet = {
    map: configureColorTexture(cCanvas, 2, 2, maxAnisotropy),
    bumpMap: configureDataTexture(bCanvas, 2, 2, maxAnisotropy),
    roughnessMap: configureDataTexture(rCanvas, 2, 2, maxAnisotropy),
  };
  pbrCache.set(key, res);
  return res;
}

export function createLuxuryRugPBR(
  maxAnisotropy = 4,
  palette: 'ivory_rose' | 'warm_wool' = 'ivory_rose',
): PBRTextureSet {
  const key = `pbr_rug_${palette}_${maxAnisotropy}`;
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 512;
  const cCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  cCanvas.width = bCanvas.width = rCanvas.width = size;
  cCanvas.height = bCanvas.height = rCanvas.height = size;

  const cCtx = cCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  cCtx.fillStyle = palette === 'ivory_rose' ? '#e7ddd4' : '#ded4c9';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#929292';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  // Woven wool pile texture
  for (let y = 0; y < size; y += 3) {
    cCtx.fillStyle = y % 6 === 0 ? 'rgba(160, 138, 126, 0.14)' : 'rgba(255, 252, 248, 0.18)';
    cCtx.fillRect(0, y, size, 1.5);
    bCtx.fillStyle = y % 6 === 0 ? '#707070' : '#b2b2b2';
    bCtx.fillRect(0, y, size, 1.5);
  }
  for (let x = 0; x < size; x += 4) {
    bCtx.fillStyle = 'rgba(110, 110, 110, 0.2)';
    bCtx.fillRect(x, 0, 1, size);
  }

  // Ornamental Persian/classical border & subtle central medallion
  cCtx.strokeStyle = palette === 'ivory_rose' ? '#8f5258' : '#7b6355';
  cCtx.lineWidth = 16;
  cCtx.strokeRect(24, 24, 464, 464);

  cCtx.strokeStyle = '#c4a272';
  cCtx.lineWidth = 4;
  cCtx.strokeRect(40, 40, 432, 432);
  cCtx.strokeRect(56, 56, 400, 400);

  // Subtle corner & center floral filigree
  cCtx.strokeStyle = 'rgba(143, 82, 88, 0.28)';
  cCtx.lineWidth = 3;
  cCtx.beginPath();
  cCtx.arc(256, 256, 86, 0, Math.PI * 2);
  cCtx.stroke();
  cCtx.beginPath();
  cCtx.arc(256, 256, 56, 0, Math.PI * 2);
  cCtx.stroke();

  const res: PBRTextureSet = {
    map: configureColorTexture(cCanvas, 1, 1, maxAnisotropy),
    bumpMap: configureDataTexture(bCanvas, 1, 1, maxAnisotropy),
    roughnessMap: configureDataTexture(rCanvas, 1, 1, maxAnisotropy),
  };
  pbrCache.set(key, res);
  return res;
}

export function createFabricWeaveMaps(
  maxAnisotropy = 4,
  repeatX = 4,
  repeatY = 4,
): { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const key = `pbr_fabric_maps_${repeatX}_${repeatY}_${maxAnisotropy}`;
  const cached = textureCache.get(`${key}_b`);
  const cachedR = textureCache.get(`${key}_r`);
  if (cached && cachedR) return { bumpMap: cached, roughnessMap: cachedR };

  const size = 128;
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  bCanvas.width = rCanvas.width = size;
  bCanvas.height = rCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const checker = ((x + y) / 4) % 2 === 0;
      bCtx.fillStyle = checker ? '#a8a8a8' : '#585858';
      bCtx.fillRect(x, y, 3, 2);
      rCtx.fillStyle = checker ? '#e2e2e2' : '#c0c0c0';
      rCtx.fillRect(x, y, 3, 2);
    }
  }

  const bumpMap = configureDataTexture(bCanvas, repeatX, repeatY, maxAnisotropy);
  const roughnessMap = configureDataTexture(rCanvas, repeatX, repeatY, maxAnisotropy);
  textureCache.set(`${key}_b`, bumpMap);
  textureCache.set(`${key}_r`, roughnessMap);
  return { bumpMap, roughnessMap };
}

export function createTvScreenTexture(): THREE.CanvasTexture {
  const key = 'oled_tv_gallery_art_v1';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 288);
  grad.addColorStop(0, '#1e1624');
  grad.addColorStop(0.45, '#592e44');
  grad.addColorStop(0.8, '#d47c6a');
  grad.addColorStop(1, '#f7c89c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 288);

  // Warm setting sun / moon reflection over calm sea horizon
  const sunGrad = ctx.createRadialGradient(256, 146, 6, 256, 146, 78);
  sunGrad.addColorStop(0, 'rgba(255, 245, 224, 0.95)');
  sunGrad.addColorStop(0.35, 'rgba(255, 196, 148, 0.45)');
  sunGrad.addColorStop(1, 'rgba(255, 160, 120, 0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(256, 146, 78, 0, Math.PI * 2);
  ctx.fill();

  // Mountain & water horizon
  ctx.fillStyle = 'rgba(24, 15, 24, 0.65)';
  ctx.beginPath();
  ctx.moveTo(0, 185);
  ctx.quadraticCurveTo(130, 148, 245, 178);
  ctx.quadraticCurveTo(370, 152, 512, 180);
  ctx.lineTo(512, 288);
  ctx.lineTo(0, 288);
  ctx.closePath();
  ctx.fill();

  // Shimmering water reflection line
  ctx.fillStyle = 'rgba(255, 224, 180, 0.3)';
  for (let i = 0; i < 8; i++) {
    const w = 90 - i * 8;
    ctx.fillRect(256 - w / 2, 194 + i * 10, w, 2.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function createSoftShadowDiscTexture(): THREE.CanvasTexture {
  const key = 'soft_contact_shadow_disc_v1';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(12, 8, 10, 0.68)');
  grad.addColorStop(0.55, 'rgba(12, 8, 10, 0.3)');
  grad.addColorStop(1, 'rgba(12, 8, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function createCottonJerseyPBR(maxAnisotropy = 4): PBRTextureSet {
  const key = `pbr_cotton_jersey_v1_${maxAnisotropy}`;
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const cCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  cCanvas.width = bCanvas.width = rCanvas.width = size;
  cCanvas.height = bCanvas.height = rCanvas.height = size;

  const cCtx = cCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  // Neutral pale heather knit base (multiplies cleanly with primaryMat.color)
  cCtx.fillStyle = '#f2f0ec';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#848484';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  // Fine jersey knit flecks & horizontal micro-rows
  for (let y = 0; y < size; y += 2) {
    const rowShift = y % 4 === 0 ? 6 : -5;
    bCtx.fillStyle = `rgb(${132 + rowShift}, ${132 + rowShift}, ${132 + rowShift})`;
    bCtx.fillRect(0, y, size, 1);
  }
  for (let i = 0; i < 2400; i++) {
    const x = detHash(i * 7 + 1) * size;
    const y = detHash(i * 7 + 2) * size;
    const isDark = i % 3 === 0;
    cCtx.fillStyle = isDark ? 'rgba(182, 178, 172, 0.24)' : 'rgba(255, 254, 252, 0.26)';
    cCtx.fillRect(x, y, 2, 1.5);
    bCtx.fillStyle = isDark ? 'rgba(104, 104, 104, 0.25)' : 'rgba(156, 156, 156, 0.25)';
    bCtx.fillRect(x, y, 2, 1.5);
  }

  // Soft vertical cloth drape fold shading
  for (let f = 0; f < 5; f++) {
    const fx = 28 + f * 52;
    const grad = cCtx.createLinearGradient(fx - 20, 0, fx + 20, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(158, 154, 148, 0.14)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(fx - 20, 0, 40, size);
  }

  const res: PBRTextureSet = {
    map: configureColorTexture(cCanvas, 1, 1, maxAnisotropy),
    bumpMap: configureDataTexture(bCanvas, 2, 2, maxAnisotropy),
    roughnessMap: configureDataTexture(rCanvas, 1, 1, maxAnisotropy),
  };
  pbrCache.set(key, res);
  return res;
}

export function createDenimJeansPBR(maxAnisotropy = 4): PBRTextureSet {
  const key = `pbr_denim_jeans_v1_${maxAnisotropy}`;
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const cCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  cCanvas.width = bCanvas.width = rCanvas.width = size;
  cCanvas.height = bCanvas.height = rCanvas.height = size;

  const cCtx = cCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  // Stonewashed neutral base so secondaryMat.color (#738ea9) yields classic washed blue denim
  const washGrad = cCtx.createLinearGradient(0, 0, size, 0);
  washGrad.addColorStop(0, '#c6cfda');
  washGrad.addColorStop(0.32, '#eef3f8');
  washGrad.addColorStop(0.68, '#f1f5f9');
  washGrad.addColorStop(1, '#c4cdd8');
  cCtx.fillStyle = washGrad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#828282';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d2d2d2';
  rCtx.fillRect(0, 0, size, size);

  // Diagonal denim twill weave
  cCtx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  bCtx.strokeStyle = 'rgba(168, 168, 168, 0.35)';
  cCtx.lineWidth = 1;
  bCtx.lineWidth = 1;
  for (let d = -size; d < size * 2; d += 4) {
    cCtx.beginPath();
    cCtx.moveTo(d, 0);
    cCtx.lineTo(d + size * 0.5, size);
    cCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(d, 0);
    bCtx.lineTo(d + size * 0.5, size);
    bCtx.stroke();
  }

  // Subtle horizontal stonewash grain & whiskering creases
  for (let i = 0; i < 1800; i++) {
    const x = detHash(i * 11 + 1) * size;
    const y = detHash(i * 11 + 2) * size;
    cCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(130, 146, 166, 0.13)';
    cCtx.fillRect(x, y, 2.5, 1.2);
  }
  for (let w = 0; w < 6; w++) {
    const wy = 24 + w * 40;
    const wGrad = cCtx.createLinearGradient(0, wy - 8, 0, wy + 8);
    wGrad.addColorStop(0, 'rgba(255,255,255,0)');
    wGrad.addColorStop(0.5, 'rgba(255,255,255,0.16)');
    wGrad.addColorStop(1, 'rgba(255,255,255,0)');
    cCtx.fillStyle = wGrad;
    cCtx.fillRect(16, wy - 8, size - 32, 16);
  }

  const res: PBRTextureSet = {
    map: configureColorTexture(cCanvas, 1, 1, maxAnisotropy),
    bumpMap: configureDataTexture(bCanvas, 2, 2, maxAnisotropy),
    roughnessMap: configureDataTexture(rCanvas, 1, 1, maxAnisotropy),
  };
  pbrCache.set(key, res);
  return res;
}

export function createNubuckBootPBR(maxAnisotropy = 4): PBRTextureSet {
  const key = `pbr_nubuck_boot_v1_${maxAnisotropy}`;
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 128;
  const cCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  cCanvas.width = bCanvas.width = rCanvas.width = size;
  cCanvas.height = bCanvas.height = rCanvas.height = size;

  const cCtx = cCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  cCtx.fillStyle = '#f2ece4';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#cfcfcf';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = detHash(i * 13 + 3) * size;
    const y = detHash(i * 13 + 5) * size;
    cCtx.fillStyle = i % 2 === 0 ? 'rgba(214, 184, 152, 0.22)' : 'rgba(255, 248, 240, 0.2)';
    cCtx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = i % 2 === 0 ? '#686868' : '#9c9c9c';
    bCtx.fillRect(x, y, 2, 2);
  }

  const res: PBRTextureSet = {
    map: configureColorTexture(cCanvas, 2, 2, maxAnisotropy),
    bumpMap: configureDataTexture(bCanvas, 2, 2, maxAnisotropy),
    roughnessMap: configureDataTexture(rCanvas, 2, 2, maxAnisotropy),
  };
  pbrCache.set(key, res);
  return res;
}

export function createSkinMicroPBR(maxAnisotropy = 4): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const key = `pbr_skin_micro_v1_${maxAnisotropy}`;
  const cachedB = textureCache.get(`${key}_b`);
  const cachedR = textureCache.get(`${key}_r`);
  if (cachedB && cachedR) return { bumpMap: cachedB, roughnessMap: cachedR };

  const size = 128;
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  bCanvas.width = rCanvas.width = size;
  bCanvas.height = rCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#9c9c9c';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1000; i++) {
    const x = detHash(i * 17 + 1) * size;
    const y = detHash(i * 17 + 2) * size;
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(116,116,116,0.3)' : 'rgba(142,142,142,0.28)';
    bCtx.fillRect(x, y, 1.5, 1.5);
    rCtx.fillStyle = i % 2 === 0 ? 'rgba(145,145,145,0.2)' : 'rgba(172,172,172,0.2)';
    rCtx.fillRect(x, y, 2, 2);
  }

  const bumpMap = configureDataTexture(bCanvas, 2, 2, maxAnisotropy);
  const roughnessMap = configureDataTexture(rCanvas, 2, 2, maxAnisotropy);
  textureCache.set(`${key}_b`, bumpMap);
  textureCache.set(`${key}_r`, roughnessMap);
  return { bumpMap, roughnessMap };
}

export function createHairStrandPBR(maxAnisotropy = 4): PBRTextureSet {
  const key = `pbr_hair_strand_v1_${maxAnisotropy}`;
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 128;
  const cCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  cCanvas.width = bCanvas.width = rCanvas.width = size;
  cCanvas.height = bCanvas.height = rCanvas.height = size;

  const cCtx = cCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  cCtx.fillStyle = '#dedad6';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#7e7e7e';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#929292';
  rCtx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 2) {
    const streak = detHash(x * 19 + 7);
    cCtx.fillStyle = streak > 0.5 ? 'rgba(255,255,255,0.24)' : 'rgba(110,104,98,0.24)';
    cCtx.fillRect(x, 0, 1.4, size);
    bCtx.fillStyle = streak > 0.5 ? '#a8a8a8' : '#525252';
    bCtx.fillRect(x, 0, 1.4, size);
    rCtx.fillStyle = streak > 0.5 ? '#6e6e6e' : '#b0b0b0';
    rCtx.fillRect(x, 0, 1.4, size);
  }

  const res: PBRTextureSet = {
    map: configureColorTexture(cCanvas, 3, 2, maxAnisotropy),
    bumpMap: configureDataTexture(bCanvas, 3, 2, maxAnisotropy),
    roughnessMap: configureDataTexture(rCanvas, 3, 2, maxAnisotropy),
  };
  pbrCache.set(key, res);
  return res;
}



