import * as THREE from 'three';
import gsap from 'gsap';
import { AtmosphereController } from './environment';
import { HumanoidAvatar } from './characters/HumanoidAvatar';
import { FlowerGardenScene, gardenPathCenterX } from './scenes/FlowerGardenScene';
import { LoveDoorsScene } from './scenes/LoveDoorsScene';
import { ForeverHomeWorld } from './scenes/ForeverHomeWorld';
import { useAppStore } from '../stores/useAppStore';
import { socketClient } from '../multiplayer/socketClient';
import { soundEngine } from '../services/audio';
import { createHeartParticleTexture } from './textures';
import {
  areBothOnBalcony,
  arePlayersInInteractionRange,
  detectRoomZone,
  distance2D,
  getDefaultPartnerSpot,
  MEMORY_FRAME_PLACEMENTS,
  resolveAvatarMovement,
  ROOM_TELEPORT_POINTS,
  SEAT_ANCHORS,
  SURPRISE_GIFT_POS,
} from '../utils/houseLogic';
import type {
  AvatarAnimationState,
  CompletedInteractionEvent,
  EnvironmentMode,
  RoomZone,
  SceneStage,
} from '../types';

export interface MobileInputState {
  joyX: number; // -1..1
  joyY: number; // -1..1 (up is -1)
}

const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveVec = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _camRayDir = new THREE.Vector3();
const _camRaycaster = new THREE.Raycaster();

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class WorldEngine {
  public readonly isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private atmosphere: AtmosphereController;
  private gardenScene: FlowerGardenScene;
  private doorsScene: LoveDoorsScene;
  private houseWorld: ForeverHomeWorld;

  private selfAvatar: HumanoidAvatar | null = null;
  private partnerAvatar: HumanoidAvatar | null = null;

  private playerPos = new THREE.Vector3(0, 0, 3.6);
  private playerRotY = Math.PI;
  private sittingSeatId: string | null = null;
  private celebrationAnimTimer = 0;
  private celebrationAnim: AvatarAnimationState | null = null;

  private partnerPos = new THREE.Vector3(1.2, 0, 0.2);
  private partnerRotY = 0;
  private partnerAnim: AvatarAnimationState = 'idle';
  private partnerCelebrationTimer = 0;

  private camYaw = Math.PI;
  private camPitch = 0.22;
  private camDistance = 3.85;

  private keys = new Set<string>();
  public mobileInput: MobileInputState = { joyX: 0, joyY: 0 };

  private raycaster = new THREE.Raycaster();
  private pointerVec = new THREE.Vector2();
  private floatingHearts: THREE.Points;
  private heartPositions: Float32Array;
  private heartLifetimes: Float32Array;

  private lastTickTime = performance.now();
  private elapsedTime = 0;
  private frameId = 0;
  private disposed = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lastStage: SceneStage = 'garden';
  private isTransitioningToDoors = false;
  private lastProximityCheck = 0;
  private lastSyncedUserSignature = '';
  private lastSyncedPartnerSignature = '';
  private lastSyncedEnv: EnvironmentMode | null = null;
  private lastCompletedId = '';

  constructor(private readonly container: HTMLElement) {
    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      55,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      140,
    );

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.atmosphere = new AtmosphereController(this.scene, this.renderer, this.isSoftwareGl);

    this.gardenScene = new FlowerGardenScene(maxAniso);
    this.doorsScene = new LoveDoorsScene(maxAniso);
    this.houseWorld = new ForeverHomeWorld(this.atmosphere, maxAniso);

    this.scene.add(this.gardenScene.group, this.doorsScene.group, this.houseWorld.group);

    // Floating hearts pool for romantic interactions & door opening
    const hCount = 40;
    this.heartPositions = new Float32Array(hCount * 3);
    this.heartLifetimes = new Float32Array(hCount);
    for (let i = 0; i < hCount; i++) {
      this.heartPositions[i * 3 + 1] = -30;
    }
    const hGeo = new THREE.BufferGeometry();
    hGeo.setAttribute('position', new THREE.BufferAttribute(this.heartPositions, 3));
    this.floatingHearts = new THREE.Points(
      hGeo,
      new THREE.PointsMaterial({
        color: 0xffffff,
        map: createHeartParticleTexture(),
        size: 0.48,
        transparent: true,
        alphaTest: 0.1,
        opacity: 0.95,
        depthWrite: false,
      }),
    );
    this.floatingHearts.frustumCulled = false;
    this.scene.add(this.floatingHearts);

    // Pre-warm shaders on hardware GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.applyStageImmediate(useAppStore.getState().sceneStage);
    this.bindEvents();
    this.tick();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('click', this.onCanvasClick);
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.render(this.scene, this.camera);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    this.keys.add(e.code);
    if (e.code === 'KeyE') {
      this.triggerContextualInteract();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (useAppStore.getState().sceneStage !== 'house') return;
    this.isDraggingLook = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    const stage = useAppStore.getState().sceneStage;
    if (stage === 'garden' && !this.isTransitioningToDoors) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerVec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerVec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerVec, this.camera);
      const hits = this.raycaster.intersectObject(this.gardenScene.heroFlowerHitbox, false);
      const hovered = hits.length > 0;
      this.gardenScene.setHeroHovered(hovered);
      this.renderer.domElement.style.cursor = hovered ? 'pointer' : 'default';
      return;
    }

    if (!this.isDraggingLook) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.camYaw -= dx * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, 0.06, 0.54);
  };

  private onPointerUp = (): void => {
    this.isDraggingLook = false;
  };

  private onWheel = (e: WheelEvent): void => {
    if (useAppStore.getState().sceneStage !== 'house') return;
    this.camDistance = THREE.MathUtils.clamp(this.camDistance + e.deltaY * 0.003, 2.5, 6.8);
  };

  public adjustCameraLook(dx: number, dy: number): void {
    this.camYaw -= dx * 0.007;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.005, 0.06, 0.54);
  }

  public teleportToRoom(zone: RoomZone): void {
    const pt = ROOM_TELEPORT_POINTS[zone];
    if (!pt) return;
    this.sittingSeatId = null;
    this.playerPos.set(pt.x, 0, pt.z);
    if (zone === 'Bedroom' || zone === 'Dance Corner') {
      this.playerRotY = Math.PI / 2;
      this.camYaw = -Math.PI / 2;
    } else if (zone === 'Memory Gallery') {
      this.playerPos.set(1.2, 0, -9.55);
      this.playerRotY = Math.PI;
      this.camYaw = 0;
    } else if (zone === 'Romantic Garden') {
      this.playerRotY = -Math.PI / 2;
      this.camYaw = Math.PI / 2;
    } else if (zone === 'Balcony') {
      this.playerRotY = -Math.PI * 0.78;
      this.camYaw = 0.65;
    } else {
      this.playerRotY = pt.rotY;
      this.camYaw = pt.rotY + Math.PI;
    }

    const horizDist = Math.cos(this.camPitch) * this.camDistance;
    const vertDist = Math.sin(this.camPitch) * this.camDistance;
    let camY = this.playerPos.y + 1.4 + vertDist;
    if (zone !== 'Balcony' && zone !== 'Romantic Garden') {
      camY = Math.min(camY, 3.38);
    }
    this.camera.position.set(
      this.playerPos.x + Math.sin(this.camYaw) * horizDist,
      camY,
      this.playerPos.z + Math.cos(this.camYaw) * horizDist,
    );
    this.camera.lookAt(this.playerPos.x, 1.38, this.playerPos.z);

    useAppStore.getState().setCurrentRoomZone(zone);
    useAppStore.getState().setProximityState({ isSitting: false });
  }

  public triggerBloomGardenFlower(): void {
    if (this.isTransitioningToDoors || useAppStore.getState().sceneStage !== 'garden') return;
    this.isTransitioningToDoors = true;
    this.gardenScene.setHeroHovered(false);
    this.renderer.domElement.style.cursor = 'default';
    soundEngine.playChime();
    this.gardenScene.triggerBloom(() => {
      this.transitionToStage('doors');
    });
  }

  public triggerOpenLoveDoors(): void {
    soundEngine.playDoorOpen();
    soundEngine.startMusic();
    this.spawnHeartBurst(new THREE.Vector3(0, 2.5, 8.6));
    gsap.killTweensOf(this.camera.position);
    gsap.to(this.camera.position, {
      x: 0,
      y: 2.35,
      z: 10.2,
      duration: 1.15,
      ease: 'power2.in',
      onUpdate: () => this.camera.lookAt(0, 2.4, 7.8),
    });
    this.doorsScene.openDoors(() => {
      this.transitionToStage('house');
    });
  }

  public triggerContextualInteract(): void {
    const state = useAppStore.getState();
    if (state.sceneStage === 'garden') {
      this.triggerBloomGardenFlower();
      return;
    }
    if (state.sceneStage === 'doors') {
      this.triggerOpenLoveDoors();
      return;
    }

    if (state.isSitting) {
      this.sittingSeatId = null;
      state.setProximityState({ isSitting: false });
      return;
    }

    if (state.nearbyMemorySlot !== null) {
      const mem = state.memories.find((m) => m.slotIndex === state.nearbyMemorySlot);
      if (mem) {
        state.openMemoryPopup(mem.id);
        return;
      }
    }

    if (state.nearbyGift) {
      this.openSurpriseGift();
      return;
    }

    if (state.nearbySeat) {
      this.sittingSeatId = state.nearbySeat.id;
      this.playerPos.set(state.nearbySeat.x, state.nearbySeat.y, state.nearbySeat.z);
      this.playerRotY = state.nearbySeat.rotY;
      state.setProximityState({ isSitting: true });
    }
  }

  private openSurpriseGift(): void {
    const state = useAppStore.getState();
    soundEngine.playRomanceSparkle();
    this.spawnHeartBurst(new THREE.Vector3(SURPRISE_GIFT_POS.x, 0.8, SURPRISE_GIFT_POS.z));
    state.setActiveModal('gift');
  }

  private onCanvasClick = (e: MouseEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerVec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerVec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerVec, this.camera);

    const stage = useAppStore.getState().sceneStage;
    if (stage === 'garden') {
      const hits = this.raycaster.intersectObject(this.gardenScene.heroFlowerHitbox, false);
      if (hits.length > 0) {
        this.triggerBloomGardenFlower();
      }
      return;
    }

    if (stage === 'house') {
      const hits = this.raycaster.intersectObjects(this.houseWorld.interactables, false);
      if (hits.length > 0) {
        const target = hits[0].object;
        if (typeof target.userData.memorySlot === 'number') {
          const mem = useAppStore
            .getState()
            .memories.find((m) => m.slotIndex === target.userData.memorySlot);
          if (mem) {
            useAppStore.getState().openMemoryPopup(mem.id);
          }
          return;
        }
        if (target.userData.action === 'open_gift') {
          this.openSurpriseGift();
          return;
        }
        if (typeof target.userData.seatId === 'string') {
          const seat = SEAT_ANCHORS.find((s) => s.id === target.userData.seatId);
          if (seat) {
            this.sittingSeatId = seat.id;
            this.playerPos.set(seat.x, seat.y, seat.z);
            this.playerRotY = seat.rotY;
            useAppStore.getState().setProximityState({ isSitting: true });
          }
        }
      }
    }
  };

  public applyStageImmediate(stage: SceneStage): void {
    this.lastStage = stage;
    this.gardenScene.group.visible = stage !== 'house';
    this.doorsScene.group.visible = stage !== 'house';
    this.houseWorld.group.visible = stage === 'house';
    if (stage === 'garden') {
      this.isTransitioningToDoors = false;
      this.doorsScene.setOpenImmediate(false);
      this.camera.position.set(0, 2.75, 37.2);
      this.camera.lookAt(0, 1.75, 29.0);
    } else if (stage === 'doors') {
      this.isTransitioningToDoors = false;
      this.doorsScene.setOpenImmediate(false);
      this.camera.position.set(0, 3.6, 25.4);
      this.camera.lookAt(0, 5.2, 7.8);
    } else {
      this.doorsScene.setOpenImmediate(true);
      const role = useAppStore.getState().user?.role ?? 'boyfriend';
      this.playerPos.set(role === 'boyfriend' ? -1.1 : 1.1, 0, 3.6);
      this.playerRotY = Math.PI;
      this.camYaw = 0;
      const horizDist = Math.cos(this.camPitch) * this.camDistance;
      const vertDist = Math.sin(this.camPitch) * this.camDistance;
      this.camera.position.set(
        this.playerPos.x + Math.sin(this.camYaw) * horizDist,
        this.playerPos.y + 1.4 + vertDist,
        Math.min(7.4, this.playerPos.z + Math.cos(this.camYaw) * horizDist),
      );
      this.camera.lookAt(this.playerPos.x, 1.38, this.playerPos.z);
    }
  }

  public transitionToStage(stage: SceneStage): void {
    useAppStore.getState().setSceneStage(stage);
    this.lastStage = stage;
    this.gardenScene.group.visible = stage !== 'house';
    this.doorsScene.group.visible = stage !== 'house';
    this.houseWorld.group.visible = stage === 'house';
    this.renderer.domElement.style.cursor = 'default';

    if (stage === 'doors') {
      gsap.killTweensOf(this.camera.position);
      const pathCurve = new THREE.CatmullRomCurve3([
        this.camera.position.clone(),
        new THREE.Vector3(0.45, 2.75, 30.2),
        new THREE.Vector3(gardenPathCenterX(27) * 0.4, 3.25, 27.0),
        new THREE.Vector3(0, 3.6, 25.4),
      ]);
      const lookCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.75, 29.0),
        new THREE.Vector3(gardenPathCenterX(20) * 0.25, 3.4, 18.0),
        new THREE.Vector3(0, 5.2, 7.8),
      ]);
      const progress = { t: 0 };
      gsap.to(progress, {
        t: 1,
        duration: 1.85,
        ease: 'power2.inOut',
        onUpdate: () => {
          pathCurve.getPoint(progress.t, this.camera.position);
          lookCurve.getPoint(progress.t, _lookTarget);
          this.camera.lookAt(_lookTarget);
        },
        onComplete: () => {
          this.isTransitioningToDoors = false;
          this.camera.position.set(0, 3.6, 25.4);
          this.camera.lookAt(0, 5.2, 7.8);
        },
      });
    } else if (stage === 'house') {
      const role = useAppStore.getState().user?.role ?? 'boyfriend';
      this.playerPos.set(role === 'boyfriend' ? -1.1 : 1.1, 0, 3.6);
      this.playerRotY = Math.PI;
      this.camYaw = 0;
      this.camera.position.set(this.playerPos.x, 2.55, 7.6);
      gsap.to(this.camera.position, {
        x: this.playerPos.x,
        y: 2.5,
        z: 7.3,
        duration: 0.9,
        ease: 'power2.out',
      });
    }
  }

  private spawnHeartBurst(origin: THREE.Vector3): void {
    for (let i = 0; i < this.heartLifetimes.length; i++) {
      this.heartPositions[i * 3] = origin.x + (Math.random() - 0.5) * 1.1;
      this.heartPositions[i * 3 + 1] = origin.y + Math.random() * 0.6;
      this.heartPositions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 1.1;
      this.heartLifetimes[i] = 1.6 + Math.random() * 1.2;
    }
    const attr = this.floatingHearts.geometry.getAttribute('position') as THREE.BufferAttribute;
    attr.needsUpdate = true;
  }

  private syncStoreEntities(): void {
    const state = useAppStore.getState();

    // Sync scene stage if changed externally (e.g. ?autostart=1)
    if (state.sceneStage !== this.lastStage) {
      this.applyStageImmediate(state.sceneStage);
    }

    // Sync weather & low graphics mode
    const env = state.settings?.environmentMode ?? 'sunset';
    if (env !== this.lastSyncedEnv) {
      this.lastSyncedEnv = env;
      this.atmosphere.setMode(env);
    }
    const targetDpr = state.lowGraphicsMode || this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    if (this.renderer.getPixelRatio() !== targetDpr) {
      this.renderer.setPixelRatio(targetDpr);
    }

    // Sync self avatar
    if (state.user) {
      const sig = `${state.user.id}:${state.user.displayName}:${JSON.stringify(state.user.avatarConfig)}`;
      if (!this.selfAvatar) {
        this.selfAvatar = new HumanoidAvatar(
          state.user.role,
          state.user.displayName,
          state.user.avatarConfig,
        );
        this.scene.add(this.selfAvatar.group);
        this.lastSyncedUserSignature = sig;
      } else if (sig !== this.lastSyncedUserSignature) {
        this.selfAvatar.applyConfig(state.user.displayName, state.user.avatarConfig);
        this.lastSyncedUserSignature = sig;
      }
      this.selfAvatar.group.visible = state.sceneStage === 'house';
    }

    // Sync partner avatar
    if (state.partner) {
      const sig = `${state.partner.id}:${state.partner.displayName}:${JSON.stringify(state.partner.avatarConfig)}`;
      if (!this.partnerAvatar) {
        this.partnerAvatar = new HumanoidAvatar(
          state.partner.role,
          state.partner.displayName,
          state.partner.avatarConfig,
        );
        const spot = state.partnerTransform ?? getDefaultPartnerSpot(state.partner.role);
        this.partnerPos.set(spot.x, spot.y ?? 0, spot.z);
        this.partnerRotY = spot.rotY ?? 0;
        this.partnerAvatar.group.position.copy(this.partnerPos);
        this.partnerAvatar.group.rotation.y = this.partnerRotY;
        this.scene.add(this.partnerAvatar.group);
        this.lastSyncedPartnerSignature = sig;
      } else if (sig !== this.lastSyncedPartnerSignature) {
        this.partnerAvatar.applyConfig(state.partner.displayName, state.partner.avatarConfig);
        this.lastSyncedPartnerSignature = sig;
      }
      this.partnerAvatar.group.visible = state.sceneStage === 'house';
    }

    // Sync 20 memories onto wall frames
    if (state.memories.length > 0) {
      this.houseWorld.syncMemories(state.memories, state.authToken);
    }

    // Play celebration animation & hearts when a couple interaction completes
    const evt: CompletedInteractionEvent | null = state.lastCompletedInteraction;
    if (evt && evt.eventId !== this.lastCompletedId) {
      this.lastCompletedId = evt.eventId;
      this.celebrationAnim = evt.interactionType;
      const dur = evt.interactionType === 'dance' ? 4.5 : 2.8;
      this.celebrationAnimTimer = dur;
      this.partnerCelebrationTimer = dur;

      // Face each other warmly for kiss / hug / dance
      if (this.partnerAvatar) {
        const dx = this.partnerPos.x - this.playerPos.x;
        const dz = this.partnerPos.z - this.playerPos.z;
        if (Math.hypot(dx, dz) > 0.05) {
          this.playerRotY = Math.atan2(dx, dz);
          this.partnerRotY = Math.atan2(-dx, -dz);
        }
      }

      this.spawnHeartBurst(
        new THREE.Vector3(
          (this.playerPos.x + this.partnerPos.x) * 0.5,
          1.55,
          (this.playerPos.z + this.partnerPos.z) * 0.5,
        ),
      );
    }
  }

  private updatePlayerMovement(dt: number): void {
    const state = useAppStore.getState();
    if (state.sceneStage !== 'house' || !this.selfAvatar) return;

    // Pause movement while exploring a memory photo modal
    const modalPaused = Boolean(state.selectedMemoryId || state.activeModal);

    let inputX = 0;
    let inputZ = 0;
    if (!modalPaused) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputZ -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputZ += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;

      if (Math.abs(this.mobileInput.joyX) > 0.08 || Math.abs(this.mobileInput.joyY) > 0.08) {
        inputX += this.mobileInput.joyX;
        inputZ += this.mobileInput.joyY;
      }
    }

    const inputLen = Math.hypot(inputX, inputZ);
    const isMoving = inputLen > 0.08;
    const speed = 3.2;

    if (isMoving) {
      this.sittingSeatId = null;
      this.celebrationAnimTimer = 0;
      const nx = inputX / Math.max(1, inputLen);
      const nz = inputZ / Math.max(1, inputLen);

      // Camera-relative movement direction
      _camForward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw)).normalize();
      _camRight.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw)).normalize();
      _moveVec.set(0, 0, 0).addScaledVector(_camForward, -nz).addScaledVector(_camRight, nx);
      _moveVec.normalize();

      const nextX = this.playerPos.x + _moveVec.x * speed * dt;
      const nextZ = this.playerPos.z + _moveVec.z * speed * dt;
      const resolved = resolveAvatarMovement(this.playerPos.x, this.playerPos.z, nextX, nextZ);
      this.playerPos.x = resolved.x;
      this.playerPos.z = resolved.z;

      const targetYaw = Math.atan2(_moveVec.x, _moveVec.z);
      const diff = Math.atan2(Math.sin(targetYaw - this.playerRotY), Math.cos(targetYaw - this.playerRotY));
      this.playerRotY += diff * Math.min(1, dt * 12);
    }

    // Determine active animation state
    let anim: AvatarAnimationState = 'idle';
    if (this.sittingSeatId) {
      anim = 'sit';
    } else if (this.celebrationAnimTimer > 0 && this.celebrationAnim) {
      this.celebrationAnimTimer -= dt;
      anim = this.celebrationAnim;
    } else if (isMoving) {
      anim = 'walk';
    }

    this.selfAvatar.group.position.copy(this.playerPos);
    this.selfAvatar.group.rotation.y = this.playerRotY;
    this.selfAvatar.setAnimation(anim);
    this.selfAvatar.update(dt);

    // Send throttled multiplayer update
    socketClient.sendMove({
      x: Number(this.playerPos.x.toFixed(3)),
      y: Number(this.playerPos.y.toFixed(3)),
      z: Number(this.playerPos.z.toFixed(3)),
      rotY: Number(this.playerRotY.toFixed(3)),
      anim,
      sittingTarget: this.sittingSeatId,
    });

    // Smoothly interpolate & animate partner avatar
    if (this.partnerAvatar && state.partner) {
      if (state.partnerTransform) {
        const pt = state.partnerTransform;
        const k = 1 - Math.exp(-dt * 10);
        this.partnerPos.x = THREE.MathUtils.lerp(this.partnerPos.x, pt.x, k);
        this.partnerPos.y = THREE.MathUtils.lerp(this.partnerPos.y, pt.y, k);
        this.partnerPos.z = THREE.MathUtils.lerp(this.partnerPos.z, pt.z, k);
        if (this.partnerCelebrationTimer <= 0) {
          const rotDiff = Math.atan2(Math.sin(pt.rotY - this.partnerRotY), Math.cos(pt.rotY - this.partnerRotY));
          this.partnerRotY += rotDiff * k;
        }
        this.partnerAnim = state.partner.online ? pt.anim : 'idle';
      } else {
        const defaultSpot = getDefaultPartnerSpot(state.partner.role);
        this.partnerPos.set(defaultSpot.x, defaultSpot.y, defaultSpot.z);
        if (this.partnerCelebrationTimer <= 0) {
          // Subtly turn toward player when standing close
          const dx = this.playerPos.x - this.partnerPos.x;
          const dz = this.playerPos.z - this.partnerPos.z;
          const lookYaw = Math.hypot(dx, dz) < 3.6 ? Math.atan2(dx, dz) : defaultSpot.rotY;
          const rotDiff = Math.atan2(Math.sin(lookYaw - this.partnerRotY), Math.cos(lookYaw - this.partnerRotY));
          this.partnerRotY += rotDiff * Math.min(1, dt * 6);
        }
        this.partnerAnim = 'idle';
      }

      if (this.partnerCelebrationTimer > 0 && this.celebrationAnim) {
        this.partnerCelebrationTimer -= dt;
        this.partnerAnim = this.celebrationAnim;
      }

      this.partnerAvatar.group.position.copy(this.partnerPos);
      this.partnerAvatar.group.rotation.y = this.partnerRotY;
      this.partnerAvatar.setAnimation(this.partnerAnim);
      this.partnerAvatar.update(dt);
    }

    // Smooth third-person camera follow with ceiling clamp & wall pull-in
    _lookTarget.set(this.playerPos.x, this.playerPos.y + 1.38, this.playerPos.z);
    const horizDist = Math.cos(this.camPitch) * this.camDistance;
    const vertDist = Math.sin(this.camPitch) * this.camDistance;
    _desiredCamPos.set(
      this.playerPos.x + Math.sin(this.camYaw) * horizDist,
      this.playerPos.y + 1.4 + vertDist,
      this.playerPos.z + Math.cos(this.camYaw) * horizDist,
    );

    const activeZone = detectRoomZone(this.playerPos.x, this.playerPos.z);
    if (activeZone !== 'Balcony' && activeZone !== 'Romantic Garden') {
      _desiredCamPos.y = Math.min(_desiredCamPos.y, 3.38);
    }

    _camRayDir.subVectors(_desiredCamPos, _lookTarget);
    const desiredDist = _camRayDir.length();
    if (desiredDist > 0.2) {
      _camRayDir.divideScalar(desiredDist);
      _camRaycaster.set(_lookTarget, _camRayDir);
      _camRaycaster.far = desiredDist;
      const wallHits = _camRaycaster.intersectObjects(this.houseWorld.cameraColliders, false);
      if (wallHits.length > 0 && wallHits[0].distance < desiredDist) {
        const clampedDist = Math.max(0.85, wallHits[0].distance - 0.35);
        _desiredCamPos.copy(_lookTarget).addScaledVector(_camRayDir, clampedDist);
      }
    }

    const camK = 1 - Math.exp(-dt * 9);
    this.camera.position.lerp(_desiredCamPos, camK);
    this.camera.lookAt(_lookTarget);

    // Throttled proximity & room zone checks (10Hz)
    const now = performance.now();
    if (now - this.lastProximityCheck > 100) {
      this.lastProximityCheck = now;
      const zone = detectRoomZone(this.playerPos.x, this.playerPos.z);
      if (zone !== state.currentRoomZone) {
        state.setCurrentRoomZone(zone);
      }

      const partnerPresent = Boolean(state.partner && this.partnerAvatar);
      const partnerNearby =
        partnerPresent && arePlayersInInteractionRange(this.playerPos, this.partnerPos);
      const onBalconyTogether =
        Boolean(state.partner?.online && state.partnerTransform) &&
        areBothOnBalcony(this.playerPos, this.partnerPos);

      let nearestMem: number | null = null;
      let minMemDist = 3.15;
      for (const m of MEMORY_FRAME_PLACEMENTS) {
        const d = distance2D(this.playerPos.x, this.playerPos.z, m.x, m.z);
        if (d < minMemDist) {
          minMemDist = d;
          nearestMem = m.slotIndex;
        }
      }
      this.houseWorld.setHighlightedMemorySlot(nearestMem);

      let nearestSeat = null;
      let minSeatDist = 1.9;
      for (const s of SEAT_ANCHORS) {
        const d = distance2D(this.playerPos.x, this.playerPos.z, s.x, s.z);
        if (d < minSeatDist) {
          minSeatDist = d;
          nearestSeat = s;
        }
      }

      const nearGift =
        distance2D(this.playerPos.x, this.playerPos.z, SURPRISE_GIFT_POS.x, SURPRISE_GIFT_POS.z) < 2.3;

      state.setProximityState({
        isPartnerNearby: partnerNearby,
        bothOnBalcony: onBalconyTogether,
        nearbyMemorySlot: nearestMem,
        nearbySeat: nearestSeat,
        nearbyGift: nearGift,
        isSitting: Boolean(this.sittingSeatId),
      });
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    if (document.hidden) {
      this.frameId = window.setTimeout(this.tick, 250);
      return;
    }

    const nowMs = performance.now();
    const dt = Math.min((nowMs - this.lastTickTime) / 1000, 0.14);
    this.lastTickTime = nowMs;
    this.elapsedTime += dt;
    const elapsed = this.elapsedTime;

    this.syncStoreEntities();
    this.atmosphere.update(dt, elapsed);
    this.gardenScene.update(dt, elapsed);
    this.houseWorld.update(dt, elapsed);
    this.updatePlayerMovement(dt);

    // Floating interaction hearts
    let heartDirty = false;
    for (let i = 0; i < this.heartLifetimes.length; i++) {
      if (this.heartLifetimes[i] > 0) {
        this.heartLifetimes[i] -= dt;
        this.heartPositions[i * 3 + 1] += dt * 1.1;
        this.heartPositions[i * 3] += Math.sin(elapsed * 3 + i) * dt * 0.25;
        if (this.heartLifetimes[i] <= 0) {
          this.heartPositions[i * 3 + 1] = -30;
        }
        heartDirty = true;
      }
    }
    if (heartDirty) {
      (this.floatingHearts.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('click', this.onCanvasClick);

    this.selfAvatar?.dispose();
    this.partnerAvatar?.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
