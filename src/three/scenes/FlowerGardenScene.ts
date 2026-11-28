import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import gsap from 'gsap';
import {
  createButterflyWingTexture,
  createCenterGlowTexture,
  createFlagstonePathTexture,
  createGrassTexture,
  createHeartParticleTexture,
} from '../textures';

export function gardenPathCenterX(z: number): number {
  const taper = Math.max(0, Math.min(1, (z - 9.2) / 5.5));
  return Math.sin((z - 31.6) * 0.27) * 1.35 * taper;
}

interface SwayInstanceMeta {
  x: number;
  y: number;
  z: number;
  rotY: number;
  sx: number;
  sy: number;
  sz: number;
  phase: number;
}

interface PetalFlakeMeta {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  speedY: number;
  driftPhase: number;
}

const _dummy = new THREE.Object3D();

export class FlowerGardenScene {
  public readonly group = new THREE.Group();
  public readonly heroFlowerHitbox: THREE.Mesh;

  private heroFlowerHead = new THREE.Group();
  private heroPetals: Array<{ mesh: THREE.Mesh; ring: number; baseRotX: number; baseZ: number }> = [];
  private heroSparkles: Array<{ mesh: THREE.Mesh; angle: number; radius: number; yOffset: number }> = [];
  private heroGlowDisc: THREE.Mesh;
  private heroLight: THREE.PointLight;
  private heroHovered = false;
  private heroHoverBlend = 0;

  private lupineMesh: THREE.InstancedMesh;
  private lupineMeta: SwayInstanceMeta[] = [];

  private grassMesh: THREE.InstancedMesh;
  private grassMeta: SwayInstanceMeta[] = [];

  private driftingPetalsMesh: THREE.InstancedMesh;
  private driftingPetalsMeta: PetalFlakeMeta[] = [];

  private butterflies: Array<{
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    angle: number;
    radius: number;
    height: number;
    speed: number;
    centerZ: number;
  }> = [];

  private heartBurstParticles: THREE.Points;
  private heartBurstVelocities: Float32Array;
  private heartBurstActive = false;
  private bloomed = false;

  constructor(maxAnisotropy: number) {
    // 1. Extended rolling garden meadow (never a boxed void)
    const grassTex = createGrassTexture(maxAnisotropy);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: grassTex,
      roughness: 0.92,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(72, 48), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    this.group.add(ground);

    // 2. Winding S-Curved Flagstone Cobblestone Walkway (matching reference photo)
    this.buildFlagstoneWalkway(maxAnisotropy);

    // 3. Dense Multi-Tiered Flowerbeds along both sides of the flagstone walkway
    const { lupineMesh, lupineMeta } = this.buildLupineSpires();
    this.lupineMesh = lupineMesh;
    this.lupineMeta = lupineMeta;
    this.group.add(this.lupineMesh);

    this.buildFlowerbedCarpets();

    // 4. Swaying garden grass tufts
    const { grassMesh, grassMeta } = this.buildSwayingGrass();
    this.grassMesh = grassMesh;
    this.grassMeta = grassMeta;
    this.group.add(this.grassMesh);

    // 5. Cherry Blossom Trees framing the flower ground & cottage approach
    this.buildCherryBlossomTrees();

    // 6. Luminous Centerpiece Interactive Hero Flower in the middle of the flower ground (0, 0, 31.6)
    const { hitbox, glowDisc, light } = this.buildCenterpieceFlower();
    this.heroFlowerHitbox = hitbox;
    this.heroGlowDisc = glowDisc;
    this.heroLight = light;

    // 7. Textured Butterflies fluttering above the flowerbeds
    this.buildButterflies();

    // 8. Drifting Sunset Rose/Cherry Petals above the garden ground
    const { petalsMesh, petalsMeta } = this.buildDriftingPetals();
    this.driftingPetalsMesh = petalsMesh;
    this.driftingPetalsMeta = petalsMeta;
    this.group.add(this.driftingPetalsMesh);

    // 9. Glowing Heart Burst Particle Pool (erupts when centerpiece flower is clicked)
    const burstCount = 56;
    const pos = new Float32Array(burstCount * 3);
    this.heartBurstVelocities = new Float32Array(burstCount * 3);
    for (let i = 0; i < burstCount; i++) {
      pos[i * 3] = 0;
      pos[i * 3 + 1] = -25;
      pos[i * 3 + 2] = 31.6;
    }
    const burstGeo = new THREE.BufferGeometry();
    burstGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const burstMat = new THREE.PointsMaterial({
      color: 0xffffff,
      map: createHeartParticleTexture(),
      size: 0.46,
      transparent: true,
      alphaTest: 0.1,
      opacity: 0.96,
      depthWrite: false,
    });
    this.heartBurstParticles = new THREE.Points(burstGeo, burstMat);
    this.heartBurstParticles.frustumCulled = false;
    this.group.add(this.heartBurstParticles);
  }

  private hash(n: number): number {
    const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
    return s - Math.floor(s);
  }

  private buildFlagstoneWalkway(maxAnisotropy: number): void {
    const flagstoneTex = createFlagstonePathTexture(maxAnisotropy);
    const walkwayMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: flagstoneTex,
      roughness: 0.86,
      metalness: 0.03,
    });

    // Continuous curved stone ribbon from z = 39.5 straight up to Chateau grand steps at z = 10.7
    const segments = 56;
    const zStart = 39.5;
    const zEnd = 10.7;
    const halfWidth = 1.48;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const z = THREE.MathUtils.lerp(zStart, zEnd, t);
      const cx = gardenPathCenterX(z);
      // Slight widening near the centerpiece flower plaza (z = 31.6)
      const centerDist = Math.abs(z - 31.6);
      const plazaFlare = Math.max(0, 1 - centerDist / 3.4) * 0.48;
      const w = halfWidth + plazaFlare;

      positions.push(cx - w, 0.008, z);
      positions.push(cx + w, 0.008, z);
      uvs.push(0, t);
      uvs.push(1, t);

      if (i < segments) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2);
        indices.push(base + 1, base + 3, base + 2);
      }
    }

    const ribbonGeo = new THREE.BufferGeometry();
    ribbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    ribbonGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    ribbonGeo.setIndex(indices);
    ribbonGeo.computeVertexNormals();

    const ribbon = new THREE.Mesh(ribbonGeo, walkwayMat);
    ribbon.receiveShadow = true;
    this.group.add(ribbon);

    // Individual slightly raised flagstone slabs along the edges & center for tactile 3D relief
    const stoneSlabGeo = new THREE.CylinderGeometry(0.46, 0.52, 0.04, 7);
    const stoneSlabMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.04,
    });
    const slabCount = 44;
    const slabs = new THREE.InstancedMesh(stoneSlabGeo, stoneSlabMat, slabCount);
    const tint = new THREE.Color();
    for (let i = 0; i < slabCount; i++) {
      const z = 38.5 - (i / (slabCount - 1)) * 27.2;
      const cx = gardenPathCenterX(z);
      const offsetX = (this.hash(i * 7 + 1) - 0.5) * 1.9;
      _dummy.position.set(cx + offsetX, 0.012, z);
      _dummy.rotation.set(0, this.hash(i * 7 + 2) * Math.PI, 0);
      const sx = 0.72 + this.hash(i * 7 + 3) * 0.62;
      const sz = 0.55 + this.hash(i * 7 + 4) * 0.52;
      _dummy.scale.set(sx, 1, sz);
      _dummy.updateMatrix();
      slabs.setMatrixAt(i, _dummy.matrix);
      const v = 0.74 + this.hash(i * 7 + 5) * 0.16;
      tint.setRGB(v, v * 0.97, v * 0.92);
      slabs.setColorAt(i, tint);
    }
    slabs.receiveShadow = true;
    slabs.computeBoundingSphere();
    this.group.add(slabs);

    // Subtle weathered stone collar under the centerpiece flower pedestal
    const medallionMat = new THREE.MeshStandardMaterial({
      color: 0x9b9288,
      roughness: 0.86,
      metalness: 0.04,
    });
    const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.94, 0.055, 24), medallionMat);
    medallion.position.set(0, 0.018, 31.6);
    medallion.receiveShadow = true;
    this.group.add(medallion);
  }

  private buildFlowerbedCarpets(): void {
    // Layer 1: Lush Purple/Violet Petunia Groundcover Mounds hugging both path edges
    const purpleGeo = new THREE.DodecahedronGeometry(0.24, 1);
    const purpleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.01,
    });
    const purpleCount = 220;
    const purpleMesh = new THREE.InstancedMesh(purpleGeo, purpleMat, purpleCount);
    const tint = new THREE.Color();

    for (let i = 0; i < purpleCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const rowProgress = Math.floor(i / 2) / (purpleCount / 2);
      const z = 39.2 - rowProgress * 27.2 + (this.hash(i * 11 + 1) - 0.5) * 0.6;
      const cx = gardenPathCenterX(z);
      const centerClearance = Math.abs(z - 31.6) < 2.2 ? 0.32 : 0;
      const edgeDist = 1.52 + centerClearance + this.hash(i * 11 + 2) * 2.1;
      const x = cx + side * edgeDist;

      const sc = 0.76 + this.hash(i * 11 + 3) * 0.64;
      _dummy.position.set(x, 0.07 * sc, z);
      _dummy.rotation.set(0, this.hash(i * 11 + 4) * Math.PI * 2, 0);
      _dummy.scale.set(sc * 1.42, sc * 0.48, sc * 1.25);
      _dummy.updateMatrix();
      purpleMesh.setMatrixAt(i, _dummy.matrix);

      const hue = 0.755 + (this.hash(i * 11 + 5) - 0.5) * 0.05;
      const sat = 0.66 + this.hash(i * 11 + 6) * 0.18;
      const lit = 0.25 + this.hash(i * 11 + 7) * 0.12;
      tint.setHSL(hue, sat, lit);
      purpleMesh.setColorAt(i, tint);
    }
    purpleMesh.castShadow = true;
    purpleMesh.receiveShadow = true;
    purpleMesh.computeBoundingSphere();
    this.group.add(purpleMesh);

    // Layer 2: Warm Golden-Orange & Marigold Clusters nestled above the violet carpets
    const goldGeo = new THREE.DodecahedronGeometry(0.15, 1);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.7,
      metalness: 0.01,
    });
    const goldCount = 130;
    const goldMesh = new THREE.InstancedMesh(goldGeo, goldMat, goldCount);
    for (let i = 0; i < goldCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const rowProgress = Math.floor(i / 2) / (goldCount / 2);
      const z = 38.8 - rowProgress * 26.8 + (this.hash(i * 13 + 1) - 0.5) * 0.8;
      const cx = gardenPathCenterX(z);
      const centerClearance = Math.abs(z - 31.6) < 2.2 ? 0.35 : 0;
      const edgeDist = 1.72 + centerClearance + this.hash(i * 13 + 2) * 2.4;
      const x = cx + side * edgeDist;

      const sc = 0.75 + this.hash(i * 13 + 3) * 0.52;
      _dummy.position.set(x, 0.2 * sc, z);
      _dummy.rotation.set(0, this.hash(i * 13 + 4) * Math.PI * 2, 0);
      _dummy.scale.set(sc * 1.15, sc * 0.78, sc * 1.12);
      _dummy.updateMatrix();
      goldMesh.setMatrixAt(i, _dummy.matrix);

      const hue = 0.065 + this.hash(i * 13 + 5) * 0.05; // Deep marigold to amber
      const sat = 0.92;
      const lit = 0.4 + this.hash(i * 13 + 6) * 0.1;
      tint.setHSL(hue, sat, lit);
      goldMesh.setColorAt(i, tint);
    }
    goldMesh.computeBoundingSphere();
    this.group.add(goldMesh);

    // Layer 3: Deep Botanical Foliage Bushes anchoring flowerbeds & backdrop mounds
    const foliageGeo = new THREE.DodecahedronGeometry(0.32, 1);
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.01,
    });
    const foliageCount = 140;
    const foliageMesh = new THREE.InstancedMesh(foliageGeo, foliageMat, foliageCount);
    for (let i = 0; i < foliageCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const rowProgress = Math.floor(i / 2) / (foliageCount / 2);
      const z = 39.0 - rowProgress * 27.0 + (this.hash(i * 17 + 1) - 0.5) * 0.7;
      const cx = gardenPathCenterX(z);
      const edgeDist = 2.0 + this.hash(i * 17 + 2) * 3.8;
      const x = cx + side * edgeDist;

      const sc = 0.85 + this.hash(i * 17 + 3) * 0.72;
      _dummy.position.set(x, 0.1 * sc, z);
      _dummy.rotation.set(0, this.hash(i * 17 + 4) * Math.PI, 0);
      _dummy.scale.set(sc * 1.3, sc * 0.58, sc * 1.2);
      _dummy.updateMatrix();
      foliageMesh.setMatrixAt(i, _dummy.matrix);

      tint.setHSL(0.31 + (this.hash(i * 17 + 5) - 0.5) * 0.04, 0.48, 0.18 + this.hash(i * 17 + 6) * 0.08);
      foliageMesh.setColorAt(i, tint);
    }
    foliageMesh.computeBoundingSphere();
    this.group.add(foliageMesh);
  }

  private buildLupineSpires(): {
    lupineMesh: THREE.InstancedMesh;
    lupineMeta: SwayInstanceMeta[];
  } {
    // Composite bumpy lupine floral spike (merged tapering floret whorls) for crisp silhouette
    const floretParts: THREE.BufferGeometry[] = [];
    for (let w = 0; w < 6; w++) {
      const t = w / 5;
      const radius = THREE.MathUtils.lerp(0.115, 0.042, t);
      const yPos = 0.22 + t * 0.64;
      const whorl = new THREE.DodecahedronGeometry(radius, 0);
      whorl.scale(1, 1.32, 1);
      whorl.translate(0, yPos, 0);
      floretParts.push(whorl);
    }
    const spireGeo = mergeGeometries(floretParts);
    floretParts.forEach((g) => g.dispose());

    const spireMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.68,
      metalness: 0.01,
    });

    const count = 156;
    const lupineMesh = new THREE.InstancedMesh(spireGeo, spireMat, count);
    const lupineMeta: SwayInstanceMeta[] = [];
    const tint = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const rowProgress = Math.floor(i / 2) / (count / 2);
      const z = 39.0 - rowProgress * 26.8 + (this.hash(i * 23 + 1) - 0.5) * 0.7;
      const cx = gardenPathCenterX(z);
      const centerClearance = Math.abs(z - 31.6) < 2.2 ? 0.38 : 0;
      const edgeDist = 1.9 + centerClearance + this.hash(i * 23 + 2) * 3.1;
      const x = cx + side * edgeDist;

      const sc = 0.78 + this.hash(i * 23 + 3) * 0.56;
      const meta: SwayInstanceMeta = {
        x,
        y: 0.02,
        z,
        rotY: this.hash(i * 23 + 4) * Math.PI * 2,
        sx: sc * 0.92,
        sy: sc * (0.9 + this.hash(i * 23 + 5) * 0.45),
        sz: sc * 0.92,
        phase: this.hash(i * 23 + 6) * Math.PI * 2,
      };
      lupineMeta.push(meta);

      _dummy.position.set(meta.x, meta.y, meta.z);
      _dummy.rotation.set(0, meta.rotY, 0);
      _dummy.scale.set(meta.sx, meta.sy, meta.sz);
      _dummy.updateMatrix();
      lupineMesh.setMatrixAt(i, _dummy.matrix);

      const paletteChoice = i % 5;
      if (paletteChoice === 0) tint.setHex(0xd63a72);
      else if (paletteChoice === 1) tint.setHex(0xe55c8d);
      else if (paletteChoice === 2) tint.setHex(0xbf2a61);
      else if (paletteChoice === 3) tint.setHex(0xeb78a0);
      else tint.setHex(0xd44f5c);
      lupineMesh.setColorAt(i, tint);
    }

    lupineMesh.castShadow = true;
    lupineMesh.computeBoundingSphere();
    return { lupineMesh, lupineMeta };
  }

  private buildSwayingGrass(): {
    grassMesh: THREE.InstancedMesh;
    grassMeta: SwayInstanceMeta[];
  } {
    const bladeGeo = new THREE.ConeGeometry(0.042, 0.3, 4);
    bladeGeo.translate(0, 0.15, 0);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
    const count = 200;
    const grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, count);
    const grassMeta: SwayInstanceMeta[] = [];
    const tint = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = 39.2 - (i / count) * 27.2 + (this.hash(i * 29 + 1) - 0.5) * 0.8;
      const cx = gardenPathCenterX(z);
      const dist = 1.5 + this.hash(i * 29 + 2) * 5.2;
      const meta: SwayInstanceMeta = {
        x: cx + side * dist,
        y: -0.01,
        z,
        rotY: this.hash(i * 29 + 3) * Math.PI * 2,
        sx: 0.85 + this.hash(i * 29 + 4) * 0.5,
        sy: 0.85 + this.hash(i * 29 + 5) * 0.6,
        sz: 0.85 + this.hash(i * 29 + 4) * 0.5,
        phase: this.hash(i * 29 + 6) * Math.PI * 2,
      };
      grassMeta.push(meta);

      _dummy.position.set(meta.x, meta.y, meta.z);
      _dummy.rotation.set(0, meta.rotY, 0);
      _dummy.scale.set(meta.sx, meta.sy, meta.sz);
      _dummy.updateMatrix();
      grassMesh.setMatrixAt(i, _dummy.matrix);

      tint.setHSL(0.3 + (this.hash(i * 29 + 7) - 0.5) * 0.04, 0.42, 0.36 + this.hash(i * 29 + 8) * 0.12);
      grassMesh.setColorAt(i, tint);
    }

    grassMesh.computeBoundingSphere();
    return { grassMesh, grassMeta };
  }

  private buildCherryBlossomTrees(): void {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x56382c, roughness: 0.9 });
    const blossomMat = new THREE.MeshStandardMaterial({ color: 0xf7b2c4, roughness: 0.72 });
    const blossomLightMat = new THREE.MeshStandardMaterial({ color: 0xfde2e8, roughness: 0.68 });
    const treePositions = [
      [-8.6, 33.5],
      [8.8, 32.5],
      [-9.0, 23.5],
      [9.2, 22.5],
      [-12.8, 15.8],
      [12.8, 15.4],
    ];
    for (const [tx, tz] of treePositions) {
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.35, 3.3, 10), trunkMat);
      trunk.position.y = 1.65;
      trunk.castShadow = true;
      tree.add(trunk);

      const canopyOffsets = [
        [0, 3.65, 0, 1.8, blossomMat],
        [-1.05, 3.15, 0.6, 1.3, blossomLightMat],
        [1.15, 3.25, -0.5, 1.4, blossomMat],
        [0.1, 4.15, 0.7, 1.2, blossomLightMat],
      ] as const;
      for (const [cx, cy, cz, rad, mat] of canopyOffsets) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 1), mat);
        puff.position.set(cx, cy, cz);
        puff.scale.y = 0.75;
        puff.castShadow = true;
        tree.add(puff);
      }
      this.group.add(tree);
    }
  }

  private buildCenterpieceFlower(): {
    hitbox: THREE.Mesh;
    glowDisc: THREE.Mesh;
    light: THREE.PointLight;
  } {
    const heroGroup = new THREE.Group();
    heroGroup.position.set(0, 0, 31.6);
    this.group.add(heroGroup);

    // Sculpted Lathe stone pedestal seated flush on central circular flagstone
    const pedPoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.72, 0.0),
      new THREE.Vector2(0.7, 0.14),
      new THREE.Vector2(0.46, 0.22),
      new THREE.Vector2(0.32, 0.35),
      new THREE.Vector2(0.34, 0.56),
      new THREE.Vector2(0.56, 0.68),
      new THREE.Vector2(0.58, 0.76),
      new THREE.Vector2(0.0, 0.76),
    ];
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0xa49b91,
      roughness: 0.82,
      metalness: 0.05,
    });
    const pedestal = new THREE.Mesh(new THREE.LatheGeometry(pedPoints, 24), stoneMat);
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    heroGroup.add(pedestal);

    // Soft glowing aura disc flush on pedestal top (non-floating anchor glow)
    const glowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 28),
      new THREE.MeshBasicMaterial({
        map: createCenterGlowTexture(),
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    glowDisc.rotation.x = -Math.PI / 2;
    glowDisc.position.y = 0.765;
    heroGroup.add(glowDisc);

    // Small welcoming floral ring around pedestal base
    const baseLeafMat = new THREE.MeshStandardMaterial({ color: 0x3b6e38, roughness: 0.76 });
    const baseRoseMat = new THREE.MeshStandardMaterial({ color: 0xd9386b, roughness: 0.55 });
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const rx = Math.cos(ang) * 0.74;
      const rz = Math.sin(ang) * 0.74;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), baseLeafMat);
      leaf.scale.set(1.3, 0.45, 0.8);
      leaf.position.set(rx, 0.06, rz);
      leaf.rotation.y = -ang;
      heroGroup.add(leaf);
      if (i % 2 === 0) {
        const roseBud = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 0), baseRoseMat);
        roseBud.position.set(rx * 0.96, 0.14, rz * 0.96);
        heroGroup.add(roseBud);
      }
    }

    // Centerpiece flower stem & sculpted leaves rising from pedestal top
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x2f5f2e, roughness: 0.7 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.66, 10), stemMat);
    stem.position.y = 1.07;
    stem.castShadow = true;
    heroGroup.add(stem);

    for (const side of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), stemMat);
      leaf.scale.set(1.55, 0.24, 0.68);
      leaf.position.set(side * 0.17, 1.04, side * 0.03);
      leaf.rotation.z = side * 0.42;
      heroGroup.add(leaf);
    }

    // Animated Flower Head (rotates & breathes smoothly before click; blooms open wide on click)
    this.heroFlowerHead.position.set(0, 1.4, 0);
    heroGroup.add(this.heroFlowerHead);

    // Radiant golden core stamen
    const stamenMat = new THREE.MeshStandardMaterial({
      color: 0xffcf56,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.15,
      roughness: 0.3,
    });
    const stamen = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), stamenMat);
    stamen.position.y = 0.06;
    this.heroFlowerHead.add(stamen);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const pollen = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), stamenMat);
      pollen.position.set(Math.cos(ang) * 0.125, 0.1, Math.sin(ang) * 0.125);
      this.heroFlowerHead.add(pollen);
    }

    // 3 concentric sculpted petal rings with rich crimson-to-blush gradient (never washed out)
    const ringConfigs = [
      { count: 5, radius: 0.105, baseRotX: -0.14, scale: [0.95, 1.45, 0.3], color: 0xc21e56 },
      { count: 7, radius: 0.165, baseRotX: -0.02, scale: [1.1, 1.62, 0.32], color: 0xe03e74 },
      { count: 9, radius: 0.22, baseRotX: 0.16, scale: [1.22, 1.72, 0.34], color: 0xf06b98 },
    ];

    ringConfigs.forEach((cfg, ringIdx) => {
      const petalMat = new THREE.MeshPhysicalMaterial({
        color: cfg.color,
        roughness: 0.42,
        metalness: 0.02,
        sheen: 0.55,
        sheenColor: new THREE.Color(0xffb8cf),
        emissive: 0x3b0a1b,
        emissiveIntensity: 0.14,
      });

      for (let p = 0; p < cfg.count; p++) {
        const pivot = new THREE.Group();
        pivot.rotation.y = (p / cfg.count) * Math.PI * 2 + ringIdx * 0.35;

        const petal = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), petalMat);
        petal.scale.set(cfg.scale[0], cfg.scale[1], cfg.scale[2]);
        petal.position.set(0, 0.11, cfg.radius);
        petal.rotation.x = cfg.baseRotX;
        petal.castShadow = true;
        pivot.add(petal);
        this.heroFlowerHead.add(pivot);

        this.heroPetals.push({
          mesh: petal,
          ring: ringIdx,
          baseRotX: cfg.baseRotX,
          baseZ: cfg.radius,
        });
      }
    });

    // Orbiting golden-rose sparkle motes circling the centerpiece flower
    const sparkleMat = new THREE.MeshStandardMaterial({
      color: 0xffd57e,
      emissive: 0xff9f43,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    for (let s = 0; s < 8; s++) {
      const mote = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), sparkleMat);
      this.heroFlowerHead.add(mote);
      this.heroSparkles.push({
        mesh: mote,
        angle: (s / 8) * Math.PI * 2,
        radius: 0.44 + (s % 2) * 0.12,
        yOffset: 0.05 + (s % 3) * 0.11,
      });
    }

    // Warm calibrated halo light centered above the hero flower
    const light = new THREE.PointLight(0xff9eb8, 1.15, 6.5);
    light.position.set(0, 1.95, 31.6);
    this.group.add(light);

    // Generous click/tap hitbox wrapping the centerpiece flower + pedestal crown
    const hitbox = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 0.95, 2.1, 14),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitbox.position.set(0, 1.12, 31.6);
    hitbox.userData.action = 'bloom_flower';
    this.group.add(hitbox);

    return { hitbox, glowDisc, light };
  }

  private buildButterflies(): void {
    const wingTex = createButterflyWingTexture();
    const leftWingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: wingTex,
      emissive: 0x421528,
      emissiveIntensity: 0.25,
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
      roughness: 0.42,
    });

    // Mirror texture UVs horizontally for right wing so pattern stays symmetrical
    const rightWingTex = wingTex.clone();
    rightWingTex.wrapS = THREE.RepeatWrapping;
    rightWingTex.repeat.set(-1, 1);
    rightWingTex.needsUpdate = true;

    const rightWingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rightWingTex,
      emissive: 0x421528,
      emissiveIntensity: 0.25,
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
      roughness: 0.42,
    });

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x381928, roughness: 0.6 });

    for (let b = 0; b < 7; b++) {
      const bGroup = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.09, 4, 6), bodyMat);
      body.rotation.x = Math.PI / 2;

      const leftWing = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.22), leftWingMat);
      leftWing.position.x = -0.09;
      const rightWing = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.22), rightWingMat);
      rightWing.position.x = 0.09;

      bGroup.add(body, leftWing, rightWing);
      this.group.add(bGroup);

      this.butterflies.push({
        group: bGroup,
        leftWing,
        rightWing,
        angle: b * 0.95,
        radius: 1.45 + (b % 3) * 1.15,
        height: 1.25 + (b % 3) * 0.42,
        speed: 0.55 + (b % 3) * 0.18,
        centerZ: b < 4 ? 31.6 : 25.5 - (b - 4) * 4.5,
      });
    }
  }

  private buildDriftingPetals(): {
    petalsMesh: THREE.InstancedMesh;
    petalsMeta: PetalFlakeMeta[];
  } {
    const petalGeo = new THREE.CircleGeometry(0.055, 6);
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      roughness: 0.48,
      emissive: 0x451226,
      emissiveIntensity: 0.22,
    });
    const count = 56;
    const petalsMesh = new THREE.InstancedMesh(petalGeo, petalMat, count);
    const petalsMeta: PetalFlakeMeta[] = [];
    const tint = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const meta: PetalFlakeMeta = {
        x: (this.hash(i * 37 + 1) - 0.5) * 12,
        y: 0.35 + this.hash(i * 37 + 2) * 3.8,
        z: 10 + this.hash(i * 37 + 3) * 29,
        rx: this.hash(i * 37 + 4) * Math.PI,
        ry: this.hash(i * 37 + 5) * Math.PI,
        rz: this.hash(i * 37 + 6) * Math.PI,
        speedY: 0.22 + this.hash(i * 37 + 7) * 0.28,
        driftPhase: this.hash(i * 37 + 8) * Math.PI * 2,
      };
      petalsMeta.push(meta);

      _dummy.position.set(meta.x, meta.y, meta.z);
      _dummy.rotation.set(meta.rx, meta.ry, meta.rz);
      _dummy.scale.set(1.2, 0.75, 1);
      _dummy.updateMatrix();
      petalsMesh.setMatrixAt(i, _dummy.matrix);

      tint.setHex(i % 3 === 0 ? 0xffa8c5 : i % 3 === 1 ? 0xffd5e2 : 0xf4759b);
      petalsMesh.setColorAt(i, tint);
    }

    petalsMesh.frustumCulled = false;
    petalsMesh.computeBoundingSphere();
    return { petalsMesh, petalsMeta };
  }

  public setHeroHovered(hovered: boolean): void {
    this.heroHovered = hovered;
  }

  public triggerBloom(onComplete: () => void): void {
    if (this.bloomed) return;
    this.bloomed = true;

    // Unfurl all 3 petal rings outward smoothly
    this.heroPetals.forEach((p, idx) => {
      const targetRot = p.ring === 0 ? 0.42 : p.ring === 1 ? 0.78 : 1.12;
      const targetZ = p.ring === 0 ? 0.16 : p.ring === 1 ? 0.25 : 0.34;
      gsap.to(p.mesh.rotation, {
        x: targetRot,
        duration: 1.05,
        delay: (idx % 6) * 0.035,
        ease: 'power2.out',
      });
      gsap.to(p.mesh.position, {
        z: targetZ,
        duration: 1.05,
        ease: 'power2.out',
      });
    });

    gsap.to(this.heroLight, {
      intensity: 4.8,
      duration: 0.85,
      ease: 'power2.out',
    });

    // Launch glowing golden-rose heart burst fountain
    const attr = this.heartBurstParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < arr.length / 3; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 0.45;
      arr[i * 3 + 1] = 1.4 + Math.random() * 0.35;
      arr[i * 3 + 2] = 31.6 + (Math.random() - 0.5) * 0.45;
      this.heartBurstVelocities[i * 3] = (Math.random() - 0.5) * 1.6;
      this.heartBurstVelocities[i * 3 + 1] = 1.4 + Math.random() * 1.9;
      this.heartBurstVelocities[i * 3 + 2] = (Math.random() - 0.5) * 1.6;
    }
    attr.needsUpdate = true;
    this.heartBurstActive = true;

    setTimeout(onComplete, 950);
  }

  public reset(): void {
    this.bloomed = false;
    this.heartBurstActive = false;
    this.heroLight.intensity = 2.4;
    this.heroPetals.forEach((p) => {
      p.mesh.rotation.x = p.baseRotX;
      p.mesh.position.z = p.baseZ;
    });
  }

  public update(dt: number, elapsed: number): void {
    // 1. Continuous gentle breathing & shimmer on the Centerpiece Hero Flower
    this.heroHoverBlend = THREE.MathUtils.lerp(
      this.heroHoverBlend,
      this.heroHovered && !this.bloomed ? 1 : 0,
      Math.min(1, dt * 8),
    );
    const breath = 1 + Math.sin(elapsed * 2.1) * 0.035 + this.heroHoverBlend * 0.08;
    this.heroFlowerHead.scale.setScalar(breath);
    this.heroFlowerHead.rotation.y = elapsed * 0.24;
    this.heroFlowerHead.rotation.z = Math.sin(elapsed * 1.4) * 0.035;

    if (!this.bloomed) {
      this.heroLight.intensity = 1.05 + Math.sin(elapsed * 2.6) * 0.22 + this.heroHoverBlend * 0.55;
      const discMat = this.heroGlowDisc.material as THREE.MeshBasicMaterial;
      discMat.opacity = 0.38 + Math.sin(elapsed * 2.6) * 0.1 + this.heroHoverBlend * 0.18;
    }

    for (const sp of this.heroSparkles) {
      const a = sp.angle + elapsed * 1.05;
      sp.mesh.position.set(
        Math.cos(a) * sp.radius,
        sp.yOffset + Math.sin(elapsed * 3.1 + sp.angle) * 0.08,
        Math.sin(a) * sp.radius,
      );
      sp.mesh.rotation.y = elapsed * 2.5;
    }

    // 2. Continuous wind sway on pink lupine spires
    for (let i = 0; i < this.lupineMeta.length; i++) {
      const m = this.lupineMeta[i];
      _dummy.position.set(m.x, m.y, m.z);
      _dummy.rotation.set(
        Math.cos(elapsed * 1.35 + m.phase) * 0.055,
        m.rotY,
        Math.sin(elapsed * 1.75 + m.phase) * 0.075,
      );
      _dummy.scale.set(m.sx, m.sy, m.sz);
      _dummy.updateMatrix();
      this.lupineMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.lupineMesh.instanceMatrix.needsUpdate = true;

    // 3. Continuous breeze sway on grass blades
    for (let i = 0; i < this.grassMeta.length; i++) {
      const m = this.grassMeta[i];
      _dummy.position.set(m.x, m.y, m.z);
      _dummy.rotation.set(0, m.rotY, Math.sin(elapsed * 2.2 + m.phase) * 0.14);
      _dummy.scale.set(m.sx, m.sy, m.sz);
      _dummy.updateMatrix();
      this.grassMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.grassMesh.instanceMatrix.needsUpdate = true;

    // 4. Drifting cherry/rose petals
    for (let i = 0; i < this.driftingPetalsMeta.length; i++) {
      const p = this.driftingPetalsMeta[i];
      p.y -= p.speedY * dt;
      p.x += Math.sin(elapsed * 1.1 + p.driftPhase) * dt * 0.35;
      p.rx += dt * 1.1;
      p.ry += dt * 0.85;
      if (p.y < 0.06) {
        p.y = 3.9;
        p.x = (this.hash(i * 37 + Math.floor(elapsed)) - 0.5) * 11;
      }
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.rx, p.ry, p.rz);
      _dummy.scale.set(1.2, 0.75, 1);
      _dummy.updateMatrix();
      this.driftingPetalsMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.driftingPetalsMesh.instanceMatrix.needsUpdate = true;

    // 5. Textured butterflies orbiting gracefully over the flowerbeds
    for (const b of this.butterflies) {
      b.angle += dt * b.speed;
      const bx = gardenPathCenterX(b.centerZ) + Math.cos(b.angle) * b.radius;
      const bz = b.centerZ + Math.sin(b.angle) * b.radius * 0.85;
      b.group.position.set(
        bx,
        b.height + Math.sin(elapsed * 2.5 + b.angle) * 0.24,
        bz,
      );
      b.group.rotation.y = -b.angle;
      const flap = Math.sin(elapsed * 13 + b.angle) * 0.72;
      b.leftWing.rotation.y = flap;
      b.rightWing.rotation.y = -flap;
    }

    // 6. Heart burst particle motion after flower click
    if (this.heartBurstActive) {
      const attr = this.heartBurstParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length / 3; i++) {
        arr[i * 3] += this.heartBurstVelocities[i * 3] * dt;
        arr[i * 3 + 1] += this.heartBurstVelocities[i * 3 + 1] * dt;
        arr[i * 3 + 2] += this.heartBurstVelocities[i * 3 + 2] * dt;
      }
      attr.needsUpdate = true;
    }
  }
}
