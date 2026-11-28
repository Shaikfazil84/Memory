import { Howl, Howler } from 'howler';

// Synthesizes warm romantic piano & pad wav buffers in-memory so Howler.js plays
// real audio with zero external file dependencies or 404 errors.
function encodeWavDataUri(samples: Float32Array, sampleRate = 22050): string {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function createRomanticMusicLoopUri(): string {
  const sampleRate = 22050;
  const duration = 8.0; // 8-second seamless progression loop (Cmaj7 -> Am7 -> Fmaj7 -> G6)
  const total = Math.floor(sampleRate * duration);
  const samples = new Float32Array(total);

  const chords = [
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [220.0, 261.63, 329.63, 392.0], // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 329.63], // G6
  ];

  for (let c = 0; c < chords.length; c++) {
    const startSec = c * 2.0;
    const chord = chords[c];
    for (let n = 0; n < chord.length; n++) {
      const freq = chord[n];
      const noteStart = Math.floor((startSec + n * 0.14) * sampleRate);
      const noteLen = Math.floor(2.2 * sampleRate);
      for (let i = 0; i < noteLen; i++) {
        const idx = noteStart + i;
        if (idx >= total) break;
        const t = i / sampleRate;
        const env = Math.min(1, t / 0.04) * Math.exp(-t * 1.45);
        const wave =
          Math.sin(2 * Math.PI * freq * t) * 0.65 +
          Math.sin(2 * Math.PI * freq * 2 * t) * 0.15;
        samples[idx] += wave * env * 0.14;
      }
    }
  }

  return encodeWavDataUri(samples, sampleRate);
}

function createToneBurstUri(freqs: number[], duration = 0.65): string {
  const sampleRate = 22050;
  const total = Math.floor(sampleRate * duration);
  const samples = new Float32Array(total);
  for (let n = 0; n < freqs.length; n++) {
    const start = Math.floor(n * 0.08 * sampleRate);
    for (let i = start; i < total; i++) {
      const t = (i - start) / sampleRate;
      const env = Math.min(1, t / 0.02) * Math.exp(-t * 4.5);
      samples[i] += Math.sin(2 * Math.PI * freqs[n] * t) * env * 0.22;
    }
  }
  return encodeWavDataUri(samples, sampleRate);
}

class SoundEngine {
  private bgMusic: Howl | null = null;
  private doorSound: Howl | null = null;
  private chimeSound: Howl | null = null;
  private sparkleSound: Howl | null = null;
  private musicEnabled = true;
  private initialized = false;

  private ensureInit(): void {
    if (this.initialized) return;
    this.initialized = true;
    try {
      this.bgMusic = new Howl({
        src: [createRomanticMusicLoopUri()],
        loop: true,
        volume: 0.25,
      });
      this.doorSound = new Howl({
        src: [createToneBurstUri([196.0, 246.94, 293.66, 392.0], 1.1)],
        volume: 0.4,
      });
      this.chimeSound = new Howl({
        src: [createToneBurstUri([523.25, 659.25, 783.99], 0.6)],
        volume: 0.35,
      });
      this.sparkleSound = new Howl({
        src: [createToneBurstUri([587.33, 739.99, 880.0, 1174.66], 0.75)],
        volume: 0.38,
      });
    } catch {
      // Ignore audio init errors in restricted headless environments
    }
  }

  public startMusic(): void {
    this.ensureInit();
    if (!this.musicEnabled || !this.bgMusic) return;
    if (!this.bgMusic.playing()) {
      this.bgMusic.play();
    }
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    Howler.mute(!enabled);
    if (enabled) {
      this.startMusic();
    } else if (this.bgMusic && this.bgMusic.playing()) {
      this.bgMusic.pause();
    }
  }

  public playDoorOpen(): void {
    this.ensureInit();
    this.doorSound?.play();
  }

  public playChime(): void {
    this.ensureInit();
    this.chimeSound?.play();
  }

  public playRomanceSparkle(): void {
    this.ensureInit();
    this.sparkleSound?.play();
  }
}

export const soundEngine = new SoundEngine();
