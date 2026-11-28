import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import type { EnvironmentMode } from '../types';
import { createSoftDotTexture } from './textures';

interface AtmospherePreset {
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  keyColor: number;
  keyIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  interiorGlow: number;
  starsVisible: boolean;
  weatherType: 'petals' | 'rain' | 'snow' | 'fireflies';
}

const PRESETS: Record<EnvironmentMode, AtmospherePreset> = {
  sunset: {
    skyColor: 0x52293e,
    fogColor: 0x623447,
    fogDensity: 0.0085,
    keyColor: 0xffc694,
    keyIntensity: 2.15,
    hemiSky: 0xd9e4f5,
    hemiGround: 0x4b352c,
    hemiIntensity: 0.85,
    interiorGlow: 1.05,
    starsVisible: true,
    weatherType: 'petals',
  },
  morning_sunlight: {
    skyColor: 0xb9d6ea,
    fogColor: 0xcbe0ee,
    fogDensity: 0.007,
    keyColor: 0xfff2dc,
    keyIntensity: 2.45,
    hemiSky: 0xdff2ff,
    hemiGround: 0x766c62,
    hemiIntensity: 1.0,
    interiorGlow: 0.72,
    starsVisible: false,
    weatherType: 'petals',
  },
  rain: {
    skyColor: 0x1e2838,
    fogColor: 0x222d3e,
    fogDensity: 0.016,
    keyColor: 0x9ab8e0,
    keyIntensity: 1.3,
    hemiSky: 0x7289ab,
    hemiGround: 0x252d36,
    hemiIntensity: 0.72,
    interiorGlow: 1.35,
    starsVisible: false,
    weatherType: 'rain',
  },
  snowfall: {
    skyColor: 0x263248,
    fogColor: 0x2f3b52,
    fogDensity: 0.014,
    keyColor: 0xd9e8ff,
    keyIntensity: 1.5,
    hemiSky: 0xb3c8e6,
    hemiGround: 0x4a5568,
    hemiIntensity: 0.85,
    interiorGlow: 1.25,
    starsVisible: true,
    weatherType: 'snow',
  },
  starry_night: {
    skyColor: 0x0c1020,
    fogColor: 0x101528,
    fogDensity: 0.011,
    keyColor: 0x99b3ff,
    keyIntensity: 1.15,
    hemiSky: 0x4b5c8a,
    hemiGround: 0x1e1926,
    hemiIntensity: 0.65,
    interiorGlow: 1.45,
    starsVisible: true,
    weatherType: 'fireflies',
  },
};

export class AtmosphereController {
  public readonly keyLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  private interiorLights: THREE.PointLight[] = [];
  private starField: THREE.Points | null = null;
  private weatherPoints: THREE.Points;
  private weatherPositions: Float32Array;
  private weatherCount = 260;
  private activeMode: EnvironmentMode = 'sunset';
  private targetColor = new THREE.Color();
  private targetFogColor = new THREE.Color();
  private targetKeyColor = new THREE.Color();

  constructor(
    private readonly scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    public readonly isSoftwareGl: boolean,
  ) {
    // Mandatory procedural RoomEnvironment for PBR reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.68;
    pmremGenerator.dispose();

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
    }

    const initial = PRESETS.sunset;
    scene.background = new THREE.Color(initial.skyColor);
    scene.fog = new THREE.FogExp2(initial.fogColor, initial.fogDensity);

    this.hemiLight = new THREE.HemisphereLight(
      initial.hemiSky,
      initial.hemiGround,
      initial.hemiIntensity,
    );
    scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(initial.keyColor, initial.keyIntensity);
    this.keyLight.position.set(16, 22, 14);
    if (!isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(2048, 2048);
      this.keyLight.shadow.camera.near = 1;
      this.keyLight.shadow.camera.far = 65;
      const d = 24;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.radius = 3.5;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    scene.add(this.keyLight);

    // Weather / floating particle pool
    this.weatherPositions = new Float32Array(this.weatherCount * 3);
    for (let i = 0; i < this.weatherCount; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.weatherPositions[i * 3 + 1] = Math.random() * 14 + 0.5;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 38;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.weatherPositions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffcad4,
      map: createSoftDotTexture(),
      size: 0.22,
      transparent: true,
      alphaTest: 0.05,
      opacity: 0.82,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(geo, mat);
    this.weatherPoints.frustumCulled = false;
    scene.add(this.weatherPoints);
  }

  public registerInteriorLight(light: THREE.PointLight): void {
    this.interiorLights.push(light);
  }

  public registerStarField(stars: THREE.Points): void {
    this.starField = stars;
  }

  public setMode(mode: EnvironmentMode): void {
    this.activeMode = mode;
    const p = PRESETS[mode] ?? PRESETS.sunset;
    const mat = this.weatherPoints.material as THREE.PointsMaterial;
    if (p.weatherType === 'rain') {
      mat.color.setHex(0x9ec5f8);
      mat.size = 0.11;
      mat.opacity = 0.65;
    } else if (p.weatherType === 'snow') {
      mat.color.setHex(0xffffff);
      mat.size = 0.16;
      mat.opacity = 0.85;
    } else if (p.weatherType === 'fireflies') {
      mat.color.setHex(0xffdf8e);
      mat.size = 0.17;
      mat.opacity = 0.9;
    } else {
      mat.color.setHex(0xffb5c8);
      mat.size = 0.14;
      mat.opacity = 0.75;
    }
    if (this.starField) {
      this.starField.visible = p.starsVisible;
    }
  }

  public update(dt: number, elapsed: number): void {
    const p = PRESETS[this.activeMode] ?? PRESETS.sunset;
    const k = 1 - Math.exp(-dt * 2.5);

    this.targetColor.setHex(p.skyColor);
    this.targetFogColor.setHex(p.fogColor);

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(this.targetColor, k);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.lerp(this.targetFogColor, k);
      this.scene.fog.density = THREE.MathUtils.lerp(this.scene.fog.density, p.fogDensity, k);
    }

    this.targetKeyColor.setHex(p.keyColor);
    this.keyLight.color.lerp(this.targetKeyColor, k);
    this.keyLight.intensity = THREE.MathUtils.lerp(this.keyLight.intensity, p.keyIntensity, k);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, p.hemiIntensity, k);

    for (const light of this.interiorLights) {
      const base = (light.userData.baseIntensity as number) ?? 1.8;
      const flicker =
        light.userData.flicker ? Math.sin(elapsed * 8 + light.position.x) * 0.15 : 0;
      light.intensity = THREE.MathUtils.lerp(
        light.intensity,
        base * p.interiorGlow + flicker,
        0.15,
      );
    }

    // Update outdoor weather particles
    const posAttr = this.weatherPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < this.weatherCount; i++) {
      const idx = i * 3;
      if (p.weatherType === 'rain') {
        arr[idx + 1] -= dt * 11.5;
        arr[idx] -= dt * 1.4;
        if (arr[idx + 1] < 0) {
          arr[idx + 1] = 14;
          arr[idx] = (Math.random() - 0.5) * 44;
        }
      } else if (p.weatherType === 'snow') {
        arr[idx + 1] -= dt * 1.5;
        arr[idx] += Math.sin(elapsed + i) * dt * 0.45;
        if (arr[idx + 1] < 0) {
          arr[idx + 1] = 14;
          arr[idx] = (Math.random() - 0.5) * 44;
        }
      } else if (p.weatherType === 'fireflies') {
        arr[idx + 1] += Math.sin(elapsed * 1.7 + i) * dt * 0.35;
        arr[idx] += Math.cos(elapsed * 1.2 + i * 0.7) * dt * 0.35;
      } else {
        // Gentle drifting cherry/rose petals
        arr[idx + 1] -= dt * 0.65;
        arr[idx] += Math.sin(elapsed * 0.9 + i) * dt * 0.5;
        if (arr[idx + 1] < 0) {
          arr[idx + 1] = 12;
          arr[idx] = (Math.random() - 0.5) * 42;
        }
      }
    }
    posAttr.needsUpdate = true;
  }
}
