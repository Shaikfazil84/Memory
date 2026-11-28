import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import gsap from 'gsap';
import {
  createLimestoneAshlarTexture,
  createOakWoodTexture,
  createRusticatedStoneBaseTexture,
  createSlateRoofTexture,
  createWroughtIronBalconyTexture,
} from '../textures';

export class LoveDoorsScene {
  public readonly group = new THREE.Group();
  private leftDoorPivot = new THREE.Group();
  private rightDoorPivot = new THREE.Group();
  private seamGlowMesh: THREE.Mesh;
  private doorLight: THREE.PointLight;
  private isOpen = false;

  constructor(maxAnisotropy: number) {
    // Positioned at the front entrance of the estate: x = 0, z = 7.8 facing +Z toward the flower garden
    this.group.position.set(0, 0, 7.8);

    const limestoneTex = createLimestoneAshlarTexture(maxAnisotropy);
    const stoneBaseTex = createRusticatedStoneBaseTexture(maxAnisotropy);
    const slateRoofTex = createSlateRoofTexture(maxAnisotropy);
    const wroughtIronTex = createWroughtIronBalconyTexture();
    const woodTex = createOakWoodTexture(maxAnisotropy, true);

    const limestoneMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: limestoneTex,
      roughness: 0.78,
      metalness: 0.03,
    });
    const trimStoneMat = new THREE.MeshStandardMaterial({
      color: 0xe6ddd1,
      roughness: 0.76,
      metalness: 0.03,
    });
    const stepRiserMat = new THREE.MeshStandardMaterial({
      color: 0xc9bfb2,
      roughness: 0.84,
      metalness: 0.02,
    });
    const stoneBaseMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: stoneBaseTex,
      roughness: 0.88,
      metalness: 0.02,
    });
    const slateMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: slateRoofTex,
      roughness: 0.68,
      metalness: 0.08,
    });
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x1d2026,
      roughness: 0.42,
      metalness: 0.7,
    });
    const ironFiligreeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: wroughtIronTex,
      transparent: true,
      alphaTest: 0.2,
      side: THREE.DoubleSide,
      roughness: 0.45,
      metalness: 0.65,
    });
    const windowFrameMat = new THREE.MeshStandardMaterial({
      color: 0x1e2024,
      roughness: 0.45,
      metalness: 0.25,
    });
    const windowGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x17191f,
      emissive: 0x1e1812,
      emissiveIntensity: 0.16,
      roughness: 0.28,
      metalness: 0.08,
      clearcoat: 0.2,
    });
    const doorWoodMat = new THREE.MeshStandardMaterial({
      color: 0x2b2420,
      map: woodTex,
      roughness: 0.42,
      metalness: 0.12,
    });
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xe4b862,
      roughness: 0.22,
      metalness: 0.9,
      clearcoat: 0.5,
    });
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0x2f5a2d,
      roughness: 0.78,
    });
    const topiaryLightMat = new THREE.MeshStandardMaterial({
      color: 0x3e7038,
      roughness: 0.74,
    });
    const roseGarlandMat = new THREE.MeshStandardMaterial({ color: 0xe25c7f, roughness: 0.55 });

    // Collect baluster & spire positions for batched InstancedMesh draw calls
    const balusterTransforms: Array<{ x: number; y: number; z: number; scale?: number }> = [];

    // 1. RUSTICATED STONE FOUNDATION PLINTH (y: 0 -> 1.05, x: -10.9..+10.9, z: -6.4..0.85)
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(21.8, 1.05, 7.2), stoneBaseMat);
    plinth.position.set(0, 0.525, -2.75);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.group.add(plinth);

    // Front terrace deck flanking the grand entrance stairs
    for (const side of [-1, 1]) {
      const sidePlinth = new THREE.Mesh(new THREE.BoxGeometry(8.1, 1.02, 1.55), stoneBaseMat);
      sidePlinth.position.set(side * 6.85, 0.51, 0.82);
      sidePlinth.receiveShadow = true;
      this.group.add(sidePlinth);

      const terraceCap = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.1, 1.65), trimStoneMat);
      terraceCap.position.set(side * 6.85, 1.06, 0.85);
      terraceCap.receiveShadow = true;
      this.group.add(terraceCap);

      // Terrace balustrade rail & corner piers
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.1, 0.2), trimStoneMat);
      railTop.position.set(side * 6.9, 1.78, 1.52);
      const railBot = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.08, 0.22), trimStoneMat);
      railBot.position.set(side * 6.9, 1.15, 1.52);
      this.group.add(railTop, railBot);

      for (let bx = 3.65; bx <= 10.1; bx += 0.38) {
        if (Math.abs(bx - 5.05) < 0.25 || Math.abs(bx - 10.55) < 0.25) continue;
        balusterTransforms.push({ x: side * bx, y: 1.19, z: 1.52 });
      }

      // Terrace balustrade square piers + classical topiary urns
      for (const px of [3.2, 5.05, 10.55]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.82, 0.46), trimStoneMat);
        pier.position.set(side * px, 1.46, 1.52);
        this.group.add(pier);

        if (px !== 3.2) {
          this.addTopiaryUrn(side * px, 1.87, 1.52, 0.26, trimStoneMat, foliageMat, topiaryLightMat);
        }
      }
    }

    // 2. GRAND SWEEPING CURVED ENTRANCE STAIRS (7 broad curved steps rising y = 0 -> 1.05)
    const stairLanding = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.06, 1.65), trimStoneMat);
    stairLanding.position.set(0, 0.53, 0.82);
    stairLanding.receiveShadow = true;
    this.group.add(stairLanding);

    const stepCount = 7;
    for (let s = 0; s < stepCount; s++) {
      const frac = s / stepCount;
      const stepY = (stepCount - s) * (1.05 / stepCount) - 0.075;
      const stepRadius = 2.65 + s * 0.22;
      const tread = new THREE.Mesh(
        new THREE.CylinderGeometry(stepRadius, stepRadius + 0.03, 0.14, 28, 1, false, -Math.PI * 0.44, Math.PI * 0.88),
        trimStoneMat,
      );
      tread.scale.set(1.22, 1, 0.68);
      tread.position.set(0, stepY, 1.55 + frac * 0.06);
      tread.receiveShadow = true;
      tread.castShadow = true;

      const riserLip = new THREE.Mesh(
        new THREE.CylinderGeometry(stepRadius + 0.025, stepRadius + 0.025, 0.045, 28, 1, false, -Math.PI * 0.44, Math.PI * 0.88),
        stepRiserMat,
      );
      riserLip.scale.set(1.22, 1, 0.68);
      riserLip.position.set(0, stepY - 0.065, 1.55 + frac * 0.06);
      this.group.add(tread, riserLip);
    }

    // Curved stair cheek-walls & two grand floral urns flanking bottom of the steps
    for (const side of [-1, 1]) {
      const cheekBase = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.92, 1.65), stoneBaseMat);
      cheekBase.position.set(side * 3.15, 0.46, 2.35);
      cheekBase.rotation.y = side * -0.18;
      cheekBase.castShadow = true;
      this.group.add(cheekBase);

      const cheekCap = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.12, 1.72), trimStoneMat);
      cheekCap.position.set(side * 3.15, 0.95, 2.35);
      cheekCap.rotation.y = side * -0.18;
      this.group.add(cheekCap);

      // Grand entrance urn + lush leafy shrub
      this.addGrandEntranceUrn(side * 3.18, 1.01, 2.72, trimStoneMat, foliageMat, topiaryLightMat);
    }

    // 3. TWO-STORY WARM CREAM LIMESTONE FACADE (Main Wings + Projecting Center Pavilion)
    // Wing body (x: -10.6..+10.6, y: 1.05..8.4, z: -6.2..0.0)
    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(21.2, 7.35, 6.2), limestoneMat);
    mainBody.position.set(0, 4.725, -3.1);
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    this.group.add(mainBody);

    // Projecting Center Portico Pavilion (x: -4.15..+4.15, y: 1.05..8.4, z: -0.1..0.55)
    const centerPavilion = new THREE.Mesh(new THREE.BoxGeometry(8.3, 7.35, 0.72), limestoneMat);
    centerPavilion.position.set(0, 4.725, 0.22);
    centerPavilion.castShadow = true;
    centerPavilion.receiveShadow = true;
    this.group.add(centerPavilion);

    // Subtle intermediate wing projections (x = ±7.45)
    for (const side of [-1, 1]) {
      const wingBay = new THREE.Mesh(new THREE.BoxGeometry(3.3, 7.35, 0.26), limestoneMat);
      wingBay.position.set(side * 7.45, 4.725, 0.08);
      wingBay.receiveShadow = true;
      this.group.add(wingBay);
    }

    // Dividing Stringcourse Molding between Ground Floor & Second Floor (y = 4.68)
    const midBeltMain = new THREE.Mesh(new THREE.BoxGeometry(21.7, 0.26, 0.45), trimStoneMat);
    midBeltMain.position.set(0, 4.7, 0.14);
    const midBeltCenter = new THREE.Mesh(new THREE.BoxGeometry(8.65, 0.3, 0.85), trimStoneMat);
    midBeltCenter.position.set(0, 4.7, 0.34);
    this.group.add(midBeltMain, midBeltCenter);

    // Grand Projecting Classical Entablature & Cornice at top of 2nd floor (y = 8.42)
    const frieze = new THREE.Mesh(new THREE.BoxGeometry(21.7, 0.36, 0.55), trimStoneMat);
    frieze.position.set(0, 8.32, 0.22);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.22, 0.85), trimStoneMat);
    cornice.position.set(0, 8.56, 0.32);
    const centerCornice = new THREE.Mesh(new THREE.BoxGeometry(8.95, 0.26, 1.05), trimStoneMat);
    centerCornice.position.set(0, 8.58, 0.5);
    this.group.add(frieze, cornice, centerCornice);

    // Arched Sculpted Pediment Tympanum above the center 3 bays (y = 8.7..9.8)
    this.buildCentralPediment(trimStoneMat, limestoneMat);

    // 4. CLASSICAL FLUTED COLUMNS & PILASTERS (Ground & 2nd Floor)
    const colPositionsGround = [
      { x: -10.3, z: 0.16 },
      { x: -8.9, z: 0.26 },
      { x: -6.0, z: 0.26 },
      { x: -3.85, z: 0.68 },
      { x: -1.78, z: 0.68 },
      { x: -1.0, z: 0.72 },
      { x: 1.0, z: 0.72 },
      { x: 1.78, z: 0.68 },
      { x: 3.85, z: 0.68 },
      { x: 6.0, z: 0.26 },
      { x: 8.9, z: 0.26 },
      { x: 10.3, z: 0.16 },
    ];
    for (const cp of colPositionsGround) {
      this.addClassicalColumn(cp.x, 1.05, cp.z, 3.55, 0.18, trimStoneMat);
      this.addClassicalColumn(cp.x, 4.82, cp.z, 3.38, 0.175, trimStoneMat);
    }

    // 5. GROUND FLOOR WINDOWS, OVAL MEDALLIONS & INTERACTIVE LOVE DOORS
    // Wing rectangular windows (x = ±7.45)
    for (const side of [-1, 1]) {
      this.addRectangularFrenchWindow(side * 7.45, 2.75, 0.22, 1.65, 2.48, windowFrameMat, windowGlassMat, trimStoneMat);
      // Flanking arched French windows in center pavilion (x = ±2.72)
      this.addArchedFrenchWindow(side * 2.72, 2.65, 0.59, 1.38, 2.65, windowFrameMat, windowGlassMat, trimStoneMat);
      // Oval stone medallions between columns (x = ±1.38)
      const ovalFrame = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 10, 20), trimStoneMat);
      ovalFrame.scale.set(0.75, 1.15, 0.8);
      ovalFrame.position.set(side * 1.38, 2.95, 0.62);
      const ovalCenter = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), limestoneMat);
      ovalCenter.scale.set(0.72, 1.12, 0.25);
      ovalCenter.position.set(side * 1.38, 2.95, 0.6);
      this.group.add(ovalFrame, ovalCenter);
    }

    // Center Grand Arched Love Doors Portal (x = 0, y = 1.05..4.15, z = 0.58)
    const archHeader = new THREE.Mesh(
      new THREE.TorusGeometry(0.86, 0.12, 10, 20, Math.PI),
      trimStoneMat,
    );
    archHeader.position.set(0, 3.32, 0.6);
    this.group.add(archHeader);

    // Warm backlit foyer interior behind the Love Doors so opening them pours golden light
    const foyerBackMat = new THREE.MeshStandardMaterial({
      color: 0xffdfa8,
      emissive: 0xffae52,
      emissiveIntensity: 0.95,
      roughness: 0.4,
    });
    const foyerBack = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.2), foyerBackMat);
    foyerBack.position.set(0, 2.55, 0.18);
    this.group.add(foyerBack);

    // Subtle rose garland tucked delicately above the arched entrance
    for (let i = 0; i < 13; i++) {
      const t = i / 12;
      const ang = t * Math.PI;
      const rx = -Math.cos(ang) * 0.98;
      const ry = 3.35 + Math.sin(ang) * 0.96;
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), foliageMat);
      leaf.position.set(rx, ry, 0.68);
      this.group.add(leaf);
      if (i % 2 === 0) {
        const rose = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07, 0), roseGarlandMat);
        rose.position.set(rx, ry, 0.75);
        this.group.add(rose);
      }
    }

    // Hanging porch lantern above the central Love Doors
    const lanternChain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 6), ironMat);
    lanternChain.position.set(0, 4.18, 0.9);
    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.14, 6), ironMat);
    lanternCap.position.set(0, 3.98, 0.9);
    const lanternGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.075, 0.24, 6),
      new THREE.MeshStandardMaterial({ color: 0xffe4b5, emissive: 0xffb347, emissiveIntensity: 1.55 }),
    );
    lanternGlass.position.set(0, 3.82, 0.9);
    this.group.add(lanternChain, lanternCap, lanternGlass);

    // Left & Right Interactive Love Door Pivots (hinged at outer edges x = ±0.82 so they swing inward!)
    this.leftDoorPivot.position.set(-0.82, 1.05, 0.56);
    this.rightDoorPivot.position.set(0.82, 1.05, 0.56);
    this.group.add(this.leftDoorPivot, this.rightDoorPivot);

    const buildDoorLeaf = (pivot: THREE.Group, dir: 1 | -1) => {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.81, 2.75, 0.12), doorWoodMat);
      leaf.position.set(dir * 0.405, 1.375, 0);
      leaf.castShadow = true;
      pivot.add(leaf);

      // Glass window pane & dark muntin bars matching the French doors in reference photo
      const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 1.92), windowGlassMat);
      glassPane.position.set(dir * 0.405, 1.62, 0.066);
      pivot.add(glassPane);

      for (const gy of [1.1, 1.62, 2.14]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.03), windowFrameMat);
        bar.position.set(dir * 0.405, gy, 0.072);
        pivot.add(bar);
      }
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.94, 0.03), windowFrameMat);
      vBar.position.set(dir * 0.405, 1.62, 0.072);
      pivot.add(vBar);

      // Golden door handle
      const handlePlate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.15), goldMat);
      handlePlate.position.set(dir * 0.72, 1.08, 0.02);
      const handleKnob = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), goldMat);
      handleKnob.position.set(dir * 0.72, 1.08, 0.12);
      pivot.add(handlePlate, handleKnob);

      // Golden heart medallion on upper door panel
      const heartLeft = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), goldMat);
      heartLeft.position.set(dir * 0.405 - 0.042, 2.02, 0.085);
      const heartRight = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), goldMat);
      heartRight.position.set(dir * 0.405 + 0.042, 2.02, 0.085);
      const heartBottom = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.14, 10), goldMat);
      heartBottom.rotation.x = Math.PI;
      heartBottom.position.set(dir * 0.405, 1.93, 0.085);
      pivot.add(heartLeft, heartRight, heartBottom);
    };

    buildDoorLeaf(this.leftDoorPivot, 1);
    buildDoorLeaf(this.rightDoorPivot, -1);

    // Warm golden light streaming through the gap between the closed Love Doors
    this.seamGlowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.07, 2.74),
      new THREE.MeshBasicMaterial({
        color: 0xffd27d,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      }),
    );
    this.seamGlowMesh.position.set(0, 2.42, 0.64);
    this.group.add(this.seamGlowMesh);

    this.doorLight = new THREE.PointLight(0xffcb78, 2.3, 10);
    this.doorLight.position.set(0, 2.6, 2.2);
    this.group.add(this.doorLight);

    // 6. SECOND FLOOR WINDOWS, SHELL NICHES & BALCONIES
    // Center 3 Arched French Windows + Wrought-Iron Juliet Balcony
    for (const cx of [-2.72, 0, 2.72]) {
      this.addArchedFrenchWindow(cx, 6.28, 0.59, 1.38, 2.55, windowFrameMat, windowGlassMat, trimStoneMat);

      // Wrought-iron balcony railing panel across each center bay
      const ironPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.72), ironFiligreeMat);
      ironPanel.position.set(cx, 5.2, 0.82);
      this.group.add(ironPanel);
    }
    // Wrought-iron balcony coping bar & stone pier urns at ±3.68
    const ironTopRail = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.05, 0.06), ironMat);
    ironTopRail.position.set(0, 5.56, 0.82);
    this.group.add(ironTopRail);
    for (const side of [-1, 1]) {
      this.addTopiaryUrn(side * 3.85, 4.86, 0.78, 0.22, trimStoneMat, foliageMat, topiaryLightMat);
    }

    // Second-floor Wing Rectangular Windows + Projecting Stone Baluster Balconies + Urn Niches
    for (const side of [-1, 1]) {
      this.addRectangularFrenchWindow(side * 7.45, 6.42, 0.22, 1.5, 2.32, windowFrameMat, windowGlassMat, trimStoneMat);

      // Projecting stone balcony beneath outer wing window & intermediate bay
      for (const [bx, bw, bz] of [
        [side * 7.45, 2.55, 0.56],
        [side * 4.95, 1.8, 0.42],
      ]) {
        const balDeck = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.16, 0.65), trimStoneMat);
        balDeck.position.set(bx, 4.84, bz);
        const balRail = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.09, 0.16), trimStoneMat);
        balRail.position.set(bx, 5.46, bz + 0.22);
        this.group.add(balDeck, balRail);
        const count = Math.floor(bw / 0.34);
        for (let i = 0; i < count; i++) {
          const offset = -bw * 0.4 + (i / Math.max(1, count - 1)) * (bw * 0.8);
          balusterTransforms.push({ x: bx + offset, y: 4.92, z: bz + 0.22, scale: 0.78 });
        }
      }

      // Classical arched wall niches holding carved limestone urns (x = ±5.15, ±9.6)
      for (const nx of [5.15, 9.6]) {
        this.addWallUrnNiche(side * nx, 6.2, 0.06, trimStoneMat, limestoneMat);
      }
    }

    // 7. ROOFTOP BALUSTRADE, MANSARD SLATE ROOF, 3 OCULUS DORMERS, CRESTING & CHIMNEYS
    for (const side of [-1, 1]) {
      const roofRailTop = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.1, 0.2), trimStoneMat);
      roofRailTop.position.set(side * 7.55, 9.3, 0.26);
      const roofRailBot = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.08, 0.22), trimStoneMat);
      roofRailBot.position.set(side * 7.55, 8.72, 0.26);
      this.group.add(roofRailTop, roofRailBot);
      for (let bx = 4.75; bx <= 10.25; bx += 0.38) {
        balusterTransforms.push({ x: side * bx, y: 8.76, z: 0.26, scale: 0.8 });
      }
      // Corner rooftop pier + finial urn
      const roofCornerPier = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.76, 0.45), trimStoneMat);
      roofCornerPier.position.set(side * 10.55, 9.05, 0.26);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), trimStoneMat);
      finial.scale.set(0.85, 1.35, 0.85);
      finial.position.set(side * 10.55, 9.65, 0.26);
      this.group.add(roofCornerPier, finial);
    }

    // Symmetric Mansard Slate Roof Frustum (child rotated 45 deg inside non-shearing parent scale group)
    const mansardGroup = new THREE.Group();
    mansardGroup.position.set(0, 10.05, -2.98);
    mansardGroup.scale.set(21.4, 2.7, 6.4);
    const mansardFrustum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.83 * Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1),
      slateMat,
    );
    mansardFrustum.rotation.y = Math.PI / 4;
    mansardFrustum.castShadow = true;
    mansardGroup.add(mansardFrustum);
    this.group.add(mansardGroup);

    // 3 Oculus Dormer Windows breaking the Mansard front slope
    this.addOculusDormer(0, 10.22, 0.25, 1.18, trimStoneMat, windowGlassMat, windowFrameMat);
    for (const side of [-1, 1]) {
      this.addOculusDormer(side * 7.1, 9.72, -0.02, 0.96, trimStoneMat, windowGlassMat, windowFrameMat);
    }

    // Iron Roof Cresting Filigree Rail along top mansard front ridge + 4 Slender Iron Finials + 2 Chimneys
    const crestPanel = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 0.52), ironFiligreeMat);
    crestPanel.position.set(0, 11.65, -0.35);
    const crestCap = new THREE.Mesh(new THREE.BoxGeometry(17.7, 0.05, 0.06), ironMat);
    crestCap.position.set(0, 11.91, -0.35);
    this.group.add(crestPanel, crestCap);

    for (const fx of [-8.75, -0.92, 0.92, 8.75]) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.065, 1.18, 8), ironMat);
      spire.position.set(fx, 12.05, -0.35);
      const spireBase = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), ironMat);
      spireBase.position.set(fx, 11.46, -0.35);
      this.group.add(spire, spireBase);
    }

    for (const side of [-1, 1]) {
      const chimney = new THREE.Group();
      chimney.position.set(side * 6.45, 11.35, -1.95);
      const stack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.72), trimStoneMat);
      stack.position.y = 0.65;
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 0.82), stoneBaseMat);
      band.position.y = 1.05;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.14, 0.84), trimStoneMat);
      cap.position.y = 1.35;
      chimney.add(stack, band, cap);
      for (const px of [-0.22, 0.22]) {
        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.12, 0.34, 10),
          new THREE.MeshStandardMaterial({ color: 0x9c6b4e, roughness: 0.75 }),
        );
        pot.position.set(px, 1.56, 0);
        chimney.add(pot);
      }
      this.group.add(chimney);
    }

    // Batch all turned limestone balusters into a SINGLE InstancedMesh draw call!
    const balPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.09, 0),
      new THREE.Vector2(0.09, 0.08),
      new THREE.Vector2(0.045, 0.14),
      new THREE.Vector2(0.085, 0.3),
      new THREE.Vector2(0.04, 0.48),
      new THREE.Vector2(0.08, 0.56),
      new THREE.Vector2(0.08, 0.62),
      new THREE.Vector2(0, 0.62),
    ];
    const balGeo = new THREE.LatheGeometry(balPts, 10);
    const balMesh = new THREE.InstancedMesh(balGeo, trimStoneMat, balusterTransforms.length);
    const dummy = new THREE.Object3D();
    balusterTransforms.forEach((b, idx) => {
      dummy.position.set(b.x, b.y, b.z);
      const sc = b.scale ?? 1;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      balMesh.setMatrixAt(idx, dummy.matrix);
    });
    balMesh.computeBoundingSphere();
    this.group.add(balMesh);
  }

  private addClassicalColumn(
    x: number,
    baseY: number,
    z: number,
    height: number,
    radius: number,
    mat: THREE.Material,
  ): void {
    const col = new THREE.Group();
    col.position.set(x, baseY, z);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.8, 0.24, radius * 2.8), mat);
    plinth.position.y = 0.12;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.88, radius, height - 0.54, 14),
      mat,
    );
    shaft.position.y = 0.24 + (height - 0.54) / 2;
    shaft.castShadow = true;

    const capital = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.45, radius * 0.92, 0.3, 12),
      mat,
    );
    capital.position.y = height - 0.15;

    const abacus = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.9, 0.1, radius * 2.9), mat);
    abacus.position.y = height - 0.02;

    col.add(plinth, shaft, capital, abacus);
    this.group.add(col);
  }

  private addArchedFrenchWindow(
    x: number,
    centerY: number,
    z: number,
    w: number,
    h: number,
    frameMat: THREE.Material,
    glassMat: THREE.Material,
    stoneMat: THREE.Material,
  ): void {
    const g = new THREE.Group();
    g.position.set(x, centerY, z);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h * 0.72, 0.12), frameMat);
    frame.position.y = -h * 0.14;
    const archTop = new THREE.Mesh(
      new THREE.CylinderGeometry((w + 0.16) / 2, (w + 0.16) / 2, 0.12, 16, 1, false, 0, Math.PI),
      frameMat,
    );
    archTop.rotation.z = Math.PI / 2;
    archTop.rotation.y = Math.PI / 2;
    archTop.position.y = h * 0.22;

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.12, h * 0.68), glassMat);
    glass.position.set(0, -h * 0.14, 0.068);

    const glassArch = new THREE.Mesh(new THREE.CircleGeometry((w - 0.12) / 2, 16, 0, Math.PI), glassMat);
    glassArch.position.set(0, h * 0.2, 0.068);

    // Muntin bars
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, h * 0.88, 0.04), frameMat);
    vBar.position.set(0, -0.05, 0.075);
    g.add(frame, archTop, glass, glassArch, vBar);

    for (const ry of [-h * 0.3, -h * 0.08, h * 0.14]) {
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.035, 0.04), frameMat);
      hBar.position.set(0, ry, 0.075);
      g.add(hBar);
    }

    // Carved stone arch trim & floral keystone
    const trimArch = new THREE.Mesh(
      new THREE.TorusGeometry((w + 0.22) / 2, 0.07, 8, 18, Math.PI),
      stoneMat,
    );
    trimArch.position.set(0, h * 0.22, 0.04);
    const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.16), stoneMat);
    keystone.position.set(0, h * 0.22 + (w + 0.22) / 2 + 0.04, 0.08);
    g.add(trimArch, keystone);

    this.group.add(g);
  }

  private addRectangularFrenchWindow(
    x: number,
    centerY: number,
    z: number,
    w: number,
    h: number,
    frameMat: THREE.Material,
    glassMat: THREE.Material,
    stoneMat: THREE.Material,
  ): void {
    const g = new THREE.Group();
    g.position.set(x, centerY, z);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.12), frameMat);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.12, h - 0.12), glassMat);
    glass.position.z = 0.068;

    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, h - 0.08, 0.04), frameMat);
    vBar.position.z = 0.075;
    g.add(frame, glass, vBar);

    for (const ry of [-h * 0.24, 0, h * 0.24]) {
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.035, 0.04), frameMat);
      hBar.position.set(0, ry, 0.075);
      g.add(hBar);
    }

    // Carved limestone lintel & keystone
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.18, 0.2), stoneMat);
    lintel.position.set(0, h / 2 + 0.14, 0.04);
    const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.22), stoneMat);
    keystone.position.set(0, h / 2 + 0.18, 0.08);
    g.add(lintel, keystone);

    this.group.add(g);
  }

  private addWallUrnNiche(
    x: number,
    y: number,
    z: number,
    trimMat: THREE.Material,
    stoneMat: THREE.Material,
  ): void {
    const niche = new THREE.Group();
    niche.position.set(x, y, z);

    const recess = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 1.15, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xcbc2b6, roughness: 0.85 }),
    );
    recess.position.z = 0.04;
    const archTrim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 8, 14, Math.PI), trimMat);
    archTrim.position.set(0, 0.42, 0.1);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.1, 0.24), trimMat);
    sill.position.set(0, -0.58, 0.1);

    const urnPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.11, 0),
      new THREE.Vector2(0.06, 0.12),
      new THREE.Vector2(0.18, 0.28),
      new THREE.Vector2(0.16, 0.42),
      new THREE.Vector2(0.2, 0.48),
      new THREE.Vector2(0, 0.48),
    ];
    const urn = new THREE.Mesh(new THREE.LatheGeometry(urnPts, 12), stoneMat);
    urn.position.set(0, -0.53, 0.14);

    niche.add(recess, archTrim, sill, urn);
    this.group.add(niche);
  }

  private addTopiaryUrn(
    x: number,
    baseY: number,
    z: number,
    radius: number,
    stoneMat: THREE.Material,
    foliageMat: THREE.Material,
    highlightMat: THREE.Material,
  ): void {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);

    const urnPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.14, 0),
      new THREE.Vector2(0.08, 0.12),
      new THREE.Vector2(0.2, 0.28),
      new THREE.Vector2(0.22, 0.38),
      new THREE.Vector2(0, 0.38),
    ];
    const urn = new THREE.Mesh(new THREE.LatheGeometry(urnPts, 12), stoneMat);
    const ball = new THREE.Mesh(new THREE.DodecahedronGeometry(radius, 1), foliageMat);
    ball.position.y = 0.38 + radius * 0.78;
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.72, 1), highlightMat);
    crown.position.set(0.03, 0.44 + radius * 0.9, 0.04);

    g.add(urn, ball, crown);
    this.group.add(g);
  }

  private addGrandEntranceUrn(
    x: number,
    baseY: number,
    z: number,
    stoneMat: THREE.Material,
    foliageMat: THREE.Material,
    highlightMat: THREE.Material,
  ): void {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);

    const urnPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.24, 0),
      new THREE.Vector2(0.13, 0.18),
      new THREE.Vector2(0.32, 0.45),
      new THREE.Vector2(0.28, 0.62),
      new THREE.Vector2(0.35, 0.7),
      new THREE.Vector2(0, 0.7),
    ];
    const urn = new THREE.Mesh(new THREE.LatheGeometry(urnPts, 14), stoneMat);
    urn.castShadow = true;
    g.add(urn);

    const puffs = [
      [0, 0.94, 0, 0.42, foliageMat],
      [-0.2, 0.88, 0.14, 0.28, highlightMat],
      [0.22, 0.9, -0.1, 0.28, highlightMat],
      [0, 1.12, 0.08, 0.3, highlightMat],
    ] as const;
    for (const [px, py, pz, pr, mat] of puffs) {
      const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(pr, 1), mat);
      shrub.position.set(px, py, pz);
      shrub.castShadow = true;
      g.add(shrub);
    }

    this.group.add(g);
  }

  private buildCentralPediment(trimMat: THREE.Material, tympanumMat: THREE.Material): void {
    const shape = new THREE.Shape();
    shape.moveTo(-4.4, 0);
    shape.quadraticCurveTo(0, 1.55, 4.4, 0);
    shape.lineTo(-4.4, 0);
    const tympGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.65, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 2 });
    const tymp = new THREE.Mesh(tympGeo, tympanumMat);
    tymp.position.set(0, 8.68, 0.25);
    this.group.add(tymp);

    // Sculpted crest cartouche centered inside pediment tympanum
    const crest = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), trimMat);
    crest.scale.set(1.3, 1.0, 0.45);
    crest.position.set(0, 9.25, 0.92);
    const leftScroll = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.22), trimMat);
    leftScroll.position.set(-0.95, 9.08, 0.88);
    leftScroll.rotation.z = 0.2;
    const rightScroll = leftScroll.clone();
    rightScroll.position.x = 0.95;
    rightScroll.rotation.z = -0.2;
    this.group.add(crest, leftScroll, rightScroll);
  }

  private addOculusDormer(
    x: number,
    y: number,
    z: number,
    scale: number,
    stoneMat: THREE.Material,
    glassMat: THREE.Material,
    frameMat: THREE.Material,
  ): void {
    const parts: THREE.BufferGeometry[] = [];
    const body = new THREE.BoxGeometry(1.15 * scale, 1.25 * scale, 1.1 * scale);
    parts.push(body);
    const hood = new THREE.CylinderGeometry(0.68 * scale, 0.68 * scale, 1.16 * scale, 16, 1, false, 0, Math.PI);
    hood.rotateZ(Math.PI / 2);
    hood.rotateY(Math.PI / 2);
    hood.translate(0, 0.62 * scale, 0);
    parts.push(hood);

    const merged = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());

    const dormer = new THREE.Group();
    dormer.position.set(x, y, z);

    const shell = new THREE.Mesh(merged, stoneMat);
    shell.castShadow = true;
    dormer.add(shell);

    const oculusRim = new THREE.Mesh(new THREE.TorusGeometry(0.36 * scale, 0.075 * scale, 10, 18), frameMat);
    oculusRim.scale.set(0.88, 1.1, 1);
    oculusRim.position.set(0, 0.1 * scale, 0.58 * scale);

    const oculusGlass = new THREE.Mesh(new THREE.CircleGeometry(0.34 * scale, 18), glassMat);
    oculusGlass.scale.set(0.88, 1.1, 1);
    oculusGlass.position.set(0, 0.1 * scale, 0.59 * scale);

    dormer.add(oculusRim, oculusGlass);
    this.group.add(dormer);
  }

  public openDoors(onOpened: () => void): void {
    if (this.isOpen) {
      onOpened();
      return;
    }
    this.isOpen = true;
    gsap.to(this.leftDoorPivot.rotation, {
      y: -Math.PI * 0.58,
      duration: 1.45,
      ease: 'power2.inOut',
    });
    gsap.to(this.rightDoorPivot.rotation, {
      y: Math.PI * 0.58,
      duration: 1.45,
      ease: 'power2.inOut',
    });
    gsap.to(this.seamGlowMesh.material, {
      opacity: 0,
      duration: 0.45,
    });
    gsap.to(this.doorLight, {
      intensity: 4.8,
      duration: 0.9,
      yoyo: true,
      repeat: 1,
    });
    setTimeout(onOpened, 1150);
  }

  public setOpenImmediate(open: boolean): void {
    this.isOpen = open;
    this.leftDoorPivot.rotation.y = open ? -Math.PI * 0.58 : 0;
    this.rightDoorPivot.rotation.y = open ? Math.PI * 0.58 : 0;
    (this.seamGlowMesh.material as THREE.MeshBasicMaterial).opacity = open ? 0 : 0.88;
  }
}
