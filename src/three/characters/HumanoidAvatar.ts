import * as THREE from 'three';
import type { AvatarAnimationState, AvatarConfig, CoupleRole } from '../../types';
import {
  createCottonJerseyPBR,
  createDenimJeansPBR,
  createHairStrandPBR,
  createNubuckBootPBR,
  createSkinMicroPBR,
  createSoftShadowDiscTexture,
} from '../textures';

const _qIdle = new THREE.Quaternion();
const _qEuler = new THREE.Euler();

function quatArrayFromEuler(rx: number, ry = 0, rz = 0): number[] {
  _qEuler.set(rx, ry, rz, 'XYZ');
  _qIdle.setFromEuler(_qEuler);
  return [_qIdle.x, _qIdle.y, _qIdle.z, _qIdle.w];
}

function buildHumanHeadGeometry(isFemale: boolean): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.106, 24, 20);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);

    let x = v.x * (isFemale ? 0.84 : 0.89);
    const y = v.y * 1.15;
    let z = v.z * 0.96;

    // Taper lower jawline & project chin forward subtly
    if (y < -0.008) {
      const jawT = THREE.MathUtils.clamp((-0.008 - y) / 0.114, 0, 1);
      const jawNarrow = isFemale ? 0.44 : 0.38;
      x *= 1 - jawT * jawNarrow;
      if (z > 0) {
        z += jawT * 0.011 * (1 - jawT * 0.35);
      } else {
        // Taper rear occiput smoothly into the neck
        z *= 1 - jawT * 0.4;
      }
    }

    // Subtle temple narrowing above cheekbones
    if (y > 0.015 && y < 0.075 && Math.abs(x) > 0.055) {
      x *= 0.95;
    }

    // Anatomical brow ridge
    if (z > 0.03 && y > 0.028 && y < 0.062 && Math.abs(x) < 0.064) {
      const browDist = Math.abs(y - 0.044) / 0.018;
      const w = Math.max(0, 1 - browDist);
      z += (isFemale ? 0.003 : 0.0065) * w * (1 - Math.abs(x) / 0.08);
    }

    // Recessed eye sockets so realistic eyeballs nest naturally inside the face
    if (z > 0.035 && y > -0.002 && y < 0.036) {
      const dx = Math.abs(x) - 0.033;
      const dy = y - 0.016;
      const r2 = (dx * dx) / 0.00048 + (dy * dy) / 0.00032;
      if (r2 < 1.5) {
        z -= 0.009 * Math.exp(-r2 * 1.5);
      }
    }

    // Subtle cheekbone fullness
    if (z > 0.02 && y > -0.028 && y < 0.012 && Math.abs(x) > 0.032 && Math.abs(x) < 0.078) {
      const malar = Math.exp(-Math.pow((Math.abs(x) - 0.052) / 0.022, 2));
      z += 0.006 * malar;
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function buildDrapedTorsoGeometry(
  isFemale: boolean,
  shoulderW: number,
  waistW: number,
): THREE.BufferGeometry {
  const rings = 14;
  const segs = 28;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rings; r++) {
    const t = r / rings; // 0 = hem (-0.082), 1 = neck collar (+0.415)
    const y = THREE.MathUtils.lerp(-0.082, 0.415, t);

    let rx: number;
    let rz: number;
    let zShift = 0;

    if (t < 0.16) {
      // Relaxed draped cotton hem overlapping jeans waistband cleanly
      const ht = t / 0.16;
      rx = THREE.MathUtils.lerp(waistW * 1.18, waistW * 1.11, ht);
      rz = THREE.MathUtils.lerp(0.124, 0.112, ht);
    } else if (t < 0.36) {
      // Lower torso subtle waist taper
      const wt = (t - 0.16) / 0.2;
      rx = THREE.MathUtils.lerp(waistW * 1.11, waistW * 1.05, wt);
      rz = THREE.MathUtils.lerp(0.112, 0.106, wt);
      zShift = 0.004 * Math.sin(wt * Math.PI);
    } else if (t < 0.72) {
      // Ribcage to upper chest & natural relaxed shoulder breadth
      const ct = (t - 0.36) / 0.36;
      const smooth = ct * ct * (3 - 2 * ct);
      rx = THREE.MathUtils.lerp(waistW * 1.03, shoulderW * 0.92, smooth);
      rz = THREE.MathUtils.lerp(0.104, isFemale ? 0.114 : 0.116, smooth);
      zShift = 0.006 * Math.sin(ct * Math.PI);
    } else {
      // Natural diagonal trapezius slope into crewneck collar
      const nt = (t - 0.72) / 0.28;
      const smooth = Math.pow(nt, 1.35);
      rx = THREE.MathUtils.lerp(shoulderW * 0.92, 0.068, smooth);
      rz = THREE.MathUtils.lerp(isFemale ? 0.114 : 0.116, 0.066, smooth);
      zShift = THREE.MathUtils.lerp(0.004, 0.011, nt);
    }

    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const theta = u * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      // Subtle natural cotton fold ripples & anatomical chest/back contour
      const drapeAmp = (1 - t * 0.68) * 0.0044;
      const foldWave =
        Math.sin(theta * 6 + t * 3.2) * drapeAmp +
        Math.cos(theta * 8 - t * 2.2) * drapeAmp * 0.5;

      // Subtle pectoral & shoulder-blade shaping
      const chestContour =
        sin > 0.2 && t > 0.44 && t < 0.76
          ? (isFemale ? 0.013 : 0.0075) *
            Math.sin(((t - 0.44) / 0.32) * Math.PI) *
            (0.65 + 0.35 * Math.cos(cos * 3))
          : 0;
      const spineHollow =
        sin < -0.5 && t > 0.12 && t < 0.65
          ? -0.0065 * Math.exp(-Math.pow(cos * 3.2, 2))
          : 0;

      const x = cos * (rx + foldWave * 0.6);
      const z = sin * (rz + foldWave + chestContour) + zShift + spineHollow;
      positions.push(x, y, z);
      uvs.push(u, t);
    }
  }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * (segs + 1) + s;
      const b = a + segs + 1;
      indices.push(a, b, a + 1);
      indices.push(a + 1, b, b + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildContouredSkullHairCap(isFemale: boolean): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.114, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.76);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Keep outer shell comfortably proud of head surface (0.089*0.106, 1.15*0.106, 0.96*0.106)
    let x = v.x * (isFemale ? 0.92 : 0.94);
    let y = v.y * 1.15 + 0.011;
    let z = v.z * 0.99 - 0.009;

    if (!isFemale) {
      // High, soft asymmetric hairline so forehead stays open (no straight bowl-cut bang)
      if (z > 0.006) {
        const frontT = THREE.MathUtils.clamp((z - 0.006) / 0.098, 0, 1);
        const absX = Math.abs(x);
        const sidePartDip = Math.exp(-Math.pow((x + 0.026) / 0.024, 2)) * 0.011;
        const templeSweep = THREE.MathUtils.clamp((absX - 0.056) / 0.036, 0, 1);
        // High across brow/forehead (0.078..0.090), tapering softly down into sideburns in front of ears
        const frontRimY =
          0.076 + frontT * 0.013 + sidePartDip - templeSweep * (0.024 + 0.048 * (1 - frontT));
        if (y < frontRimY) {
          y = frontRimY;
        }
      } else if (z < -0.022) {
        // Taper back cleanly above collar with V-shaped nape neckline
        const backT = THREE.MathUtils.clamp((-0.022 - z) / 0.09, 0, 1);
        const centerTaper = 1 - THREE.MathUtils.clamp(Math.abs(x) / 0.08, 0, 1);
        if (y < -0.025) {
          x *= 1 - backT * 0.14;
          z += 0.007 * centerTaper * THREE.MathUtils.clamp((-0.025 - y) / 0.06, 0, 1);
        }
        y = Math.max(y, -0.072 + centerTaper * 0.01);
      }

      // Tousled swept crown thickness & organic texture (after rim trim so top stays full)
      if (y > 0.058) {
        const crownT = THREE.MathUtils.clamp((y - 0.058) / 0.075, 0, 1);
        const waveA = Math.sin(x * 74 + z * 38) * 0.0048;
        const waveB = Math.cos(x * 50 - z * 62) * 0.0034;
        const frontLiftBias = THREE.MathUtils.clamp((z + 0.03) / 0.12, 0, 1);
        const quiffSweep =
          (0.013 + 0.01 * frontLiftBias + 0.005 * Math.sin(x * 18 + 0.65)) * crownT;
        y += quiffSweep + (waveA + waveB) * crownT;
        z += 0.0045 * frontLiftBias * crownT + waveB * 0.35 * crownT;
      }

      // Guarantee zero forehead skin clipping by expanding slightly outside skull surface
      const sx = x / 0.097;
      const sy = y / 0.125;
      const sz = z / 0.104;
      const rNorm = Math.hypot(sx, sy, sz);
      if (rNorm > 0.001 && rNorm < 1.035 && z > -0.02) {
        const push = 1.035 / rNorm;
        x *= push;
        z *= push;
      }
    } else {
      // Clean feminine forehead frame & nape line
      if (z > 0.018) {
        const frontT = THREE.MathUtils.clamp((z - 0.018) / 0.09, 0, 1);
        y = Math.max(y, 0.062 + frontT * 0.016);
      } else if (z < -0.025) {
        y = Math.max(y, -0.072);
      }
    }

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function buildWorkBootFootGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Top-down rounded work boot footprint centered near ankle
  shape.moveTo(-0.044, -0.055);
  shape.quadraticCurveTo(0, -0.068, 0.044, -0.055);
  shape.lineTo(0.05, 0.055);
  shape.bezierCurveTo(0.054, 0.112, 0.034, 0.145, 0, 0.148);
  shape.bezierCurveTo(-0.034, 0.145, -0.054, 0.112, -0.05, 0.055);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 10,
  });
  // Rotate so X-Z is ground footprint and Y is sole thickness
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export class HumanoidAvatar {
  public readonly group = new THREE.Group();
  private mixer: THREE.AnimationMixer;
  private actions: Record<AvatarAnimationState, THREE.AnimationAction>;
  private currentAnim: AvatarAnimationState = 'idle';

  private skinMat: THREE.MeshStandardMaterial;
  private lipMat: THREE.MeshStandardMaterial;
  private hairMat: THREE.MeshStandardMaterial;
  private primaryMat: THREE.MeshStandardMaterial;
  private secondaryMat: THREE.MeshStandardMaterial;
  private bootMat: THREE.MeshStandardMaterial;
  private shoeDarkMat: THREE.MeshStandardMaterial;
  private brassMat: THREE.MeshStandardMaterial;
  private detailMats: THREE.Material[] = [];

  private skirtMesh: THREE.Mesh;
  private hairTopGroup = new THREE.Group();
  private hairBackMesh: THREE.Mesh;
  private hairBunMesh: THREE.Mesh;
  private nameSprite: THREE.Sprite;
  private shadowDisc: THREE.Mesh;

  // Named joints for AnimationMixer tracks (exact names preserved)
  private bodyPivot = new THREE.Group();
  private chestPivot = new THREE.Group();
  private headPivot = new THREE.Group();
  private leftArmPivot = new THREE.Group();
  private rightArmPivot = new THREE.Group();
  private leftForearmPivot = new THREE.Group();
  private rightForearmPivot = new THREE.Group();
  private leftLegPivot = new THREE.Group();
  private rightLegPivot = new THREE.Group();
  private leftShinPivot = new THREE.Group();
  private rightShinPivot = new THREE.Group();

  constructor(
    public readonly role: CoupleRole,
    displayName: string,
    config: AvatarConfig,
  ) {
    this.bodyPivot.name = 'BodyPivot';
    this.chestPivot.name = 'ChestPivot';
    this.headPivot.name = 'HeadPivot';
    this.leftArmPivot.name = 'LeftArm';
    this.rightArmPivot.name = 'RightArm';
    this.leftForearmPivot.name = 'LeftForearm';
    this.rightForearmPivot.name = 'RightForearm';
    this.leftLegPivot.name = 'LeftLeg';
    this.rightLegPivot.name = 'RightLeg';
    this.leftShinPivot.name = 'LeftShin';
    this.rightShinPivot.name = 'RightShin';

    const skinMicro = createSkinMicroPBR();
    const cottonPBR = createCottonJerseyPBR();
    const denimPBR = createDenimJeansPBR();
    const nubuckPBR = createNubuckBootPBR();
    const hairPBR = createHairStrandPBR();

    this.skinMat = new THREE.MeshStandardMaterial({
      color: config.skinTone,
      bumpMap: skinMicro.bumpMap,
      bumpScale: 0.0018,
      roughnessMap: skinMicro.roughnessMap,
      roughness: 0.58,
      metalness: 0.01,
    });
    this.lipMat = new THREE.MeshStandardMaterial({
      color: 0xb07564,
      roughness: 0.68,
      metalness: 0.01,
    });
    this.hairMat = new THREE.MeshStandardMaterial({
      color: config.hairColor,
      map: hairPBR.map,
      bumpMap: hairPBR.bumpMap,
      bumpScale: 0.006,
      roughnessMap: hairPBR.roughnessMap,
      roughness: 0.86,
      metalness: 0.0,
    });
    this.primaryMat = new THREE.MeshStandardMaterial({
      color: config.outfitPrimary,
      map: cottonPBR.map,
      bumpMap: cottonPBR.bumpMap,
      bumpScale: 0.0038,
      roughnessMap: cottonPBR.roughnessMap,
      roughness: 0.86,
      metalness: 0.02,
    });
    this.secondaryMat = new THREE.MeshStandardMaterial({
      color: config.outfitSecondary,
      map: denimPBR.map,
      bumpMap: denimPBR.bumpMap,
      bumpScale: 0.0042,
      roughnessMap: denimPBR.roughnessMap,
      roughness: 0.82,
      metalness: 0.03,
    });
    this.bootMat = new THREE.MeshStandardMaterial({
      color: role === 'boyfriend' ? 0xb87132 : 0x2b1d20,
      map: nubuckPBR.map,
      bumpMap: nubuckPBR.bumpMap,
      bumpScale: 0.0045,
      roughnessMap: nubuckPBR.roughnessMap,
      roughness: 0.78,
      metalness: 0.04,
    });
    this.shoeDarkMat = new THREE.MeshStandardMaterial({
      color: 0x241914,
      roughness: 0.74,
      metalness: 0.08,
    });
    this.brassMat = new THREE.MeshStandardMaterial({
      color: 0xd0a24c,
      roughness: 0.3,
      metalness: 0.78,
    });

    const scleraMat = new THREE.MeshStandardMaterial({
      color: 0xf4efea,
      roughness: 0.22,
      metalness: 0.02,
    });
    const irisMat = new THREE.MeshStandardMaterial({
      color: 0x3b2316,
      roughness: 0.16,
      metalness: 0.05,
    });
    const pupilMat = new THREE.MeshStandardMaterial({
      color: 0x100c0b,
      roughness: 0.08,
      metalness: 0.05,
    });
    const sleeveInnerMat = new THREE.MeshStandardMaterial({
      color: 0x5c5852,
      roughness: 0.92,
      side: THREE.DoubleSide,
    });
    this.detailMats.push(scleraMat, irisMat, pupilMat, sleeveInnerMat);

    // Soft feathered radial contact shadow beneath boots/feet
    const shadowMat = new THREE.MeshBasicMaterial({
      map: createSoftShadowDiscTexture(),
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), shadowMat);
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.y = 0.016;
    this.group.add(this.shadowDisc);

    // Hierarchy root at hip height (y = 0.92)
    this.bodyPivot.position.y = 0.92;
    this.group.add(this.bodyPivot);

    const isFemale = role === 'girlfriend';
    const hipW = isFemale ? 0.156 : 0.154;
    const shoulderW = isFemale ? 0.178 : 0.194;
    const waistW = isFemale ? 0.12 : 0.144;

    // 1. Sculpted Denim Pelvis tucked cleanly underneath T-shirt hem
    const pelvisPoints = [
      new THREE.Vector2(0.01, -0.095),
      new THREE.Vector2(hipW * 0.91, -0.072),
      new THREE.Vector2(hipW * 0.93, -0.015),
      new THREE.Vector2(waistW * 0.91, 0.06),
      new THREE.Vector2(waistW * 0.89, 0.11),
      new THREE.Vector2(0.01, 0.112),
    ];
    const pelvisGeo = new THREE.LatheGeometry(pelvisPoints, 24);
    pelvisGeo.scale(1, 1, 0.64);
    const pelvis = new THREE.Mesh(pelvisGeo, this.secondaryMat);
    pelvis.castShadow = true;
    this.bodyPivot.add(pelvis);

    const fly = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.082, 0.01), this.secondaryMat);
    fly.position.set(0, 0.025, waistW * 0.62);
    this.bodyPivot.add(fly);

    // Subtle flush back denim pockets below T-shirt hem line
    for (const side of [-1, 1]) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.08, 0.008), this.secondaryMat);
      pocket.position.set(side * 0.066, -0.01, -hipW * 0.595);
      pocket.rotation.y = side * -0.2;
      pocket.rotation.z = side * -0.04;
      this.bodyPivot.add(pocket);
    }

    // Optional flowing skirt for girlfriend evening/cozy styles
    this.skirtMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(waistW * 1.02, hipW * 1.65, 0.44, 24),
      this.primaryMat,
    );
    this.skirtMesh.position.y = -0.18;
    this.skirtMesh.castShadow = true;
    this.bodyPivot.add(this.skirtMesh);

    // 2. Sculpted Draped Cotton Crewneck T-Shirt Torso + Neck
    this.chestPivot.position.y = 0.1;
    this.bodyPivot.add(this.chestPivot);

    const torsoGeo = buildDrapedTorsoGeometry(isFemale, shoulderW, waistW);
    const torso = new THREE.Mesh(torsoGeo, this.primaryMat);
    torso.castShadow = true;
    torso.receiveShadow = true;
    this.chestPivot.add(torso);

    // Crewneck ribbed collar rim
    const collarGeo = new THREE.TorusGeometry(0.065, 0.0105, 10, 24);
    collarGeo.scale(1.04, 0.94, 1);
    const collar = new THREE.Mesh(collarGeo, this.primaryMat);
    collar.rotation.x = Math.PI / 2 + 0.18;
    collar.position.set(0, 0.412, 0.011);
    this.chestPivot.add(collar);

    // Anatomical Neck & Trapezius base
    const neckPoints = [
      new THREE.Vector2(0.078, 0.375),
      new THREE.Vector2(0.064, 0.41),
      new THREE.Vector2(0.051, 0.455),
      new THREE.Vector2(0.049, 0.495),
      new THREE.Vector2(0.054, 0.545),
    ];
    const neckGeo = new THREE.LatheGeometry(neckPoints, 18);
    neckGeo.scale(0.95, 1, 1.04);
    const neck = new THREE.Mesh(neckGeo, this.skinMat);
    neck.castShadow = true;
    this.chestPivot.add(neck);

    // 3. Sculpted Craniofacial Head + Realistic Face + Espresso Hair
    this.headPivot.position.y = 0.545;
    this.chestPivot.add(this.headPivot);

    const headMesh = new THREE.Mesh(buildHumanHeadGeometry(isFemale), this.skinMat);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    this.headPivot.add(headMesh);

    // Detailed Multi-Part Eyes & Brows
    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.034, 0.015, 0.084);
      eyeGroup.rotation.y = side * 0.14;

      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 12, 10), scleraMat);
      sclera.scale.set(1.05, 0.76, 0.85);
      eyeGroup.add(sclera);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0074, 10, 8), irisMat);
      iris.position.z = 0.0078;
      iris.scale.set(1, 1, 0.65);
      eyeGroup.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 8, 8), pupilMat);
      pupil.position.z = 0.0108;
      pupil.scale.set(1, 1, 0.5);
      eyeGroup.add(pupil);

      const upperLid = new THREE.Mesh(
        new THREE.TorusGeometry(0.0138, 0.0032, 8, 12, Math.PI * 0.9),
        this.skinMat,
      );
      upperLid.position.set(0, 0.002, 0.003);
      upperLid.rotation.z = 0.14;
      upperLid.rotation.x = 0.35;
      eyeGroup.add(upperLid);

      this.headPivot.add(eyeGroup);

      // Natural sculpted eyebrow framing the eye closely
      const browCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.015, 0.036, 0.095),
        new THREE.Vector3(side * 0.035, 0.04, 0.095),
        new THREE.Vector3(side * 0.054, 0.034, 0.086),
      ]);
      const brow = new THREE.Mesh(
        new THREE.TubeGeometry(browCurve, 8, isFemale ? 0.0028 : 0.004, 6, false),
        this.hairMat,
      );
      this.headPivot.add(brow);

      // Sculpted outer ear
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 10), this.skinMat);
      ear.scale.set(0.32, 1.08, 0.68);
      ear.position.set(side * (isFemale ? 0.088 : 0.093), 0.004, -0.008);
      ear.rotation.y = side * 0.25;
      ear.rotation.z = side * -0.06;
      this.headPivot.add(ear);
    }

    // Sculpted Nose (bridge + rounded tip + subtle nostril wings)
    const noseBridge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0105, 0.038, 8),
      this.skinMat,
    );
    noseBridge.position.set(0, 0.005, 0.096);
    noseBridge.rotation.x = -0.34;
    noseBridge.scale.set(0.85, 1, 1.15);
    this.headPivot.add(noseBridge);

    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 10, 8), this.skinMat);
    noseTip.position.set(0, -0.012, 0.105);
    noseTip.scale.set(1.05, 0.85, 1.0);
    this.headPivot.add(noseTip);

    for (const side of [-1, 1]) {
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.0058, 8, 6), this.skinMat);
      nostril.position.set(side * 0.0075, -0.0155, 0.099);
      this.headPivot.add(nostril);
    }

    // Natural closed lips
    const upperLip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0042, 0.0042, 0.032, 8),
      this.lipMat,
    );
    upperLip.rotation.z = Math.PI / 2;
    upperLip.position.set(0, -0.044, 0.094);
    upperLip.scale.set(0.85, 1, 0.9);
    this.headPivot.add(upperLip);

    const lowerLip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0046, 0.0046, 0.026, 8),
      this.lipMat,
    );
    lowerLip.rotation.z = Math.PI / 2;
    lowerLip.position.set(0, -0.05, 0.092);
    lowerLip.scale.set(0.9, 1, 0.9);
    this.headPivot.add(lowerLip);

    // Sculpted Textured Hair Volume (continuous swept crown + tapered sides/nape)
    this.headPivot.add(this.hairTopGroup);
    const hairCap = new THREE.Mesh(buildContouredSkullHairCap(isFemale), this.hairMat);
    hairCap.castShadow = true;
    this.hairTopGroup.add(hairCap);

    // Long flowing back hair (for 'long' hairstyle) & styled bun (for 'bun')
    this.hairBackMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.106, 0.124, 0.3, 16),
      this.hairMat,
    );
    this.hairBackMesh.position.set(0, -0.11, -0.048);
    this.hairBackMesh.scale.set(0.95, 1, 0.72);
    this.hairBackMesh.castShadow = true;
    this.headPivot.add(this.hairBackMesh);

    this.hairBunMesh = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12), this.hairMat);
    this.hairBunMesh.position.set(0, 0.072, -0.118);
    this.hairBunMesh.castShadow = true;
    this.headPivot.add(this.hairBunMesh);

    // 4. Short-Sleeve Cotton Arms + Bare Forearms + Sculpted Hands with Curled Fingers & Thumb
    const forearmLathePts = [
      new THREE.Vector2(0.0235, -0.228),
      new THREE.Vector2(0.0265, -0.19),
      new THREE.Vector2(0.034, -0.11),
      new THREE.Vector2(0.039, -0.045),
      new THREE.Vector2(0.036, 0.005),
      new THREE.Vector2(0.02, 0.018),
    ];
    const forearmGeo = new THREE.LatheGeometry(forearmLathePts, 14);

    const sleevePoints = [
      new THREE.Vector2(0.049, -0.135),
      new THREE.Vector2(0.05, -0.122),
      new THREE.Vector2(0.046, -0.055),
      new THREE.Vector2(0.041, 0.0),
      new THREE.Vector2(0.024, 0.02),
    ];
    const sleeveGeo = new THREE.LatheGeometry(sleevePoints, 16);

    const buildArm = (
      side: -1 | 1,
      shoulderPivot: THREE.Group,
      forearmPivot: THREE.Group,
    ) => {
      shoulderPivot.position.set(side * (shoulderW - 0.022), 0.33, 0);
      this.chestPivot.add(shoulderPivot);

      // Sloped deltoid shoulder cap blending cleanly into T-shirt seam without bulging
      const shoulderCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.038, 14, 12),
        this.primaryMat,
      );
      shoulderCap.scale.set(0.84, 0.88, 0.86);
      shoulderCap.castShadow = true;
      shoulderPivot.add(shoulderCap);

      const shortSleeve = new THREE.Mesh(sleeveGeo, this.primaryMat);
      shortSleeve.rotation.z = side * 0.055;
      shortSleeve.castShadow = true;
      shoulderPivot.add(shortSleeve);

      // Subtle inner cuff depth ring
      const sleeveCuffInner = new THREE.Mesh(
        new THREE.RingGeometry(0.034, 0.048, 14),
        sleeveInnerMat,
      );
      sleeveCuffInner.rotation.x = Math.PI / 2;
      sleeveCuffInner.rotation.y = side * -0.055;
      sleeveCuffInner.position.set(side * 0.007, -0.134, 0);
      shoulderPivot.add(sleeveCuffInner);

      // Bare tanned lower half of upper arm emerging naturally from short sleeve
      const upperArmSkin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.036, 0.19, 14),
        this.skinMat,
      );
      upperArmSkin.position.y = -0.168;
      upperArmSkin.castShadow = true;
      shoulderPivot.add(upperArmSkin);

      forearmPivot.position.y = -0.262;
      shoulderPivot.add(forearmPivot);

      const forearmMesh = new THREE.Mesh(forearmGeo, this.skinMat);
      forearmMesh.castShadow = true;
      forearmPivot.add(forearmMesh);

      // Sculpted Hand (rounded palm + gently curled fingers + thumb)
      const handGroup = new THREE.Group();
      handGroup.position.y = -0.226;
      forearmPivot.add(handGroup);

      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.031, 12, 10), this.skinMat);
      palm.scale.set(0.42, 1.06, 0.74);
      palm.position.y = -0.028;
      palm.castShadow = true;
      handGroup.add(palm);

      const fingerGeo = new THREE.CylinderGeometry(0.0058, 0.0044, 0.045, 7);
      for (let f = 0; f < 4; f++) {
        const finger = new THREE.Mesh(fingerGeo, this.skinMat);
        const zOff = -0.0145 + f * 0.0095;
        const lenScale = f === 1 || f === 2 ? 1.04 : f === 0 ? 0.94 : 0.82;
        finger.scale.set(1, lenScale, 1);
        finger.position.set(side * -0.004, -0.072, zOff);
        finger.rotation.z = side * -0.26;
        handGroup.add(finger);
      }

      const thumb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0058, 0.0045, 0.035, 7),
        this.skinMat,
      );
      thumb.position.set(side * -0.004, -0.032, 0.026);
      thumb.rotation.x = 0.48;
      thumb.rotation.z = side * -0.22;
      handGroup.add(thumb);
    };

    buildArm(-1, this.leftArmPivot, this.leftForearmPivot);
    buildArm(1, this.rightArmPivot, this.rightForearmPivot);

    // 5. Anatomical Denim Legs + Caramel-Tan Timberland Work Boots
    const thighPoints = [
      new THREE.Vector2(0.054, -0.435),
      new THREE.Vector2(0.058, -0.34),
      new THREE.Vector2(0.065, -0.2),
      new THREE.Vector2(0.071, -0.06),
      new THREE.Vector2(0.069, 0.015),
      new THREE.Vector2(0.02, 0.058),
    ];
    const thighGeo = new THREE.LatheGeometry(thighPoints, 16);
    thighGeo.scale(1, 1, 1.06);

    const calfDenimPoints = [
      new THREE.Vector2(0.048, -0.305),
      new THREE.Vector2(0.054, -0.285),
      new THREE.Vector2(0.047, -0.25),
      new THREE.Vector2(0.053, -0.16),
      new THREE.Vector2(0.057, -0.06),
      new THREE.Vector2(0.056, 0.015),
    ];
    const calfDenimGeo = new THREE.LatheGeometry(calfDenimPoints, 16);
    calfDenimGeo.scale(1, 1, 1.04);

    const bootSoleGeo = buildWorkBootFootGeometry();

    const buildLeg = (side: -1 | 1, hipPivot: THREE.Group, shinPivot: THREE.Group) => {
      hipPivot.position.set(side * 0.084, -0.06, 0);
      this.bodyPivot.add(hipPivot);

      const thighMat = isFemale ? this.skinMat : this.secondaryMat;
      const thigh = new THREE.Mesh(thighGeo, thighMat);
      thigh.castShadow = true;
      thigh.receiveShadow = true;
      hipPivot.add(thigh);

      shinPivot.position.y = -0.42;
      hipPivot.add(shinPivot);

      // Smooth rounded knee cap so walking & bending keep seamless pants line
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), thighMat);
      knee.scale.set(0.98, 1.0, 1.05);
      shinPivot.add(knee);

      if (isFemale) {
        // Tailored calf skin + ankle shoe/boot for girlfriend
        const gfCalf = new THREE.Mesh(
          new THREE.CylinderGeometry(0.048, 0.034, 0.36, 14),
          this.skinMat,
        );
        gfCalf.position.y = -0.18;
        gfCalf.castShadow = true;
        shinPivot.add(gfCalf);

        const gfBoot = new THREE.Mesh(bootSoleGeo, this.bootMat);
        gfBoot.position.set(0, -0.415, 0.015);
        gfBoot.scale.set(0.86, 1.2, 0.9);
        gfBoot.castShadow = true;
        shinPivot.add(gfBoot);
      } else {
        // Slim-straight washed denim lower leg with subtle cuff fold at boot collar
        const calf = new THREE.Mesh(calfDenimGeo, this.secondaryMat);
        calf.castShadow = true;
        calf.receiveShadow = true;
        shinPivot.add(calf);

        // Detailed Caramel-Tan Work Boot anchored so sole bottom sits cleanly at shinPivot y = -0.44 (world y = 0.00)
        const bootGroup = new THREE.Group();
        shinPivot.add(bootGroup);

        // Thick dark lugged rubber sole
        const sole = new THREE.Mesh(bootSoleGeo, this.shoeDarkMat);
        sole.position.set(0, -0.412, 0.008);
        sole.castShadow = true;
        bootGroup.add(sole);

        // Rounded caramel nubuck boot vamp & moc-toe box
        const vampMain = new THREE.Mesh(
          new THREE.CylinderGeometry(0.046, 0.048, 0.135, 14),
          this.bootMat,
        );
        vampMain.position.set(0, -0.345, -0.002);
        vampMain.castShadow = true;
        bootGroup.add(vampMain);

        const toeBox = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), this.bootMat);
        toeBox.scale.set(1.04, 0.75, 1.56);
        toeBox.position.set(0, -0.38, 0.072);
        toeBox.castShadow = true;
        bootGroup.add(toeBox);

        // Gusseted front tongue & padded dark brown ankle collar
        const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.1, 0.016), this.bootMat);
        tongue.position.set(0, -0.322, 0.044);
        tongue.rotation.x = -0.2;
        bootGroup.add(tongue);

        const paddedCollar = new THREE.Mesh(
          new THREE.TorusGeometry(0.045, 0.014, 10, 18),
          this.shoeDarkMat,
        );
        paddedCollar.rotation.x = Math.PI / 2;
        paddedCollar.position.set(0, -0.285, -0.002);
        bootGroup.add(paddedCollar);

        // Brass lace eyelets & crisscrossed work-boot laces
        for (let row = 0; row < 4; row++) {
          const ly = -0.356 + row * 0.019;
          const lz = 0.056 - row * 0.004;
          for (const es of [-1, 1]) {
            const eyelet = new THREE.Mesh(
              new THREE.CylinderGeometry(0.0032, 0.0032, 0.004, 6),
              this.brassMat,
            );
            eyelet.rotation.x = Math.PI / 2;
            eyelet.position.set(es * 0.02, ly, lz);
            bootGroup.add(eyelet);
          }
          const lace = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0024, 0.0024, 0.042, 6),
            this.brassMat,
          );
          lace.rotation.z = Math.PI / 2;
          lace.position.set(0, ly, lz + 0.002);
          bootGroup.add(lace);
        }
      }
    };

    buildLeg(-1, this.leftLegPivot, this.leftShinPivot);
    buildLeg(1, this.rightLegPivot, this.rightShinPivot);

    // 6. Floating name badge
    this.nameSprite = this.createNameSprite(displayName);
    this.nameSprite.position.set(0, 1.98, 0);
    this.group.add(this.nameSprite);

    this.applyConfig(displayName, config);

    // 7. Setup AnimationMixer & blended clips
    this.mixer = new THREE.AnimationMixer(this.group);
    this.actions = this.buildAnimationActions();
    this.actions.idle.play();
  }

  private createNameSprite(name: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 64);

    ctx.fillStyle = 'rgba(20, 12, 18, 0.72)';
    ctx.beginPath();
    ctx.roundRect(18, 12, 220, 40, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 180, 196, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fff5f7';
    ctx.font = '600 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name.slice(0, 16), 128, 33);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.1, 0.28, 1);
    return sprite;
  }

  public applyConfig(displayName: string, config: AvatarConfig): void {
    this.skinMat.color.set(config.skinTone);
    this.hairMat.color.set(config.hairColor);
    this.primaryMat.color.set(config.outfitPrimary);
    this.secondaryMat.color.set(config.outfitSecondary);

    const showSkirt = this.role === 'girlfriend' && config.outfitStyle !== 'casual';
    this.skirtMesh.visible = showSkirt;
    this.hairBackMesh.visible = config.hairStyle === 'long';
    this.hairBunMesh.visible = config.hairStyle === 'bun';

    const oldMat = this.nameSprite.material as THREE.SpriteMaterial;
    oldMat.map?.dispose();
    oldMat.dispose();
    const nextSprite = this.createNameSprite(displayName);
    nextSprite.position.copy(this.nameSprite.position);
    this.group.remove(this.nameSprite);
    this.nameSprite = nextSprite;
    this.group.add(this.nameSprite);
  }

  private buildAnimationActions(): Record<AvatarAnimationState, THREE.AnimationAction> {
    const makeClip = (name: string, duration: number, tracks: THREE.KeyframeTrack[]) =>
      new THREE.AnimationClip(name, duration, tracks);

    const idleClip = makeClip('idle', 2.4, [
      new THREE.VectorKeyframeTrack('BodyPivot.position', [0, 1.2, 2.4], [0, 0.92, 0, 0, 0.935, 0, 0, 0.92, 0]),
      new THREE.QuaternionKeyframeTrack('LeftArm.quaternion', [0, 1.2, 2.4], [...quatArrayFromEuler(0.04, 0, -0.09), ...quatArrayFromEuler(-0.02, 0, -0.1), ...quatArrayFromEuler(0.04, 0, -0.09)]),
      new THREE.QuaternionKeyframeTrack('RightArm.quaternion', [0, 1.2, 2.4], [...quatArrayFromEuler(-0.02, 0, 0.09), ...quatArrayFromEuler(0.04, 0, 0.1), ...quatArrayFromEuler(-0.02, 0, 0.09)]),
      new THREE.QuaternionKeyframeTrack('LeftForearm.quaternion', [0, 2.4], [...quatArrayFromEuler(-0.22, 0, 0.06), ...quatArrayFromEuler(-0.22, 0, 0.06)]),
      new THREE.QuaternionKeyframeTrack('RightForearm.quaternion', [0, 2.4], [...quatArrayFromEuler(-0.22, 0, -0.06), ...quatArrayFromEuler(-0.22, 0, -0.06)]),
      new THREE.QuaternionKeyframeTrack('LeftLeg.quaternion', [0, 2.4], [...quatArrayFromEuler(0), ...quatArrayFromEuler(0)]),
      new THREE.QuaternionKeyframeTrack('RightLeg.quaternion', [0, 2.4], [...quatArrayFromEuler(0), ...quatArrayFromEuler(0)]),
      new THREE.QuaternionKeyframeTrack('LeftShin.quaternion', [0, 2.4], [...quatArrayFromEuler(0), ...quatArrayFromEuler(0)]),
      new THREE.QuaternionKeyframeTrack('RightShin.quaternion', [0, 2.4], [...quatArrayFromEuler(0), ...quatArrayFromEuler(0)]),
      new THREE.QuaternionKeyframeTrack('ChestPivot.quaternion', [0, 2.4], [...quatArrayFromEuler(0), ...quatArrayFromEuler(0)]),
    ]);

    const walkClip = makeClip('walk', 0.8, [
      new THREE.VectorKeyframeTrack('BodyPivot.position', [0, 0.2, 0.4, 0.6, 0.8], [0, 0.92, 0, 0, 0.955, 0, 0, 0.92, 0, 0, 0.955, 0, 0, 0.92, 0]),
      new THREE.QuaternionKeyframeTrack('LeftLeg.quaternion', [0, 0.2, 0.4, 0.6, 0.8], [...quatArrayFromEuler(0.5), ...quatArrayFromEuler(0), ...quatArrayFromEuler(-0.5), ...quatArrayFromEuler(0), ...quatArrayFromEuler(0.5)]),
      new THREE.QuaternionKeyframeTrack('RightLeg.quaternion', [0, 0.2, 0.4, 0.6, 0.8], [...quatArrayFromEuler(-0.5), ...quatArrayFromEuler(0), ...quatArrayFromEuler(0.5), ...quatArrayFromEuler(0), ...quatArrayFromEuler(-0.5)]),
      new THREE.QuaternionKeyframeTrack('LeftShin.quaternion', [0, 0.2, 0.4, 0.6, 0.8], [...quatArrayFromEuler(0.06), ...quatArrayFromEuler(0.28), ...quatArrayFromEuler(0.04), ...quatArrayFromEuler(0.18), ...quatArrayFromEuler(0.06)]),
      new THREE.QuaternionKeyframeTrack('RightShin.quaternion', [0, 0.2, 0.4, 0.6, 0.8], [...quatArrayFromEuler(0.04), ...quatArrayFromEuler(0.18), ...quatArrayFromEuler(0.06), ...quatArrayFromEuler(0.28), ...quatArrayFromEuler(0.04)]),
      new THREE.QuaternionKeyframeTrack('LeftArm.quaternion', [0, 0.2, 0.4, 0.6, 0.8], [...quatArrayFromEuler(-0.4, 0, -0.08), ...quatArrayFromEuler(0, 0, -0.08), ...quatArrayFromEuler(0.4, 0, -0.08), ...quatArrayFromEuler(0, 0, -0.08), ...quatArrayFromEuler(-0.4, 0, -0.08)]),
      new THREE.QuaternionKeyframeTrack('RightArm.quaternion', [0, 0.2, 0.4, 0.6, 0.8], [...quatArrayFromEuler(0.4, 0, 0.08), ...quatArrayFromEuler(0, 0, 0.08), ...quatArrayFromEuler(-0.4, 0, 0.08), ...quatArrayFromEuler(0, 0, 0.08), ...quatArrayFromEuler(0.4, 0, 0.08)]),
      new THREE.QuaternionKeyframeTrack('LeftForearm.quaternion', [0, 0.8], [...quatArrayFromEuler(-0.22, 0, 0.04), ...quatArrayFromEuler(-0.22, 0, 0.04)]),
      new THREE.QuaternionKeyframeTrack('RightForearm.quaternion', [0, 0.8], [...quatArrayFromEuler(-0.22, 0, -0.04), ...quatArrayFromEuler(-0.22, 0, -0.04)]),
    ]);

    const runClip = makeClip('run', 0.5, [
      new THREE.VectorKeyframeTrack('BodyPivot.position', [0, 0.125, 0.25, 0.375, 0.5], [0, 0.9, 0, 0, 0.98, 0, 0, 0.9, 0, 0, 0.98, 0, 0, 0.9, 0]),
      new THREE.QuaternionKeyframeTrack('ChestPivot.quaternion', [0, 0.5], [...quatArrayFromEuler(0.16), ...quatArrayFromEuler(0.16)]),
      new THREE.QuaternionKeyframeTrack('LeftLeg.quaternion', [0, 0.25, 0.5], [...quatArrayFromEuler(0.85), ...quatArrayFromEuler(-0.85), ...quatArrayFromEuler(0.85)]),
      new THREE.QuaternionKeyframeTrack('RightLeg.quaternion', [0, 0.25, 0.5], [...quatArrayFromEuler(-0.85), ...quatArrayFromEuler(0.85), ...quatArrayFromEuler(-0.85)]),
      new THREE.QuaternionKeyframeTrack('LeftArm.quaternion', [0, 0.25, 0.5], [...quatArrayFromEuler(-0.85, 0, -0.1), ...quatArrayFromEuler(0.75, 0, -0.1), ...quatArrayFromEuler(-0.85, 0, -0.1)]),
      new THREE.QuaternionKeyframeTrack('RightArm.quaternion', [0, 0.25, 0.5], [...quatArrayFromEuler(0.75, 0, 0.1), ...quatArrayFromEuler(-0.85, 0, 0.1), ...quatArrayFromEuler(0.75, 0, 0.1)]),
    ]);

    const sitClip = makeClip('sit', 2.0, [
      new THREE.VectorKeyframeTrack('BodyPivot.position', [0, 2.0], [0, 0.56, 0, 0, 0.56, 0]),
      new THREE.QuaternionKeyframeTrack('LeftLeg.quaternion', [0, 2.0], [...quatArrayFromEuler(-1.45), ...quatArrayFromEuler(-1.45)]),
      new THREE.QuaternionKeyframeTrack('RightLeg.quaternion', [0, 2.0], [...quatArrayFromEuler(-1.45), ...quatArrayFromEuler(-1.45)]),
      new THREE.QuaternionKeyframeTrack('LeftShin.quaternion', [0, 2.0], [...quatArrayFromEuler(1.4), ...quatArrayFromEuler(1.4)]),
      new THREE.QuaternionKeyframeTrack('RightShin.quaternion', [0, 2.0], [...quatArrayFromEuler(1.4), ...quatArrayFromEuler(1.4)]),
      new THREE.QuaternionKeyframeTrack('LeftArm.quaternion', [0, 2.0], [...quatArrayFromEuler(-0.35, 0, -0.12), ...quatArrayFromEuler(-0.35, 0, -0.12)]),
      new THREE.QuaternionKeyframeTrack('RightArm.quaternion', [0, 2.0], [...quatArrayFromEuler(-0.35, 0, 0.12), ...quatArrayFromEuler(-0.35, 0, 0.12)]),
    ]);

    const waveClip = makeClip('wave', 1.2, [
      new THREE.QuaternionKeyframeTrack('RightArm.quaternion', [0, 0.3, 0.6, 0.9, 1.2], [...quatArrayFromEuler(-0.3, 0, -2.2), ...quatArrayFromEuler(-0.3, 0, -2.6), ...quatArrayFromEuler(-0.3, 0, -2.0), ...quatArrayFromEuler(-0.3, 0, -2.6), ...quatArrayFromEuler(-0.3, 0, -2.2)]),
      new THREE.QuaternionKeyframeTrack('RightForearm.quaternion', [0, 0.6, 1.2], [...quatArrayFromEuler(0, 0, -0.5), ...quatArrayFromEuler(0, 0, -0.1), ...quatArrayFromEuler(0, 0, -0.5)]),
    ]);

    const holdHandsClip = makeClip('hold_hands', 1.6, [
      new THREE.QuaternionKeyframeTrack('RightArm.quaternion', [0, 0.8, 1.6], [...quatArrayFromEuler(-0.45, 0, -0.32), ...quatArrayFromEuler(-0.52, 0, -0.35), ...quatArrayFromEuler(-0.45, 0, -0.32)]),
      new THREE.QuaternionKeyframeTrack('LeftArm.quaternion', [0, 0.8, 1.6], [...quatArrayFromEuler(-0.2, 0, 0.15), ...quatArrayFromEuler(-0.25, 0, 0.15), ...quatArrayFromEuler(-0.2, 0, 0.15)]),
    ]);

    const hugClip = makeClip('hug', 1.8, [
      new THREE.QuaternionKeyframeTrack('ChestPivot.quaternion', [0, 0.9, 1.8], [...quatArrayFromEuler(0.14), ...quatArrayFromEuler(0.18), ...quatArrayFromEuler(0.14)]),
      new THREE.QuaternionKeyframeTrack('LeftArm.quaternion', [0, 0.9, 1.8], [...quatArrayFromEuler(-1.15, -0.45, 0.15), ...quatArrayFromEuler(-1.2, -0.5, 0.15), ...quatArrayFromEuler(-1.15, -0.45, 0.15)]),
      new THREE.QuaternionKeyframeTrack('RightArm.quaternion', [0, 0.9, 1.8], [...quatArrayFromEuler(-1.15, 0.45, -0.15), ...quatArrayFromEuler(-1.2, 0.5, -0.15), ...quatArrayFromEuler(-1.15, 0.45, -0.15)]),
    ]);

    const kissClip = makeClip('kiss', 1.6, [
      new THREE.QuaternionKeyframeTrack('ChestPivot.quaternion', [0, 0.8, 1.6], [...quatArrayFromEuler(0.18), ...quatArrayFromEuler(0.22), ...quatArrayFromEuler(0.18)]),
      new THREE.QuaternionKeyframeTrack('HeadPivot.quaternion', [0, 0.8, 1.6], [...quatArrayFromEuler(-0.08, 0.18, 0.08), ...quatArrayFromEuler(-0.1, 0.22, 0.1), ...quatArrayFromEuler(-0.08, 0.18, 0.08)]),
      new THREE.QuaternionKeyframeTrack('LeftArm.quaternion', [0, 1.6], [...quatArrayFromEuler(-1.0, -0.35, 0.15), ...quatArrayFromEuler(-1.0, -0.35, 0.15)]),
      new THREE.QuaternionKeyframeTrack('RightArm.quaternion', [0, 1.6], [...quatArrayFromEuler(-1.0, 0.35, -0.15), ...quatArrayFromEuler(-1.0, 0.35, -0.15)]),
    ]);

    const danceClip = makeClip('dance', 1.4, [
      new THREE.VectorKeyframeTrack('BodyPivot.position', [0, 0.35, 0.7, 1.05, 1.4], [0, 0.92, 0, 0, 0.99, 0, 0, 0.92, 0, 0, 0.99, 0, 0, 0.92, 0]),
      new THREE.QuaternionKeyframeTrack('ChestPivot.quaternion', [0, 0.7, 1.4], [...quatArrayFromEuler(0, 0.16, 0.08), ...quatArrayFromEuler(0, -0.16, -0.08), ...quatArrayFromEuler(0, 0.16, 0.08)]),
      new THREE.QuaternionKeyframeTrack('LeftArm.quaternion', [0, 0.7, 1.4], [...quatArrayFromEuler(-0.85, 0, 0.6), ...quatArrayFromEuler(-1.25, 0, 0.35), ...quatArrayFromEuler(-0.85, 0, 0.6)]),
      new THREE.QuaternionKeyframeTrack('RightArm.quaternion', [0, 0.7, 1.4], [...quatArrayFromEuler(-1.25, 0, -0.35), ...quatArrayFromEuler(-0.85, 0, -0.6), ...quatArrayFromEuler(-1.25, 0, -0.35)]),
    ]);

    return {
      idle: this.mixer.clipAction(idleClip),
      walk: this.mixer.clipAction(walkClip),
      run: this.mixer.clipAction(runClip),
      sit: this.mixer.clipAction(sitClip),
      wave: this.mixer.clipAction(waveClip),
      hold_hands: this.mixer.clipAction(holdHandsClip),
      hug: this.mixer.clipAction(hugClip),
      kiss: this.mixer.clipAction(kissClip),
      dance: this.mixer.clipAction(danceClip),
    };
  }

  public setAnimation(next: AvatarAnimationState): void {
    if (next === this.currentAnim) return;
    const prevAction = this.actions[this.currentAnim];
    const nextAction = this.actions[next];
    if (!nextAction) return;
    nextAction.reset().play();
    prevAction.crossFadeTo(nextAction, 0.22, true);
    this.currentAnim = next;
  }

  public update(dt: number): void {
    this.mixer.update(dt);
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      } else if (obj instanceof THREE.Sprite) {
        const sm = obj.material as THREE.SpriteMaterial;
        sm.map?.dispose();
        sm.dispose();
      }
    });
    this.skinMat.dispose();
    this.lipMat.dispose();
    this.hairMat.dispose();
    this.primaryMat.dispose();
    this.secondaryMat.dispose();
    this.bootMat.dispose();
    this.shoeDarkMat.dispose();
    this.brassMat.dispose();
    for (const m of this.detailMats) m.dispose();
  }
}
