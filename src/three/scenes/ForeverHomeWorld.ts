import * as THREE from 'three';
import type { MemoryItem } from '../../types';
import {
  MEMORY_FRAME_PLACEMENTS,
  SEAT_ANCHORS,
  SURPRISE_GIFT_POS,
} from '../../utils/houseLogic';
import {
  createFabricWeaveMaps,
  createGrassTexture,
  createLuxuryRugPBR,
  createMarblePBR,
  createMemoryFallbackTexture,
  createOakWoodPBR,
  createPlasterPBR,
  createSoftDotTexture,
  createSoftShadowDiscTexture,
  createTravertinePBR,
} from '../textures';
import type { AtmosphereController } from '../environment';

interface MemoryFrameVisual {
  slotIndex: number;
  group: THREE.Group;
  artMesh: THREE.Mesh;
  glowBorder: THREE.Mesh;
  hitbox: THREE.Mesh;
  loadedUrl: string | null;
  pendingUrl: string | null;
  loadedTitle: string;
}

interface MaterialKit {
  floorWood: THREE.MeshPhysicalMaterial;
  darkWalnut: THREE.MeshPhysicalMaterial;
  herringboneWood: THREE.MeshPhysicalMaterial;
  marble: THREE.MeshPhysicalMaterial;
  neroMarble: THREE.MeshPhysicalMaterial;
  wallPlaster: THREE.MeshStandardMaterial;
  galleryPlaster: THREE.MeshStandardMaterial;
  trimLacquer: THREE.MeshStandardMaterial;
  travertine: THREE.MeshStandardMaterial;
  brass: THREE.MeshPhysicalMaterial;
  matteBlackIron: THREE.MeshStandardMaterial;
  velvetRose: THREE.MeshPhysicalMaterial;
  creamLinen: THREE.MeshPhysicalMaterial;
  blushSilk: THREE.MeshPhysicalMaterial;
  sheerCurtain: THREE.MeshPhysicalMaterial;
  ceiling: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  warmEmissiveBulb: THREE.MeshBasicMaterial;
  shadowDisc: THREE.MeshBasicMaterial;
}

export class ForeverHomeWorld {
  public readonly group = new THREE.Group();
  public readonly interactables: THREE.Object3D[] = [];
  public readonly cameraColliders: THREE.Object3D[] = [];
  private memoryFrames = new Map<number, MemoryFrameVisual>();
  private fireplaceEmbers: THREE.Mesh[] = [];
  private flameTongues: THREE.Mesh[] = [];
  private fountainRipples: THREE.Mesh[] = [];
  private giftGroup = new THREE.Group();
  private giftSparkle!: THREE.Mesh;
  private danceOrbs: THREE.Group[] = [];
  private starField: THREE.Points;
  private mats: MaterialKit;

  constructor(
    private readonly atmosphere: AtmosphereController,
    private readonly maxAnisotropy: number,
  ) {
    this.mats = this.createMaterialKit();

    // 1. FLOORS FOR THE UNIFIED GRAND HALL + BALCONY & GARDEN
    this.buildRectFloor(-8, 8, -6, 8, this.mats.floorWood); // Hall Lounge
    this.buildRectFloor(-4, 8, -16, -6, this.mats.marble); // Hall Memory Wing
    this.buildRectFloor(7.8, 18, -7, 1, this.mats.floorWood); // Hall Bedroom Suite
    this.buildRectFloor(-14, -4, -14, -6, this.mats.marble); // Balcony
    this.buildRectFloor(8, 18, 1, 8, this.mats.herringboneWood); // Hall Dance Floor

    // Luxury Nero & Brass floor inlays marking zones seamlessly across the open hall
    this.buildThresholdStrip(2.0, -5.98, 11.7, 0.24); // Lounge <-> Memory Wing inlay
    this.buildThresholdStrip(-4.95, -5.85, 2.5, 0.36); // Hall <-> Balcony French Doors
    this.buildThresholdStrip(7.96, 0.4, 0.22, 13.6); // Hall <-> Bedroom & Dance Wing inlay
    this.buildThresholdStrip(-7.85, 3.4, 0.36, 3.2); // Hall <-> Romantic Garden

    // 2. ARCHITECTURAL CEILINGS, COFFERS, BEAMS & RECESSED DOWNLIGHTS
    this.buildArchitecturalCeilings();

    // 3. PLUSH AREA RUGS WITH WOVEN PILE & FRINGE (offset +0.025 Y to prevent Z-fighting)
    this.buildLuxuryAreaRug(-1.5, 0.6, 6.8, 5.4, 'ivory_rose');
    this.buildLuxuryAreaRug(14.0, -3.0, 5.6, 4.6, 'warm_wool');

    // 4. WALLS, BASEBOARDS, WAINSCOTING, CROWN MOLDING & ARCHED CASINGS
    this.buildInteriorArchitecture();

    // 5. ROOM 1: LIVING ROOM
    this.buildLivingRoom();

    // 6. ROOM 2: BEDROOM
    this.buildBedroom();

    // 7. ROOM 3: MEMORY GALLERY & ALL 20 GALLERY-LIT FRAMES
    this.buildMemoryGallery();
    this.buildAll20MemoryFrames();

    // 8. ROOM 4: BALCONY
    this.starField = this.buildBalcony();
    this.atmosphere.registerStarField(this.starField);

    // 9. ROOM 5: ROMANTIC GARDEN
    this.buildRomanticGarden();

    // 10. ROOM 6: DANCE CORNER
    this.buildDanceCorner();

    // 11. GPU AREA SOFTBOXES (skipped gracefully on SwiftShader)
    if (!this.atmosphere.isSoftwareGl) {
      const windowSoftbox = new THREE.RectAreaLight(0xffdfb8, 2.4, 3.2, 2.5);
      windowSoftbox.position.set(-4.8, 2.0, 7.45);
      windowSoftbox.lookAt(-3.6, 0.8, 1.5);
      this.group.add(windowSoftbox);

      const gallerySkylight = new THREE.RectAreaLight(0xfff0dc, 1.9, 4.5, 6.8);
      gallerySkylight.position.set(2.0, 3.75, -10.8);
      gallerySkylight.lookAt(2.0, 0, -10.8);
      this.group.add(gallerySkylight);
    }

    // 12. INTERACTIVE SEAT HITBOXES (Exact anchor preservation)
    for (const seat of SEAT_ANCHORS) {
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.9, 1.1),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hit.position.set(seat.x, 0.5, seat.z);
      hit.userData.seatId = seat.id;
      this.group.add(hit);
      this.interactables.push(hit);
    }
  }

  private createMaterialKit(): MaterialKit {
    const warmOak = createOakWoodPBR(this.maxAnisotropy, 'warm', 4, 4);
    const walnut = createOakWoodPBR(this.maxAnisotropy, 'walnut', 3, 3);
    const herringbone = createOakWoodPBR(this.maxAnisotropy, 'herringbone', 4, 4);
    const calacatta = createMarblePBR(this.maxAnisotropy, 3, 3, 'calacatta');
    const nero = createMarblePBR(this.maxAnisotropy, 2, 2, 'nero');
    const creamPlaster = createPlasterPBR(this.maxAnisotropy, 'cream');
    const galleryPlaster = createPlasterPBR(this.maxAnisotropy, 'gallery');
    const travertine = createTravertinePBR(this.maxAnisotropy);
    const fabricMaps = createFabricWeaveMaps(this.maxAnisotropy, 5, 5);

    return {
      floorWood: new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: warmOak.map,
        bumpMap: warmOak.bumpMap,
        bumpScale: 0.014,
        roughnessMap: warmOak.roughnessMap,
        roughness: 0.85,
        metalness: 0.03,
        clearcoat: 0.42,
        clearcoatRoughness: 0.26,
        envMapIntensity: 1.05,
      }),
      darkWalnut: new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: walnut.map,
        bumpMap: walnut.bumpMap,
        bumpScale: 0.012,
        roughnessMap: walnut.roughnessMap,
        roughness: 0.8,
        metalness: 0.04,
        clearcoat: 0.38,
        clearcoatRoughness: 0.28,
        envMapIntensity: 1.0,
      }),
      herringboneWood: new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: herringbone.map,
        bumpMap: herringbone.bumpMap,
        bumpScale: 0.015,
        roughnessMap: herringbone.roughnessMap,
        roughness: 0.82,
        metalness: 0.04,
        clearcoat: 0.55,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.15,
      }),
      marble: new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: calacatta.map,
        bumpMap: calacatta.bumpMap,
        bumpScale: 0.008,
        roughnessMap: calacatta.roughnessMap,
        roughness: 0.72,
        metalness: 0.05,
        clearcoat: 0.82,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.28,
      }),
      neroMarble: new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: nero.map,
        bumpMap: nero.bumpMap,
        bumpScale: 0.008,
        roughnessMap: nero.roughnessMap,
        roughness: 0.7,
        metalness: 0.06,
        clearcoat: 0.85,
        clearcoatRoughness: 0.09,
        envMapIntensity: 1.3,
      }),
      wallPlaster: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: creamPlaster.map,
        bumpMap: creamPlaster.bumpMap,
        bumpScale: 0.007,
        roughnessMap: creamPlaster.roughnessMap,
        roughness: 0.92,
        metalness: 0.02,
      }),
      galleryPlaster: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: galleryPlaster.map,
        bumpMap: galleryPlaster.bumpMap,
        bumpScale: 0.008,
        roughnessMap: galleryPlaster.roughnessMap,
        roughness: 0.88,
        metalness: 0.03,
      }),
      trimLacquer: new THREE.MeshPhysicalMaterial({
        color: 0xeee4d8,
        roughness: 0.36,
        metalness: 0.03,
        clearcoat: 0.24,
        clearcoatRoughness: 0.28,
      }),
      travertine: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: travertine.map,
        bumpMap: travertine.bumpMap,
        bumpScale: 0.016,
        roughnessMap: travertine.roughnessMap,
        roughness: 0.86,
        metalness: 0.02,
      }),
      brass: new THREE.MeshPhysicalMaterial({
        color: 0xdec07e,
        roughness: 0.2,
        metalness: 0.92,
        clearcoat: 0.45,
        clearcoatRoughness: 0.15,
        envMapIntensity: 1.35,
      }),
      matteBlackIron: new THREE.MeshStandardMaterial({
        color: 0x201f24,
        roughness: 0.36,
        metalness: 0.78,
        envMapIntensity: 1.0,
      }),
      velvetRose: new THREE.MeshPhysicalMaterial({
        color: 0x592333,
        bumpMap: fabricMaps.bumpMap,
        bumpScale: 0.01,
        roughnessMap: fabricMaps.roughnessMap,
        roughness: 0.88,
        sheen: 0.72,
        sheenRoughness: 0.58,
        sheenColor: new THREE.Color(0xc4798c),
      }),
      creamLinen: new THREE.MeshPhysicalMaterial({
        color: 0xf2e9de,
        bumpMap: fabricMaps.bumpMap,
        bumpScale: 0.012,
        roughnessMap: fabricMaps.roughnessMap,
        roughness: 0.92,
        sheen: 0.4,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color(0xfffaf4),
      }),
      blushSilk: new THREE.MeshPhysicalMaterial({
        color: 0xcfa0a8,
        bumpMap: fabricMaps.bumpMap,
        bumpScale: 0.006,
        roughness: 0.56,
        sheen: 0.85,
        sheenRoughness: 0.38,
        sheenColor: new THREE.Color(0xf7d6de),
      }),
      sheerCurtain: new THREE.MeshPhysicalMaterial({
        color: 0xfcf6ef,
        roughness: 0.75,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      }),
      ceiling: new THREE.MeshStandardMaterial({
        color: 0xf3ece4,
        roughness: 0.9,
        metalness: 0.01,
      }),
      glass: new THREE.MeshPhysicalMaterial({
        color: 0xe6f2fa,
        roughness: 0.06,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.32,
        envMapIntensity: 1.4,
      }),
      warmEmissiveBulb: new THREE.MeshBasicMaterial({
        color: 0xffe4b8,
      }),
      shadowDisc: new THREE.MeshBasicMaterial({
        map: createSoftShadowDiscTexture(),
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    };
  }

  private addContactShadow(x: number, z: number, w: number, d: number, opacity = 0.52): void {
    const mat = opacity === 0.55 ? this.mats.shadowDisc : this.mats.shadowDisc.clone();
    if (opacity !== 0.55) mat.opacity = opacity;
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, 0.012, z);
    this.group.add(disc);
  }

  private buildRectFloor(minX: number, maxX: number, minZ: number, maxZ: number, mat: THREE.Material): void {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), mat);
    mesh.position.set((minX + maxX) / 2, -0.06, (minZ + maxZ) / 2);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  private buildThresholdStrip(x: number, z: number, w: number, d: number): void {
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(w, 0.018, d), this.mats.neroMarble);
    saddle.position.set(x, 0.009, z);
    saddle.receiveShadow = true;
    const brassEdge = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.04, 0.02, d + 0.04),
      this.mats.brass,
    );
    brassEdge.position.set(x, 0.006, z);
    this.group.add(brassEdge, saddle);
  }

  private buildLuxuryAreaRug(
    x: number,
    z: number,
    w: number,
    d: number,
    palette: 'ivory_rose' | 'warm_wool',
  ): void {
    const rugPbr = createLuxuryRugPBR(this.maxAnisotropy, palette);
    const rugMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: rugPbr.map,
      bumpMap: rugPbr.bumpMap,
      bumpScale: 0.018,
      roughnessMap: rugPbr.roughnessMap,
      roughness: 0.94,
      sheen: 0.5,
      sheenColor: new THREE.Color(0xf6ede4),
    });

    const rug = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), rugMat);
    rug.position.set(x, 0.022, z);
    rug.receiveShadow = true;
    this.group.add(rug);

    // Subtle woven fringe strips on the short ends
    const fringeMat = new THREE.MeshStandardMaterial({ color: 0xe6dcd0, roughness: 0.95 });
    for (const side of [-1, 1]) {
      const fringe = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.008, 0.1), fringeMat);
      fringe.position.set(x, 0.014, z + side * (d / 2 + 0.05));
      this.group.add(fringe);
    }
  }

  private buildArchitecturalCeilings(): void {
    const addCeilingSlab = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(maxX - minX, 0.14, maxZ - minZ),
        this.mats.ceiling,
      );
      mesh.position.set((minX + maxX) / 2, 3.92, (minZ + maxZ) / 2);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    };

    addCeilingSlab(-8.0, 8.0, -6.0, 8.0); // Hall Lounge
    addCeilingSlab(-4.0, 8.0, -16.1, -6.0); // Hall Memory Wing
    addCeilingSlab(7.8, 18.0, -7.0, 1.0); // Hall Bedroom Suite
    addCeilingSlab(8.0, 18.0, 1.0, 8.0); // Hall Dance Floor

    // Stepped oak & crown-molded ceiling beams spanning the open Grand Hall
    for (let z = -14; z <= 6; z += 4) {
      const minBeamX = z <= -7 ? -3.8 : z >= 1 ? -7.8 : -7.8;
      const maxBeamX = z <= -7 ? 7.8 : 17.8;
      const span = maxBeamX - minBeamX;
      const cx = (minBeamX + maxBeamX) / 2;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(span, 0.2, 0.24), this.mats.darkWalnut);
      beam.position.set(cx, 3.75, z);
      const beamTrim = new THREE.Mesh(
        new THREE.BoxGeometry(span, 0.05, 0.32),
        this.mats.trimLacquer,
      );
      beamTrim.position.set(cx, 3.83, z);
      this.group.add(beam, beamTrim);
    }

    // Recessed architectural ceiling downlights (canned bezel + baffle + glowing warm lens)
    const downlightCoords: Array<[number, number]> = [
      [-5.2, -3.2],
      [5.2, -3.2],
      [-5.2, 4.8],
      [5.2, 4.8],
      [-1.0, -8.5],
      [5.0, -8.5],
      [-1.0, -13.2],
      [5.0, -13.2],
      [10.8, -4.8],
      [16.2, -4.8],
      [10.8, -0.8],
      [16.2, -0.8],
      [10.0, 2.5],
      [14.5, 6.2],
    ];
    const bezelGeo = new THREE.RingGeometry(0.08, 0.14, 20);
    const lensGeo = new THREE.CircleGeometry(0.08, 18);
    for (const [lx, lz] of downlightCoords) {
      const bezel = new THREE.Mesh(bezelGeo, this.mats.trimLacquer);
      bezel.rotation.x = Math.PI / 2;
      bezel.position.set(lx, 3.844, lz);
      const lens = new THREE.Mesh(lensGeo, this.mats.warmEmissiveBulb);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(lx, 3.842, lz);
      this.group.add(bezel, lens);
    }

    // Living Room Hero Tiered Brass & Crystal Ring Chandelier at (0, 3.84, 0.8)
    const chandelier = new THREE.Group();
    chandelier.position.set(0, 3.85, 0.8);
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.06, 20), this.mats.brass);
    canopy.position.y = -0.03;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.65, 10), this.mats.brass);
    stem.position.y = -0.35;
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.025, 12, 40), this.mats.brass);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = -0.68;
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.02, 10, 32), this.mats.brass);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = -0.54;
    chandelier.add(canopy, stem, outerRing, innerRing);

    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff8eb,
      emissive: 0xffd28e,
      emissiveIntensity: 0.75,
      roughness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.9,
    });
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), crystalMat);
      globe.position.set(Math.cos(ang) * 0.88, -0.62, Math.sin(ang) * 0.88);
      chandelier.add(globe);
      if (i % 2 === 0) {
        const spoke = new THREE.Mesh(
          new THREE.CylinderGeometry(0.008, 0.008, 0.88, 6),
          this.mats.brass,
        );
        spoke.rotation.z = Math.PI / 2;
        spoke.rotation.y = ang;
        spoke.position.set(Math.cos(ang) * 0.44, -0.68, Math.sin(ang) * 0.44);
        chandelier.add(spoke);
      }
    }
    this.group.add(chandelier);

    // Bedroom Warm Linen & Brass Drum Pendant at (14.0, 3.85, -3.0)
    const bedPendant = new THREE.Group();
    bedPendant.position.set(14.0, 3.85, -3.0);
    const pCanopy = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.05, 16), this.mats.brass);
    pCanopy.position.y = -0.025;
    const pRod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.52, 8), this.mats.brass);
    pRod.position.y = -0.28;
    const pDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.52, 0.3, 28, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xfff5e8,
        emissive: 0xffcf94,
        emissiveIntensity: 0.65,
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    pDrum.position.y = -0.58;
    const pDiffuser = new THREE.Mesh(
      new THREE.CircleGeometry(0.48, 24),
      this.mats.warmEmissiveBulb,
    );
    pDiffuser.rotation.x = Math.PI / 2;
    pDiffuser.position.y = -0.68;
    bedPendant.add(pCanopy, pRod, pDrum, pDiffuser);
    this.group.add(bedPendant);
  }

  private addDetailedWall(
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    wainscot = true,
    isDarkGallery = false,
  ): void {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    wall.position.set(x, h / 2, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    this.group.add(wall);
    this.cameraColliders.push(wall);

    const trimMat = isDarkGallery ? this.mats.darkWalnut : this.mats.trimLacquer;
    const spanX = w >= d;
    const length = spanX ? w : d;
    const thick = spanX ? d : w;

    // Architectural baseboard skirting (0.14m tall) & stepped crown molding at ceiling
    const baseW = spanX ? length : thick + 0.036;
    const baseD = spanX ? thick + 0.036 : length;
    const baseboard = new THREE.Mesh(new THREE.BoxGeometry(baseW, 0.14, baseD), trimMat);
    baseboard.position.set(x, 0.07, z);
    baseboard.receiveShadow = true;
    this.group.add(baseboard);

    const crownW = spanX ? length : thick + 0.05;
    const crownD = spanX ? thick + 0.05 : length;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(crownW, 0.12, crownD), trimMat);
    crown.position.set(x, h - 0.06, z);
    this.group.add(crown);

    if (wainscot && length >= 1.6) {
      // Dado chair rail at y = 1.02m
      const railW = spanX ? length : thick + 0.032;
      const railD = spanX ? thick + 0.032 : length;
      const chairRail = new THREE.Mesh(new THREE.BoxGeometry(railW, 0.055, railD), trimMat);
      chairRail.position.set(x, 1.02, z);
      this.group.add(chairRail);

      // Picture-frame wainscoting panels along the lower dado wall
      const panelCount = Math.max(1, Math.floor(length / 1.8));
      const step = length / panelCount;
      for (let i = 0; i < panelCount; i++) {
        const offset = -length / 2 + step * (i + 0.5);
        const pw = Math.max(0.55, step - 0.38);
        const boxW = spanX ? pw : thick + 0.022;
        const boxD = spanX ? thick + 0.022 : pw;
        const panelBorder = new THREE.Mesh(new THREE.BoxGeometry(boxW, 0.62, boxD), trimMat);
        panelBorder.position.set(spanX ? x + offset : x, 0.56, spanX ? z : z + offset);
        this.group.add(panelBorder);
      }
    }
  }

  private addArchwayTrim(
    cx: number,
    cz: number,
    width: number,
    axis: 'z' | 'x',
    includeFrenchDoors = false,
  ): void {
    const h = 3.25;
    const trim = this.mats.trimLacquer;
    const postGeo = new THREE.BoxGeometry(0.18, h, 0.38);

    for (const side of [-1, 1]) {
      const pilaster = new THREE.Mesh(postGeo, trim);
      if (axis === 'z') {
        pilaster.position.set(cx + side * (width / 2 - 0.06), h / 2, cz);
      } else {
        pilaster.rotation.y = Math.PI / 2;
        pilaster.position.set(cx, h / 2, cz + side * (width / 2 - 0.06));
      }
      pilaster.castShadow = true;
      this.group.add(pilaster);
    }

    // Lintel / header casing + transom wall above doorway up to ceiling (y=3.85)
    const headerW = axis === 'z' ? width + 0.2 : 0.38;
    const headerD = axis === 'z' ? 0.38 : width + 0.2;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(headerW, 0.16, headerD), trim);
    lintel.position.set(cx, h + 0.04, cz);
    this.group.add(lintel);

    const transomW = axis === 'z' ? width : 0.3;
    const transomD = axis === 'z' ? 0.3 : width;
    const transom = new THREE.Mesh(
      new THREE.BoxGeometry(transomW, 3.85 - h, transomD),
      this.mats.wallPlaster,
    );
    transom.position.set(cx, h + (3.85 - h) / 2, cz);
    this.group.add(transom);

    if (includeFrenchDoors) {
      // Stylish open French glass door leaves swung back against the jambs
      for (const side of [-1, 1]) {
        const doorLeaf = new THREE.Group();
        const leafW = Math.min(0.92, width * 0.42);
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(leafW, h - 0.15, 0.06),
          this.mats.matteBlackIron,
        );
        frame.position.set(leafW / 2, (h - 0.15) / 2, 0);
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(leafW - 0.12, h - 0.32), this.mats.glass);
        pane.position.set(leafW / 2, (h - 0.15) / 2, 0.032);
        const paneBack = pane.clone();
        paneBack.rotation.y = Math.PI;
        paneBack.position.z = -0.032;
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.08), this.mats.brass);
        handle.position.set(leafW - 0.08, 1.05, 0);
        doorLeaf.add(frame, pane, paneBack, handle);

        if (axis === 'z') {
          doorLeaf.position.set(cx + side * (width / 2 - 0.14), 0.02, cz);
          doorLeaf.rotation.y = side === -1 ? -Math.PI * 0.42 : -Math.PI * 0.58;
        } else {
          doorLeaf.position.set(cx, 0.02, cz + side * (width / 2 - 0.14));
          doorLeaf.rotation.y = side === -1 ? Math.PI * 0.08 : -Math.PI * 0.92;
        }
        this.group.add(doorLeaf);
      }
    }
  }

  private addLuxuryCurtainWindow(
    x: number,
    z: number,
    rotY: number,
    width = 2.6,
    height = 2.75,
  ): void {
    const winGroup = new THREE.Group();
    winGroup.position.set(x, 0, z);
    winGroup.rotation.y = rotY;

    // Backlit sunlit exterior glow mounted cleanly proud of wall & wainscoting
    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ color: 0xf7dfc4 }),
    );
    backdrop.position.set(0, 1.85, 0.014);
    winGroup.add(backdrop);

    // Translucent glass pane
    const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), this.mats.glass);
    glassPane.position.set(0, 1.85, 0.024);
    winGroup.add(glassPane);

    // Steel-casement window frame & mullions
    const frameThick = 0.06;
    const outerTop = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.12, frameThick, 0.09),
      this.mats.matteBlackIron,
    );
    outerTop.position.set(0, 1.85 + height / 2, 0.036);
    const outerBot = outerTop.clone();
    outerBot.position.y = 1.85 - height / 2;
    const sill = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.24, 0.06, 0.2),
      this.mats.trimLacquer,
    );
    sill.position.set(0, 1.85 - height / 2 - 0.03, 0.07);
    winGroup.add(outerTop, outerBot, sill);

    for (const mx of [-width / 2, -width / 6, width / 6, width / 2]) {
      const mullion = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, height, 0.075),
        this.mats.matteBlackIron,
      );
      mullion.position.set(mx, 1.85, 0.036);
      winGroup.add(mullion);
    }
    for (const my of [1.25, 2.05, 2.75]) {
      const transomBar = new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.038, 0.065),
        this.mats.matteBlackIron,
      );
      transomBar.position.set(0, my, 0.036);
      winGroup.add(transomBar);
    }

    // Brass drapery rod + finials
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, width + 0.9, 12),
      this.mats.brass,
    );
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, 3.45, 0.16);
    winGroup.add(rod);
    for (const side of [-1, 1]) {
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), this.mats.brass);
      finial.position.set(side * (width / 2 + 0.48), 3.45, 0.16);
      winGroup.add(finial);

      // Pleated floor-to-ceiling sheer + velvet outer curtain folds
      for (let f = 0; f < 4; f++) {
        const pleat = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.075, 3.42, 10),
          f < 2 ? this.mats.creamLinen : this.mats.sheerCurtain,
        );
        pleat.position.set(side * (width / 2 + 0.34 - f * 0.11), 1.72, 0.16);
        pleat.castShadow = true;
        winGroup.add(pleat);
      }
    }

    this.group.add(winGroup);
  }

  private addOliveOrFigPlanter(x: number, z: number, scale = 1): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);

    this.addContactShadow(x, z, 0.85 * scale, 0.85 * scale, 0.45);

    const potProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.18, 0),
      new THREE.Vector2(0.24, 0.36),
      new THREE.Vector2(0.27, 0.42),
      new THREE.Vector2(0.23, 0.44),
      new THREE.Vector2(0.2, 0.38),
      new THREE.Vector2(0, 0.38),
    ];
    const pot = new THREE.Mesh(
      new THREE.LatheGeometry(potProfile, 20),
      new THREE.MeshStandardMaterial({ color: 0xded5cb, roughness: 0.72 }),
    );
    pot.castShadow = true;
    pot.receiveShadow = true;
    g.add(pot);

    const soil = new THREE.Mesh(
      new THREE.CircleGeometry(0.21, 16),
      new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.95 }),
    );
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.39;
    g.add(soil);

    const barkMat = new THREE.MeshStandardMaterial({ color: 0x5c4232, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x4b6e44,
      roughness: 0.52,
      side: THREE.DoubleSide,
    });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.042, 0.95, 8), barkMat);
    trunk.position.y = 0.82;
    trunk.castShadow = true;
    g.add(trunk);

    for (let i = 0; i < 14; i++) {
      const ang = i * 2.399;
      const h = 0.88 + (i / 14) * 0.72;
      const rad = 0.14 + (i % 3) * 0.08;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), leafMat);
      leaf.scale.set(1.15, 0.42, 0.78);
      leaf.position.set(Math.cos(ang) * rad, h, Math.sin(ang) * rad);
      leaf.rotation.set(0.35, ang, 0.25);
      leaf.castShadow = true;
      g.add(leaf);
    }
    this.group.add(g);
  }

  private buildInteriorArchitecture(): void {
    const h = 3.85;
    // Open-Concept Grand Hall Exterior Perimeter Walls (no interior dividing walls!)
    // South wall West of Love Doors (x:[-8.0, -1.5]) & continuous East of Love Doors (x:[1.55, 17.70])
    this.addDetailedWall(-4.75, 7.85, 6.5, h, 0.3, this.mats.wallPlaster);
    this.addDetailedWall(9.625, 7.85, 16.15, h, 0.3, this.mats.wallPlaster);

    // North-West Balcony Exterior Wall (Balcony French doors [-6.2, -3.7], open Grand Hall east of x=-3.7)
    this.addDetailedWall(-7.1, -5.85, 1.8, h, 0.3, this.mats.wallPlaster, false);

    // Hall West Exterior Wall (Garden arch [1.8, 5.0])
    this.addDetailedWall(-7.85, -1.9, 0.3, h, 7.4, this.mats.wallPlaster);
    this.addDetailedWall(-7.85, 6.35, 0.3, h, 2.7, this.mats.wallPlaster);

    // Memory Wing Outer Museum Perimeter Walls (Gallery West, North, East - zero corner overlap)
    this.addDetailedWall(-3.85, -10.85, 0.3, h, 9.9, this.mats.galleryPlaster, true, true);
    this.addDetailedWall(2.0, -15.95, 12.0, h, 0.3, this.mats.galleryPlaster, true, true);
    this.addDetailedWall(7.85, -11.45, 0.3, h, 8.7, this.mats.galleryPlaster, true, true);

    // Bedroom Suite North Wall + Continuous East Perimeter Wall spanning Bedroom & Dance Floor
    this.addDetailedWall(12.7, -6.95, 10.0, h, 0.3, this.mats.wallPlaster);
    this.addDetailedWall(17.85, 0.45, 0.3, h, 15.1, this.mats.wallPlaster);

    // Framed Exterior Portals & French Doors (only perimeter openings)
    this.addArchwayTrim(-4.95, -5.85, 2.5, 'z', true); // Hall <-> Balcony
    this.addArchwayTrim(-7.85, 3.4, 3.2, 'x', true); // Hall <-> Romantic Garden
    this.addArchwayTrim(0, 7.85, 3.1, 'z', false); // Love Doors interior casing

    // Interior French Windows with Linen Drapery (spaced clearly around enlarged Frame #14!)
    this.addLuxuryCurtainWindow(-4.8, 7.64, Math.PI, 2.7, 2.7); // Hall SW
    this.addLuxuryCurtainWindow(17.64, -5.65, -Math.PI / 2, 1.6, 2.65); // Bedroom East-North
    this.addLuxuryCurtainWindow(17.64, -0.65, -Math.PI / 2, 1.6, 2.65); // Bedroom East-South

    // Soft golden-hour sunlit bounce glow patches on hardwood below French windows
    const sunPatchMat = new THREE.MeshBasicMaterial({
      color: 0xffd79e,
      map: createSoftDotTexture(),
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    for (const [sx, sz, sw, sd] of [
      [-4.8, 6.2, 3.2, 2.4],
      [16.3, -5.65, 2.2, 2.1],
      [16.3, -0.65, 2.2, 2.1],
    ]) {
      const sunPatch = new THREE.Mesh(new THREE.PlaneGeometry(sw, sd), sunPatchMat);
      sunPatch.rotation.x = -Math.PI / 2;
      sunPatch.position.set(sx, 0.017, sz);
      this.group.add(sunPatch);
    }

    // Potted sculptural indoor olive/fig trees tucked neatly in perimeter wall corners
    this.addOliveOrFigPlanter(17.05, 1.15, 1.0);
    this.addOliveOrFigPlanter(-6.95, 6.85, 1.0);
  }

  private addWarmLight(
    x: number,
    y: number,
    z: number,
    color: number,
    intensity: number,
    distance: number,
    flicker = false,
  ): void {
    const light = new THREE.PointLight(color, intensity, distance, 1.5);
    light.position.set(x, y, z);
    light.userData.baseIntensity = intensity;
    light.userData.flicker = flicker;
    this.group.add(light);
    this.atmosphere.registerInteriorLight(light);
  }

  private createRoundedBoxGeometry(w: number, h: number, d: number, radius = 0.05): THREE.ExtrudeGeometry {
    const shape = new THREE.Shape();
    const hw = w / 2 - radius;
    const hd = d / 2 - radius;
    shape.moveTo(-hw, -hd - radius);
    shape.lineTo(hw, -hd - radius);
    shape.quadraticCurveTo(hw + radius, -hd - radius, hw + radius, -hd);
    shape.lineTo(hw + radius, hd);
    shape.quadraticCurveTo(hw + radius, hd + radius, hw, hd + radius);
    shape.lineTo(-hw, hd + radius);
    shape.quadraticCurveTo(-hw - radius, hd + radius, -hw - radius, hd);
    shape.lineTo(-hw - radius, -hd);
    shape.quadraticCurveTo(-hw - radius, -hd - radius, -hw, -hd - radius);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.02, h - radius * 1.4),
      bevelEnabled: true,
      bevelThickness: radius * 0.7,
      bevelSize: radius * 0.7,
      bevelSegments: 3,
      curveSegments: 8,
    });
    geo.rotateX(-Math.PI / 2);
    geo.center();
    return geo;
  }

  private buildLivingRoom(): void {
    // 1. BESPOKE TUFTED VELVET SOFA AT x=-3.9, z=0.5 FACING +X
    const sofaGroup = new THREE.Group();
    sofaGroup.position.set(-3.9, 0, 0.5);
    this.addContactShadow(-3.9, 0.5, 1.7, 3.6, 0.58);

    // Walnut plinth + tapered brass-tipped legs
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.1, 3.24), this.mats.darkWalnut);
    plinth.position.y = 0.17;
    plinth.castShadow = true;
    sofaGroup.add(plinth);
    for (const lx of [-0.46, 0.46]) {
      for (const lz of [-1.46, 0, 1.46]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.02, 0.14, 10),
          this.mats.darkWalnut,
        );
        leg.position.set(lx, 0.07, lz);
        const ferrule = new THREE.Mesh(
          new THREE.CylinderGeometry(0.023, 0.019, 0.045, 10),
          this.mats.brass,
        );
        ferrule.position.set(lx, 0.022, lz);
        sofaGroup.add(leg, ferrule);
      }
    }

    // 3 plump beveled velvet seat cushions
    const cushionGeo = this.createRoundedBoxGeometry(0.92, 0.2, 0.94, 0.045);
    for (let c = -1; c <= 1; c++) {
      const cushion = new THREE.Mesh(cushionGeo, this.mats.velvetRose);
      cushion.position.set(0.06, 0.31, c * 0.97);
      cushion.castShadow = true;
      cushion.receiveShadow = true;
      sofaGroup.add(cushion);
    }

    // Tailored 3-cushion backrest + crisp piped top rail
    const backFrame = new THREE.Mesh(
      this.createRoundedBoxGeometry(0.28, 0.72, 3.16, 0.05),
      this.mats.velvetRose,
    );
    backFrame.position.set(-0.46, 0.62, 0);
    backFrame.castShadow = true;
    sofaGroup.add(backFrame);
    const backCushionGeo = this.createRoundedBoxGeometry(0.22, 0.54, 0.94, 0.05);
    for (let t = -1; t <= 1; t++) {
      const backCushion = new THREE.Mesh(backCushionGeo, this.mats.velvetRose);
      backCushion.position.set(-0.28, 0.66, t * 0.97);
      backCushion.rotation.z = 0.16;
      backCushion.castShadow = true;
      backCushion.receiveShadow = true;
      sofaGroup.add(backCushion);
    }

    // Rolled upholstered armrests + cashmere throw + accent pillows
    const armGeo = this.createRoundedBoxGeometry(1.16, 0.48, 0.28, 0.06);
    const pillowGeo = this.createRoundedBoxGeometry(0.24, 0.36, 0.42, 0.05);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(armGeo, this.mats.velvetRose);
      arm.position.set(0, 0.44, side * 1.48);
      arm.castShadow = true;
      sofaGroup.add(arm);

      const pillowA = new THREE.Mesh(pillowGeo, this.mats.creamLinen);
      pillowA.position.set(-0.18, 0.56, side * 1.12);
      pillowA.rotation.set(side * 0.14, side * 0.28, -0.32);
      pillowA.castShadow = true;
      const pillowB = new THREE.Mesh(pillowGeo, this.mats.blushSilk);
      pillowB.scale.set(0.85, 0.85, 0.85);
      pillowB.position.set(-0.08, 0.52, side * 0.84);
      pillowB.rotation.set(side * 0.08, side * 0.4, -0.45);
      sofaGroup.add(pillowA, pillowB);
    }

    // Draped cashmere throw blanket across one cushion
    const throwBlanket = new THREE.Mesh(
      this.createRoundedBoxGeometry(0.98, 0.04, 0.68, 0.02),
      this.mats.creamLinen,
    );
    throwBlanket.position.set(0.08, 0.42, -0.96);
    const throwDrop = new THREE.Mesh(
      this.createRoundedBoxGeometry(0.06, 0.24, 0.66, 0.02),
      this.mats.creamLinen,
    );
    throwDrop.position.set(0.54, 0.31, -0.96);
    sofaGroup.add(throwBlanket, throwDrop);
    this.group.add(sofaGroup);

    // Tall Brass & Linen Floor Lamp tucked beside sofa corner (-4.2, -1.35)
    const lampGroup = new THREE.Group();
    lampGroup.position.set(-4.2, 0, -1.35);
    this.addContactShadow(-4.2, -1.35, 0.5, 0.5, 0.45);
    const lampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.2, 0.04, 20),
      this.mats.marble,
    );
    lampBase.position.y = 0.02;
    const lampPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.02, 1.62, 10),
      this.mats.brass,
    );
    lampPole.position.y = 0.83;
    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.28, 0.34, 24, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xfff3e2,
        emissive: 0xffc77e,
        emissiveIntensity: 0.75,
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    lampShade.position.y = 1.68;
    const lampBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 10),
      this.mats.warmEmissiveBulb,
    );
    lampBulb.position.y = 1.64;
    lampGroup.add(lampBase, lampPole, lampShade, lampBulb);
    this.group.add(lampGroup);

    // 2. CALACATTA MARBLE & WALNUT COFFEE TABLE AT x=-1.1, z=0.6
    const tableGroup = new THREE.Group();
    tableGroup.position.set(-1.1, 0, 0.6);
    this.addContactShadow(-1.1, 0.6, 1.5, 2.1, 0.52);

    const marbleTop = new THREE.Mesh(
      this.createRoundedBoxGeometry(1.12, 0.055, 1.76, 0.08),
      this.mats.marble,
    );
    marbleTop.position.y = 0.45;
    marbleTop.castShadow = true;
    marbleTop.receiveShadow = true;
    tableGroup.add(marbleTop);

    const brassTrim = new THREE.Mesh(
      this.createRoundedBoxGeometry(1.14, 0.032, 1.78, 0.08),
      this.mats.brass,
    );
    brassTrim.position.y = 0.422;
    tableGroup.add(brassTrim);

    const lowerShelf = new THREE.Mesh(
      this.createRoundedBoxGeometry(0.88, 0.035, 1.46, 0.06),
      this.mats.darkWalnut,
    );
    lowerShelf.position.y = 0.16;
    lowerShelf.receiveShadow = true;
    tableGroup.add(lowerShelf);

    for (const lx of [-0.42, 0.42]) {
      for (const lz of [-0.68, 0.68]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.034, 0.022, 0.42, 12),
          this.mats.darkWalnut,
        );
        leg.position.set(lx, 0.21, lz);
        const legCap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.022, 0.06, 12),
          this.mats.brass,
        );
        legCap.position.set(lx, 0.03, lz);
        tableGroup.add(leg, legCap);
      }
    }

    // Art book stack on lower shelf
    const book1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.045, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x3b2a32, roughness: 0.7 }),
    );
    book1.position.set(0.05, 0.2, 0.25);
    const book2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.035, 0.38),
      this.mats.creamLinen,
    );
    book2.position.set(0.03, 0.24, 0.24);
    book2.rotation.y = 0.08;
    tableGroup.add(book1, book2);

    // Travertine tray + Fluted Glass Vase + Sculpted Rose Bouquet
    const tray = new THREE.Mesh(
      this.createRoundedBoxGeometry(0.56, 0.032, 0.96, 0.04),
      this.mats.travertine,
    );
    tray.position.set(0, 0.49, 0);
    tableGroup.add(tray);

    const vaseProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.085, 0),
      new THREE.Vector2(0.115, 0.1),
      new THREE.Vector2(0.105, 0.22),
      new THREE.Vector2(0.065, 0.29),
      new THREE.Vector2(0.082, 0.34),
    ];
    const vase = new THREE.Mesh(new THREE.LatheGeometry(vaseProfile, 22), this.mats.glass);
    vase.position.set(-0.04, 0.505, 0);
    tableGroup.add(vase);

    const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f6439, roughness: 0.7 });
    const petalMat = new THREE.MeshPhysicalMaterial({
      color: 0xd93860,
      roughness: 0.42,
      sheen: 0.7,
      sheenColor: new THREE.Color(0xffb5c8),
    });
    for (let r = 0; r < 7; r++) {
      const ang = (r / 7) * Math.PI * 2;
      const rad = r === 0 ? 0 : 0.075;
      const rx = -0.04 + Math.cos(ang) * rad;
      const rz = Math.sin(ang) * rad;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 6), stemMat);
      stem.position.set(rx * 0.8, 0.72, rz * 0.8);
      stem.rotation.set(Math.sin(ang) * 0.16, 0, -Math.cos(ang) * 0.16);
      tableGroup.add(stem);

      const roseHead = new THREE.Group();
      roseHead.position.set(rx, 0.87 + (r % 2) * 0.035, rz);
      const centerBud = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), petalMat);
      roseHead.add(centerBud);
      for (let p = 0; p < 4; p++) {
        const pang = (p / 4) * Math.PI * 2;
        const pLeaf = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), petalMat);
        pLeaf.scale.set(0.95, 1.05, 0.38);
        pLeaf.position.set(Math.cos(pang) * 0.024, 0, Math.sin(pang) * 0.024);
        pLeaf.rotation.y = pang;
        roseHead.add(pLeaf);
      }
      tableGroup.add(roseHead);
    }

    // Hurricane-glass pillar candles
    const waxMat = new THREE.MeshStandardMaterial({ color: 0xfff4e4, roughness: 0.42 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffcf7a });
    for (const cz of [-0.34, 0.34]) {
      const brassBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.062, 0.02, 16),
        this.mats.brass,
      );
      brassBase.position.set(0.14, 0.51, cz);
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.04, 0.13, 14), waxMat);
      candle.position.set(0.14, 0.585, cz);
      const glassChimney = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.056, 0.21, 16, 1, true),
        this.mats.glass,
      );
      glassChimney.position.set(0.14, 0.625, cz);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.055, 8), flameMat);
      flame.position.set(0.14, 0.675, cz);
      tableGroup.add(brassBase, candle, glassChimney, flame);
    }
    this.group.add(tableGroup);

    // 3. LOW-PROFILE ARCHITECTURAL TRAVERTINE HEARTH AT x=3.8, z=0.6 (keeps full sightlines across Grand Hall)
    const fireplace = new THREE.Group();
    fireplace.position.set(3.8, 0, 0.6);
    this.addContactShadow(3.8, 0.6, 1.45, 2.5, 0.55);

    // Stepped stone hearth slab
    const hearthSlab = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.12, 2.42), this.mats.travertine);
    hearthSlab.position.set(-0.08, 0.06, 0);
    hearthSlab.castShadow = true;
    hearthSlab.receiveShadow = true;
    fireplace.add(hearthSlab);

    // Flanking fireplace surround jambs & low frieze
    for (const side of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.96, 0.52), this.mats.travertine);
      jamb.position.set(0.04, 0.56, side * 0.82);
      jamb.castShadow = true;
      jamb.receiveShadow = true;
      fireplace.add(jamb);
    }
    const backHearth = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.96, 1.15), this.mats.travertine);
    backHearth.position.set(0.29, 0.56, 0);
    fireplace.add(backHearth);

    const lintelFrieze = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.22, 2.22), this.mats.travertine);
    lintelFrieze.position.set(0.02, 1.08, 0);
    lintelFrieze.castShadow = true;
    fireplace.add(lintelFrieze);

    // Waist-height molded mantel shelf (open above y=1.24 so Bedroom & Dance Floor remain in full view)
    const mantelShelf = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 2.38), this.mats.travertine);
    mantelShelf.position.set(-0.04, 1.22, 0);
    mantelShelf.castShadow = true;
    fireplace.add(mantelShelf);

    // Blackened firebrick cavity back wall & hearth floor
    const fireBrickMat = new THREE.MeshStandardMaterial({ color: 0x1e1412, roughness: 0.95 });
    const fireBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 1.12), fireBrickMat);
    fireBack.position.set(0.02, 0.52, 0);
    const fireFloor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 1.12), fireBrickMat);
    fireFloor.position.set(-0.18, 0.13, 0);
    fireplace.add(fireBack, fireFloor);

    // Wrought iron grate & stacked birch logs
    const grate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.78), this.mats.matteBlackIron);
    grate.position.set(-0.22, 0.18, 0);
    fireplace.add(grate);

    const logMat = new THREE.MeshStandardMaterial({ color: 0x4b3324, roughness: 0.92 });
    for (const [ly, lz, rot] of [
      [0.25, -0.17, 0.15],
      [0.25, 0.17, -0.18],
      [0.35, 0, 0.08],
    ]) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.64, 10), logMat);
      log.rotation.x = Math.PI / 2 + rot;
      log.position.set(-0.22, ly, lz);
      fireplace.add(log);
    }

    // Glowing embers + animated warm flame tongues
    const emberMat = new THREE.MeshStandardMaterial({
      color: 0xff6b2b,
      emissive: 0xff4500,
      emissiveIntensity: 2.3,
    });
    for (let e = 0; e < 6; e++) {
      const ember = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), emberMat);
      ember.position.set(-0.24, 0.21 + (e % 2) * 0.04, -0.28 + e * 0.11);
      fireplace.add(ember);
      this.fireplaceEmbers.push(ember);
    }
    const fireMat = new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.88,
    });
    for (let f = 0; f < 4; f++) {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.36, 8), fireMat);
      flame.position.set(-0.23, 0.48 + (f % 2) * 0.06, -0.2 + f * 0.13);
      fireplace.add(flame);
      this.flameTongues.push(flame);
    }

    // Mantel decor: brass candlesticks on left & smoked ceramic vessel on right
    for (const cz of [-0.9, -0.76]) {
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.05, 0.18, 12),
        this.mats.brass,
      );
      stick.position.set(-0.28, 1.35, cz);
      const taper = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.13, 8), waxMat);
      taper.position.set(-0.28, 1.49, cz);
      fireplace.add(stick, taper);
    }
    const mantelVase = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.06, 0),
          new THREE.Vector2(0.09, 0.12),
          new THREE.Vector2(0.045, 0.24),
          new THREE.Vector2(0.06, 0.27),
        ],
        16,
      ),
      this.mats.darkWalnut,
    );
    mantelVase.position.set(-0.28, 1.26, 0.84);
    fireplace.add(mantelVase);
    this.group.add(fireplace);

    this.addWarmLight(2.3, 0.9, 0.6, 0xff9648, 2.75, 10, true);
    this.addWarmLight(0, 3.15, 1.0, 0xffe0c0, 2.65, 20);
  }

  private buildBedroom(): void {
    const bed = new THREE.Group();
    bed.position.set(14.5, 0, -3.0);
    this.addContactShadow(14.5, -3.0, 3.8, 3.0, 0.56);

    // Walnut platform frame with mitered lip & recessed plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 2.36), this.mats.matteBlackIron);
    plinth.position.y = 0.06;
    const frame = new THREE.Mesh(
      this.createRoundedBoxGeometry(3.4, 0.24, 2.54, 0.04),
      this.mats.darkWalnut,
    );
    frame.position.y = 0.24;
    frame.castShadow = true;
    frame.receiveShadow = true;
    bed.add(plinth, frame);

    // Rounded luxury pillow-top mattress
    const mattress = new THREE.Mesh(
      this.createRoundedBoxGeometry(3.06, 0.34, 2.28, 0.07),
      this.mats.creamLinen,
    );
    mattress.position.set(-0.04, 0.52, 0);
    mattress.castShadow = true;
    mattress.receiveShadow = true;
    bed.add(mattress);

    // Plush contoured velvet duvet + folded top cuff + quilted foot runner
    const duvet = new THREE.Mesh(
      this.createRoundedBoxGeometry(2.15, 0.36, 2.34, 0.09),
      this.mats.velvetRose,
    );
    duvet.position.set(-0.46, 0.54, 0);
    duvet.castShadow = true;
    duvet.receiveShadow = true;
    const topCuff = new THREE.Mesh(
      this.createRoundedBoxGeometry(0.42, 0.14, 2.32, 0.06),
      this.mats.creamLinen,
    );
    topCuff.position.set(0.48, 0.68, 0);
    const runner = new THREE.Mesh(
      this.createRoundedBoxGeometry(0.68, 0.06, 2.38, 0.03),
      this.mats.blushSilk,
    );
    runner.position.set(-1.12, 0.72, 0);
    bed.add(duvet, topCuff, runner);

    // Tall wingback channel-tufted headboard
    const hbBack = new THREE.Mesh(
      this.createRoundedBoxGeometry(0.18, 1.56, 2.66, 0.05),
      this.mats.darkWalnut,
    );
    hbBack.position.set(1.64, 0.96, 0);
    hbBack.castShadow = true;
    bed.add(hbBack);

    const panelGeo = this.createRoundedBoxGeometry(0.12, 1.24, 0.34, 0.03);
    for (let c = -3; c <= 3; c++) {
      const channel = new THREE.Mesh(panelGeo, this.mats.velvetRose);
      channel.position.set(1.53, 0.98, c * 0.35);
      channel.castShadow = true;
      bed.add(channel);
    }
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(
        this.createRoundedBoxGeometry(0.36, 1.56, 0.14, 0.04),
        this.mats.darkWalnut,
      );
      wing.position.set(1.5, 0.96, side * 1.32);
      bed.add(wing);
    }

    // 4 Sculpted sleeping pillows + 2 lumbar cushions
    const bigPillowGeo = this.createRoundedBoxGeometry(0.46, 0.18, 0.78, 0.06);
    const smallPillowGeo = this.createRoundedBoxGeometry(0.34, 0.15, 0.56, 0.05);
    for (const pz of [-0.56, 0.56]) {
      const backPillow = new THREE.Mesh(bigPillowGeo, this.mats.creamLinen);
      backPillow.position.set(1.26, 0.82, pz);
      backPillow.rotation.z = 0.42;
      backPillow.castShadow = true;

      const frontPillow = new THREE.Mesh(smallPillowGeo, this.mats.blushSilk);
      frontPillow.position.set(1.06, 0.78, pz * 0.92);
      frontPillow.rotation.z = 0.28;
      frontPillow.castShadow = true;
      bed.add(backPillow, frontPillow);
    }

    // Natural scattered curved rose petals on duvet
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xe2476f,
      roughness: 0.48,
      side: THREE.DoubleSide,
    });
    for (let p = 0; p < 14; p++) {
      const petal = new THREE.Mesh(new THREE.CircleGeometry(0.052, 7), petalMat);
      petal.rotation.x = -Math.PI / 2 + (p % 3) * 0.12;
      petal.rotation.z = p * 0.7;
      petal.position.set(-0.95 + (p % 5) * 0.42, 0.74, -0.78 + Math.floor(p / 5) * 0.65);
      bed.add(petal);
    }

    // Twin fluted walnut & marble-top nightstands + ceramic/brass table lamps
    for (const side of [-1, 1]) {
      const nz = side * 1.78;
      this.addContactShadow(14.5 + 1.35, -3.0 + nz, 0.8, 0.8, 0.45);
      const standBody = new THREE.Mesh(
        this.createRoundedBoxGeometry(0.62, 0.48, 0.62, 0.03),
        this.mats.darkWalnut,
      );
      standBody.position.set(1.35, 0.3, nz);
      standBody.castShadow = true;
      const standTop = new THREE.Mesh(
        this.createRoundedBoxGeometry(0.66, 0.04, 0.66, 0.025),
        this.mats.marble,
      );
      standTop.position.set(1.35, 0.56, nz);
      const drawerPull = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.18), this.mats.brass);
      drawerPull.position.set(1.03, 0.4, nz);
      bed.add(standBody, standTop, drawerPull);

      // Sculpted Lathe ceramic + brass lamp base
      const lampProfile = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.11, 0),
        new THREE.Vector2(0.12, 0.06),
        new THREE.Vector2(0.06, 0.14),
        new THREE.Vector2(0.08, 0.24),
        new THREE.Vector2(0.025, 0.3),
      ];
      const lampBase = new THREE.Mesh(new THREE.LatheGeometry(lampProfile, 18), this.mats.brass);
      lampBase.position.set(1.35, 0.58, nz);
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.21, 0.25, 20, 1, true),
        new THREE.MeshStandardMaterial({
          color: 0xfff2e0,
          emissive: 0xffc77e,
          emissiveIntensity: 0.88,
          roughness: 0.85,
          side: THREE.DoubleSide,
        }),
      );
      shade.position.set(1.35, 0.96, nz);
      bed.add(lampBase, shade);
    }

    this.group.add(bed);
    this.addWarmLight(14.0, 2.5, -3.0, 0xffd2a4, 2.55, 16);
  }

  private buildMemoryGallery(): void {
    // Tufted center gallery ottoman bench at x=2.0, z=-10.8
    const bench = new THREE.Group();
    bench.position.set(2.0, 0, -10.8);
    this.addContactShadow(2.0, -10.8, 2.5, 1.3, 0.52);

    const frame = new THREE.Mesh(
      this.createRoundedBoxGeometry(2.24, 0.12, 1.02, 0.04),
      this.mats.darkWalnut,
    );
    frame.position.y = 0.34;
    frame.castShadow = true;
    const cushion = new THREE.Mesh(
      this.createRoundedBoxGeometry(2.16, 0.2, 0.94, 0.06),
      this.mats.velvetRose,
    );
    cushion.position.y = 0.48;
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    bench.add(frame, cushion);

    for (const lx of [-0.92, 0.92]) {
      for (const lz of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.024, 0.34, 10),
          this.mats.brass,
        );
        leg.position.set(lx, 0.17, lz);
        bench.add(leg);
      }
    }
    this.group.add(bench);
    this.addWarmLight(2.0, 3.25, -10.8, 0xffe4c4, 3.0, 16);
  }

  private buildAll20MemoryFrames(): void {
    // Generous large museum-scale frames (2.24m x 1.72m) with clear unglazed 4:3 photography
    const outerGeo = new THREE.BoxGeometry(2.24, 1.72, 0.09);
    const filletGeo = new THREE.BoxGeometry(2.06, 1.54, 0.098);
    const matboardGeo = new THREE.BoxGeometry(1.98, 1.46, 0.102);
    const glowGeo = new THREE.BoxGeometry(2.34, 1.82, 0.035);
    const artGeo = new THREE.PlaneGeometry(1.84, 1.32);
    const hitGeo = new THREE.BoxGeometry(2.36, 1.86, 0.45);

    for (const placement of MEMORY_FRAME_PLACEMENTS) {
      const frameGroup = new THREE.Group();
      frameGroup.position.set(placement.x, placement.y, placement.z);
      frameGroup.rotation.y = placement.rotY;

      const outer = new THREE.Mesh(outerGeo, this.mats.darkWalnut);
      outer.castShadow = true;
      const brassFillet = new THREE.Mesh(filletGeo, this.mats.brass);
      const archivalMat = new THREE.Mesh(matboardGeo, this.mats.creamLinen);
      frameGroup.add(outer, brassFillet, archivalMat);

      // Gallery brass picture light mounted above frame
      const picLightArm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8),
        this.mats.brass,
      );
      picLightArm.rotation.x = Math.PI / 2;
      picLightArm.position.set(0, 0.96, 0.12);
      const picLightHood = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.88, 10),
        this.mats.brass,
      );
      picLightHood.rotation.z = Math.PI / 2;
      picLightHood.position.set(0, 0.96, 0.24);
      const picLightGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.78, 0.03),
        this.mats.warmEmissiveBulb,
      );
      picLightGlow.rotation.x = Math.PI / 2;
      picLightGlow.position.set(0, 0.928, 0.24);
      frameGroup.add(picLightArm, picLightHood, picLightGlow);

      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xffb3c6,
        transparent: true,
        opacity: 0.14,
      });
      const glowBorder = new THREE.Mesh(glowGeo, glowMat);
      glowBorder.position.z = -0.015;
      frameGroup.add(glowBorder);

      const fallbackTex = createMemoryFallbackTexture(
        placement.slotIndex,
        `Memory ${placement.slotIndex}`,
        'Tap to explore memory',
      );
      fallbackTex.anisotropy = this.maxAnisotropy;

      // Exact un-tonemapped print material so uploaded photographs keep 1:1 original clarity, contrast, and color
      const artMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: fallbackTex,
        toneMapped: false,
      });
      const artMesh = new THREE.Mesh(artGeo, artMat);
      artMesh.position.z = 0.056;
      frameGroup.add(artMesh);

      const hitbox = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
      hitbox.position.z = 0.12;
      hitbox.userData.memorySlot = placement.slotIndex;
      frameGroup.add(hitbox);

      this.group.add(frameGroup);
      this.interactables.push(hitbox);
      this.memoryFrames.set(placement.slotIndex, {
        slotIndex: placement.slotIndex,
        group: frameGroup,
        artMesh,
        glowBorder,
        hitbox,
        loadedUrl: null,
        pendingUrl: null,
        loadedTitle: '',
      });
    }
  }

  private loadExactPhotoTexture(blob: Blob): Promise<{ tex: THREE.Texture; aspect: number }> {
    return new Promise((resolve, reject) => {
      const objUrl = URL.createObjectURL(blob);
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        try {
          const iw = img.naturalWidth || img.width || 1024;
          const ih = img.naturalHeight || img.height || 768;
          const aspect = iw / Math.max(1, ih);

          let source: HTMLImageElement | HTMLCanvasElement = img;
          const maxDim = 2048;
          if (iw > maxDim || ih > maxDim) {
            const scale = Math.min(maxDim / iw, maxDim / ih);
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(iw * scale);
            canvas.height = Math.round(ih * scale);
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              source = canvas;
            }
          }

          const tex = new THREE.Texture(source);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.generateMipmaps = false;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.wrapS = THREE.ClampToEdgeWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.needsUpdate = true;

          if (source !== img) {
            URL.revokeObjectURL(objUrl);
          } else {
            // Delay revoking until next tick after GPU upload queues safely
            setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
          }

          resolve({ tex, aspect });
        } catch (err) {
          URL.revokeObjectURL(objUrl);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        reject(new Error('Image decode failed'));
      };
      img.src = objUrl;
    });
  }

  public syncMemories(memories: MemoryItem[], authToken: string | null): void {
    for (const mem of memories) {
      const visual = this.memoryFrames.get(mem.slotIndex);
      if (!visual) continue;

      const mat = visual.artMesh.material as THREE.MeshBasicMaterial;
      if (mem.imagePath) {
        if (visual.loadedUrl === mem.imagePath || visual.pendingUrl === mem.imagePath) continue;
        const requestedUrl = mem.imagePath;
        visual.pendingUrl = requestedUrl;
        fetch(requestedUrl, {
          credentials: 'include',
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
        })
          .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('Image fetch failed'))))
          .then((blob) => this.loadExactPhotoTexture(blob))
          .then(({ tex, aspect }) => {
            if (visual.pendingUrl !== requestedUrl) {
              tex.dispose();
              return;
            }
            visual.pendingUrl = null;
            visual.loadedUrl = requestedUrl;
            mat.map?.dispose();
            mat.map = tex;
            mat.toneMapped = false;
            mat.needsUpdate = true;

            // Fit photo cleanly inside the 1.90m x 1.38m museum matboard opening with zero bars or cropping
            const maxW = 1.9;
            const maxH = 1.38;
            let fitW = maxW;
            let fitH = maxW / Math.max(0.1, aspect);
            if (fitH > maxH) {
              fitH = maxH;
              fitW = maxH * aspect;
            }
            visual.artMesh.scale.set(fitW / 1.84, fitH / 1.32, 1);
          })
          .catch(() => {
            if (visual.pendingUrl === requestedUrl) {
              visual.pendingUrl = null;
            }
          });
      } else if (visual.loadedUrl !== null || visual.loadedTitle !== mem.title) {
        visual.pendingUrl = null;
        visual.loadedUrl = null;
        visual.loadedTitle = mem.title;
        mat.map?.dispose();
        const fallback = createMemoryFallbackTexture(mem.slotIndex, mem.title, mem.memoryDate);
        fallback.anisotropy = this.maxAnisotropy;
        mat.map = fallback;
        mat.toneMapped = true;
        mat.needsUpdate = true;
        visual.artMesh.scale.set(1, 1, 1);
      }
    }
  }

  public setHighlightedMemorySlot(slotIndex: number | null): void {
    for (const [idx, visual] of this.memoryFrames.entries()) {
      const mat = visual.glowBorder.material as THREE.MeshBasicMaterial;
      mat.opacity = idx === slotIndex ? 0.85 : 0.1;
      mat.color.setHex(idx === slotIndex ? 0xffd27d : 0xffb3c6);
    }
  }

  private buildBalcony(): THREE.Points {
    // Stone piers + forged iron rail + glass panels
    for (const [px, pz] of [
      [-13.7, -13.7],
      [-8.8, -13.7],
      [-4.1, -13.7],
      [-13.7, -9.6],
      [-13.7, -6.1],
    ]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.12, 0.24), this.mats.travertine);
      pier.position.set(px, 0.56, pz);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.3), this.mats.travertine);
      cap.position.set(px, 1.14, pz);
      this.group.add(pier, cap);
    }

    const northRail = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.06, 0.07), this.mats.matteBlackIron);
    northRail.position.set(-8.8, 1.05, -13.7);
    const westRail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 7.8), this.mats.matteBlackIron);
    westRail.position.set(-13.7, 1.05, -9.6);
    this.group.add(northRail, westRail);

    const northGlass = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.92, 0.03), this.mats.glass);
    northGlass.position.set(-8.8, 0.54, -13.7);
    const westGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.92, 7.4), this.mats.glass);
    westGlass.position.set(-13.7, 0.54, -9.6);
    this.group.add(northGlass, westGlass);

    // Teak & Linen Cushion Lounge Chairs at x=-11.4 and -8.4, z=-10.0
    for (const cx of [-11.4, -8.4]) {
      this.addContactShadow(cx, -10.0, 0.95, 0.95, 0.45);
      const chair = new THREE.Group();
      chair.position.set(cx, 0, -10.0);
      chair.rotation.y = cx < -10 ? 0.35 : -0.35;

      const baseFrame = new THREE.Mesh(
        this.createRoundedBoxGeometry(0.76, 0.08, 0.76, 0.03),
        this.mats.darkWalnut,
      );
      baseFrame.position.y = 0.26;
      const seatCushion = new THREE.Mesh(
        this.createRoundedBoxGeometry(0.7, 0.14, 0.7, 0.05),
        this.mats.creamLinen,
      );
      seatCushion.position.y = 0.37;
      const backCushion = new THREE.Mesh(
        this.createRoundedBoxGeometry(0.68, 0.44, 0.14, 0.05),
        this.mats.creamLinen,
      );
      backCushion.position.set(0, 0.6, -0.26);
      backCushion.rotation.x = -0.18;
      chair.add(baseFrame, seatCushion, backCushion);

      for (const lx of [-0.32, 0.32]) {
        for (const lz of [-0.32, 0.32]) {
          const leg = new THREE.Mesh(
            new THREE.CylinderGeometry(0.025, 0.02, 0.26, 8),
            this.mats.darkWalnut,
          );
          leg.position.set(lx, 0.13, lz);
          chair.add(leg);
        }
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.72), this.mats.darkWalnut);
        arm.position.set(lx * 1.1, 0.52, -0.02);
        chair.add(arm);
      }
      this.group.add(chair);
    }

    // Calacatta Marble Bistro Table with Wine Glasses & Candle at (-9.9, 0, -10.0)
    this.addContactShadow(-9.9, -10.0, 0.95, 0.95, 0.45);
    const bistroTop = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 24), this.mats.marble);
    bistroTop.position.set(-9.9, 0.58, -10.0);
    const bistroBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.03, 18), this.mats.brass);
    bistroBase.position.set(-9.9, 0.015, -10.0);
    const bistroLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.55, 12), this.mats.brass);
    bistroLeg.position.set(-9.9, 0.29, -10.0);
    this.group.add(bistroTop, bistroBase, bistroLeg);

    for (const gx of [-10.06, -9.74]) {
      const wineGlass = new THREE.Mesh(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(0.04, 0),
            new THREE.Vector2(0.006, 0.015),
            new THREE.Vector2(0.006, 0.09),
            new THREE.Vector2(0.044, 0.14),
            new THREE.Vector2(0.036, 0.2),
          ],
          14,
        ),
        this.mats.glass,
      );
      wineGlass.position.set(gx, 0.6, -10.04);
      this.group.add(wineGlass);
    }

    // Planters on balcony corners
    for (const [px, pz] of [
      [-13.0, -13.0],
      [-4.6, -13.0],
      [-13.0, -6.5],
    ]) {
      this.addOliveOrFigPlanter(px, pz, 0.85);
    }

    // Draped overhead catenary string light cord + warm Edison bulbs
    const cordPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const fx = -13.4 + t * 9.0;
      const fy = 2.75 - Math.sin(t * Math.PI) * 0.42;
      cordPts.push(new THREE.Vector3(fx, fy + 0.04, -13.2));
      const socket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.04, 8),
        this.mats.matteBlackIron,
      );
      socket.position.set(fx, fy + 0.02, -13.2);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), this.mats.warmEmissiveBulb);
      bulb.position.set(fx, fy - 0.02, -13.2);
      this.group.add(socket, bulb);
    }
    const cord = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts), 24, 0.01, 6, false),
      this.mats.matteBlackIron,
    );
    this.group.add(cord);

    // Night City Skyline + Warm Window Grids
    const buildingMat = new THREE.MeshStandardMaterial({ color: 0x151828, roughness: 0.85 });
    const windowMat = new THREE.MeshBasicMaterial({ color: 0xffd993 });
    for (let i = 0; i < 16; i++) {
      const bx = -28 + i * 3.8;
      const bz = -32 - (i % 3) * 4;
      const bh = 8 + ((i * 5) % 12);
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(2.6, bh, 2.6), buildingMat);
      bldg.position.set(bx, bh / 2 - 4, bz);
      this.group.add(bldg);
      for (let w = 0; w < 3; w++) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.35), windowMat);
        win.position.set(bx + (w - 1) * 0.55, bh * 0.55 - 2, bz + 1.32);
        this.group.add(win);
      }
    }

    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 22, 18),
      new THREE.MeshBasicMaterial({ color: 0xfff3d6 }),
    );
    moon.position.set(-16, 18, -42);
    this.group.add(moon);

    const starCount = 240;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      const r = 52;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r + 4;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r - 10;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xfff8e6, size: 0.25, transparent: true, opacity: 0.85 }),
    );
    this.group.add(starField);
    return starField;
  }

  private buildRomanticGarden(): void {
    // Lush stone-bordered courtyard garden terrace pad
    const gardenGround = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 0.1, 14.2),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: createGrassTexture(this.maxAnisotropy),
        roughness: 0.92,
      }),
    );
    gardenGround.position.set(-13.6, -0.06, 2.4);
    gardenGround.receiveShadow = true;
    this.group.add(gardenGround);

    // Stone courtyard apron surrounding the fountain
    const stoneApron = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.3, 0.04, 32),
      this.mats.travertine,
    );
    stoneApron.position.set(-14.0, 0.015, 2.5);
    stoneApron.receiveShadow = true;
    this.group.add(stoneApron);

    // Sculpted Lathe Carved Limestone Fountain at x=-14, z=2.5
    const fountain = new THREE.Group();
    fountain.position.set(-14.0, 0, 2.5);
    const basinWall = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(1.05, 0),
          new THREE.Vector2(1.42, 0),
          new THREE.Vector2(1.46, 0.42),
          new THREE.Vector2(1.52, 0.48),
          new THREE.Vector2(1.28, 0.48),
          new THREE.Vector2(1.24, 0.12),
          new THREE.Vector2(0, 0.12),
        ],
        28,
      ),
      this.mats.marble,
    );
    basinWall.castShadow = true;
    basinWall.receiveShadow = true;
    fountain.add(basinWall);

    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x72c8ea,
      roughness: 0.08,
      metalness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.78,
    });
    const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(1.26, 28), waterMat);
    waterDisc.rotation.x = -Math.PI / 2;
    waterDisc.position.y = 0.4;
    fountain.add(waterDisc);
    this.fountainRipples.push(waterDisc);

    const spire = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0.1),
          new THREE.Vector2(0.32, 0.1),
          new THREE.Vector2(0.18, 0.65),
          new THREE.Vector2(0.24, 1.05),
          new THREE.Vector2(0.68, 1.24),
          new THREE.Vector2(0.72, 1.32),
          new THREE.Vector2(0.16, 1.32),
          new THREE.Vector2(0.12, 1.72),
          new THREE.Vector2(0, 1.82),
        ],
        24,
      ),
      this.mats.marble,
    );
    spire.castShadow = true;
    fountain.add(spire);
    this.group.add(fountain);

    // Slatted Teak & Cast-Iron Garden Bench at x=-16.4, z=-2.0
    this.addContactShadow(-16.4, -2.0, 2.0, 1.0, 0.48);
    const bench = new THREE.Group();
    bench.position.set(-16.4, 0, -2.0);
    bench.rotation.y = Math.PI / 4;
    for (let s = 0; s < 4; s++) {
      const seatSlat = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.04, 0.13), this.mats.darkWalnut);
      seatSlat.position.set(0, 0.44, -0.22 + s * 0.15);
      bench.add(seatSlat);
    }
    for (let b = 0; b < 3; b++) {
      const backSlat = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.11, 0.04), this.mats.darkWalnut);
      backSlat.position.set(0, 0.58 + b * 0.14, -0.28);
      bench.add(backSlat);
    }
    for (const bx of [-0.8, 0.8]) {
      const legFront = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.06), this.mats.matteBlackIron);
      legFront.position.set(bx, 0.29, 0.22);
      const legBack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.96, 0.06), this.mats.matteBlackIron);
      legBack.position.set(bx, 0.48, -0.28);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.56), this.mats.darkWalnut);
      arm.position.set(bx, 0.6, -0.02);
      bench.add(legFront, legBack, arm);
    }
    this.group.add(bench);

    // Victorian Fluted Garden Lantern Posts
    for (const [lx, lz] of [
      [-10.5, 5.5],
      [-17.2, 4.5],
      [-12.0, -2.5],
    ]) {
      this.addContactShadow(lx, lz, 0.5, 0.5, 0.45);
      const postPlinth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.15, 0.24, 10),
        this.mats.matteBlackIron,
      );
      postPlinth.position.set(lx, 0.12, lz);
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.065, 2.0, 10),
        this.mats.matteBlackIron,
      );
      post.position.set(lx, 1.14, lz);
      const lanternGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.11, 0.28, 6),
        this.mats.warmEmissiveBulb,
      );
      lanternGlass.position.set(lx, 2.26, lz);
      const lanternCap = new THREE.Mesh(
        new THREE.ConeGeometry(0.2, 0.14, 6),
        this.mats.matteBlackIron,
      );
      lanternCap.position.set(lx, 2.47, lz);
      this.group.add(postPlinth, post, lanternGlass, lanternCap);
    }

    // Shared balanced warm outdoor light for Balcony & Romantic Garden
    this.addWarmLight(-12.5, 3.0, -3.2, 0xffd28a, 2.5, 22);

    // Hidden Surprise Gift Box on a carved marble garden plinth at SURPRISE_GIFT_POS
    this.giftGroup.position.set(SURPRISE_GIFT_POS.x, 0, SURPRISE_GIFT_POS.z);
    this.addContactShadow(SURPRISE_GIFT_POS.x, SURPRISE_GIFT_POS.z, 0.9, 0.9, 0.48);

    const giftBox = new THREE.Mesh(
      this.createRoundedBoxGeometry(0.58, 0.42, 0.58, 0.03),
      new THREE.MeshPhysicalMaterial({ color: 0xb8244b, roughness: 0.28, clearcoat: 0.45 }),
    );
    giftBox.position.y = 0.22;
    giftBox.castShadow = true;
    const giftLid = new THREE.Mesh(
      this.createRoundedBoxGeometry(0.62, 0.08, 0.62, 0.025),
      new THREE.MeshPhysicalMaterial({ color: 0xc92a54, roughness: 0.25, clearcoat: 0.5 }),
    );
    giftLid.position.y = 0.44;
    this.giftGroup.add(giftBox, giftLid);

    const ribbon1 = new THREE.Mesh(new THREE.BoxGeometry(0.63, 0.49, 0.09), this.mats.brass);
    ribbon1.position.y = 0.245;
    const ribbon2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.49, 0.63), this.mats.brass);
    ribbon2.position.y = 0.245;
    this.giftGroup.add(ribbon1, ribbon2);

    for (const rotY of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const bowLoop = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 8, 16), this.mats.brass);
      bowLoop.position.set(Math.cos(rotY) * 0.075, 0.52, Math.sin(rotY) * 0.075);
      bowLoop.rotation.y = rotY;
      bowLoop.rotation.x = 0.5;
      this.giftGroup.add(bowLoop);
    }

    this.giftSparkle = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe28a }),
    );
    this.giftSparkle.position.y = 0.78;
    this.giftGroup.add(this.giftSparkle);

    const giftHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.0, 0.95),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    giftHit.position.y = 0.5;
    giftHit.userData.action = 'open_gift';
    this.giftGroup.add(giftHit);
    this.interactables.push(giftHit);
    this.group.add(this.giftGroup);
  }

  private buildDanceCorner(): void {
    // Inlaid round parquet & brass-ring medallion dance stage
    const danceFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(2.85, 2.85, 0.036, 40),
      this.mats.darkWalnut,
    );
    danceFloor.position.set(12.2, 0.018, 4.3);
    danceFloor.receiveShadow = true;
    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(2.86, 0.03, 10, 48), this.mats.brass);
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.set(12.2, 0.032, 4.3);
    this.group.add(danceFloor, brassRing);

    // Architectural walnut acoustic slat wall behind Hi-Fi stage (x=17.64)
    for (let i = 0; i < 18; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.55, 0.08), this.mats.darkWalnut);
      slat.position.set(17.64, 1.88, 1.9 + i * 0.28);
      this.group.add(slat);
    }

    // Walnut & Brass Floorstanding Reference Tower Speakers
    const coneMat = new THREE.MeshStandardMaterial({ color: 0x18161a, roughness: 0.48 });
    for (const sz of [2.0, 6.6]) {
      this.addContactShadow(16.6, sz, 0.9, 0.85, 0.52);
      const spk = new THREE.Group();
      spk.position.set(16.6, 0, sz);
      spk.rotation.y = -Math.PI / 2;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.62), this.mats.matteBlackIron);
      plinth.position.y = 0.03;
      const cab = new THREE.Mesh(
        this.createRoundedBoxGeometry(0.64, 1.44, 0.52, 0.035),
        this.mats.darkWalnut,
      );
      cab.position.y = 0.78;
      cab.castShadow = true;
      const baffle = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.32, 0.04), this.mats.matteBlackIron);
      baffle.position.set(0, 0.78, 0.25);

      const wooferRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.016, 10, 24), this.mats.brass);
      wooferRing.position.set(0, 0.56, 0.275);
      const wooferCone = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.11, 0.04, 20), coneMat);
      wooferCone.rotation.x = Math.PI / 2;
      wooferCone.position.set(0, 0.56, 0.26);

      const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 10, 20), this.mats.brass);
      midRing.position.set(0, 1.02, 0.275);
      const tweeter = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), this.mats.brass);
      tweeter.position.set(0, 1.24, 0.265);

      spk.add(plinth, cab, baffle, wooferRing, wooferCone, midRing, tweeter);
      this.group.add(spk);
    }

    // Walnut Vinyl Turntable Console between speakers at (16.85, 0, 4.3)
    this.addContactShadow(16.85, 4.3, 0.85, 1.6, 0.48);
    const consoleCab = new THREE.Mesh(
      this.createRoundedBoxGeometry(0.62, 0.76, 1.42, 0.03),
      this.mats.darkWalnut,
    );
    consoleCab.position.set(16.85, 0.42, 4.3);
    consoleCab.castShadow = true;
    const turntableBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.05, 0.52),
      this.mats.matteBlackIron,
    );
    turntableBase.position.set(16.85, 0.825, 4.3);
    const vinylPlatter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 0.015, 24),
      this.mats.brass,
    );
    vinylPlatter.position.set(16.85, 0.86, 4.3);
    this.group.add(consoleCab, turntableBase, vinylPlatter);

    // Suspended Sculptural Frosted Glass Pendant Orbs from Ceiling Canopy
    const ceilingCanopy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.05, 24),
      this.mats.brass,
    );
    ceilingCanopy.position.set(12.2, 3.83, 4.3);
    this.group.add(ceilingCanopy);

    const orbOffsets = [
      { x: 11.5, y: 3.1, z: 3.7, color: 0xffb3c6 },
      { x: 12.4, y: 2.95, z: 4.9, color: 0xffe2a8 },
      { x: 12.9, y: 3.18, z: 3.9, color: 0xf7b89c },
    ];
    for (const o of orbOffsets) {
      const pendantGroup = new THREE.Group();
      pendantGroup.position.set(o.x, o.y, o.z);
      const cordLen = 3.85 - o.y;
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, cordLen, 6),
        this.mats.brass,
      );
      rod.position.y = cordLen / 2;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.06, 12), this.mats.brass);
      cap.position.y = 0.14;
      const globe = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 16, 14),
        new THREE.MeshStandardMaterial({
          color: o.color,
          emissive: o.color,
          emissiveIntensity: 0.78,
          roughness: 0.15,
          transparent: true,
          opacity: 0.9,
        }),
      );
      pendantGroup.add(rod, cap, globe);
      pendantGroup.userData.baseY = o.y;
      this.group.add(pendantGroup);
      this.danceOrbs.push(pendantGroup);
    }

    this.addWarmLight(12.2, 3.05, 4.3, 0xffc6d6, 2.7, 13);
  }

  public update(dt: number, elapsed: number): void {
    for (let i = 0; i < this.fireplaceEmbers.length; i++) {
      const e = this.fireplaceEmbers[i];
      e.scale.setScalar(0.9 + Math.sin(elapsed * 7 + i) * 0.14);
    }
    for (let i = 0; i < this.flameTongues.length; i++) {
      const f = this.flameTongues[i];
      f.scale.y = 0.85 + Math.sin(elapsed * 11 + i * 1.9) * 0.25;
      f.rotation.z = Math.sin(elapsed * 8 + i) * 0.12;
    }
    for (const r of this.fountainRipples) {
      r.position.y = 0.4 + Math.sin(elapsed * 3) * 0.01;
    }
    this.giftSparkle.rotation.y += dt * 1.8;
    this.giftSparkle.position.y = 0.78 + Math.sin(elapsed * 2.6) * 0.07;

    for (let i = 0; i < this.danceOrbs.length; i++) {
      const baseY = (this.danceOrbs[i].userData.baseY as number) ?? 3.05;
      this.danceOrbs[i].position.y = baseY + Math.sin(elapsed * 1.8 + i * 1.4) * 0.06;
    }
  }
}
