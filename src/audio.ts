// Web Audio API Procedural Sound Synthesizer for Bridge Race

class SoundSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  public enabled: boolean = true;

  private pickupCombo: number = 0;
  private lastPickupTime: number = 0;

  constructor() {
    // Lazily initialized on first user interaction
  }

  private initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.25, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public toggleMute(): boolean {
    this.enabled = !this.enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.enabled ? 0.25 : 0, this.ctx.currentTime);
    }
    return this.enabled;
  }

  // 1. Pickup sound with rising combo pitch
  public playPickup() {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    if (now - this.lastPickupTime < 1.2) {
      this.pickupCombo = Math.min(this.pickupCombo + 1, 16);
    } else {
      this.pickupCombo = 0;
    }
    this.lastPickupTime = now;

    // Base pitch around 380Hz, rising pentatonic scale up to ~850Hz
    const baseFreq = 380;
    const semitones = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36];
    const pitchShift = Math.pow(2, semitones[this.pickupCombo % semitones.length] / 12);
    const freq = baseFreq * pitchShift;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.8, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.3, now + 0.08);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.12);
  }

  // 2. Rhythmic step placement click/snap with step progression
  public playPlaceStep(stepIndex: number, totalSteps: number) {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const progress = Math.min(Math.max(stepIndex / totalSteps, 0), 1);
    const freq = 440 + progress * 400; // 440Hz -> 840Hz

    // Crisp woodblock / click oscillator
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.5, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.9, now + 0.05);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.07);

    // Subtle click transient
    const clickOsc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    clickOsc.type = 'square';
    clickOsc.frequency.setValueAtTime(1200, now);
    clickGain.gain.setValueAtTime(0.15, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);

    clickOsc.connect(clickGain);
    clickGain.connect(this.masterGain);
    clickOsc.start(now);
    clickOsc.stop(now + 0.02);
  }

  // 3. Knockback collision (heavy impact thud + cartoon stars tumble)
  public playKnockback() {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;

    // Heavy bass punch
    const punchOsc = this.ctx.createOscillator();
    const punchGain = this.ctx.createGain();
    punchOsc.type = 'sine';
    punchOsc.frequency.setValueAtTime(180, now);
    punchOsc.frequency.exponentialRampToValueAtTime(35, now + 0.25);

    punchGain.gain.setValueAtTime(0.8, now);
    punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    punchOsc.connect(punchGain);
    punchGain.connect(this.masterGain);
    punchOsc.start(now);
    punchOsc.stop(now + 0.3);

    // Cartoon tumble / wobble
    const wobbleOsc = this.ctx.createOscillator();
    const wobbleGain = this.ctx.createGain();
    wobbleOsc.type = 'triangle';
    wobbleOsc.frequency.setValueAtTime(600, now + 0.05);
    wobbleOsc.frequency.linearRampToValueAtTime(300, now + 0.4);

    wobbleGain.gain.setValueAtTime(0, now);
    wobbleGain.gain.setValueAtTime(0.3, now + 0.05);
    wobbleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    wobbleOsc.connect(wobbleGain);
    wobbleGain.connect(this.masterGain);
    wobbleOsc.start(now + 0.05);
    wobbleOsc.stop(now + 0.45);
  }

  // 4. Gate open / bridge completion chime
  public playGateOpen() {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      const noteTime = now + idx * 0.07;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, noteTime);

      gain.gain.setValueAtTime(0.3, noteTime);
      gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.3);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(noteTime);
      osc.stop(noteTime + 0.35);
    });
  }

  // 5. Victory Fanfare
  public playVictoryFanfare() {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    // Triumphant fanfare: C4 - E4 - G4 - C5, pause, G4 - C5 (held)
    const melody = [
      { f: 523.25, t: 0.0, d: 0.14 }, // C5
      { f: 523.25, t: 0.16, d: 0.14 }, // C5
      { f: 523.25, t: 0.32, d: 0.14 }, // C5
      { f: 659.25, t: 0.50, d: 0.28 }, // E5
      { f: 783.99, t: 0.80, d: 0.18 }, // G5
      { f: 1046.50, t: 1.02, d: 0.70 } // C6 (high triumphant chord)
    ];

    melody.forEach(note => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.f, now + note.t);

      gain.gain.setValueAtTime(0.4, now + note.t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + note.t + note.d);

      osc.connect(gain);
      gain.connect(this.masterGain!);

      osc.start(now + note.t);
      osc.stop(now + note.t + note.d);
    });

    // Harmony layer for C6
    const harm = this.ctx.createOscillator();
    const harmGain = this.ctx.createGain();
    harm.type = 'sine';
    harm.frequency.setValueAtTime(1318.51, now + 1.02); // E6
    harmGain.gain.setValueAtTime(0.25, now + 1.02);
    harmGain.gain.exponentialRampToValueAtTime(0.001, now + 1.72);
    harm.connect(harmGain);
    harmGain.connect(this.masterGain);
    harm.start(now + 1.02);
    harm.stop(now + 1.75);
  }

  // 6. Defeat sound
  public playDefeat() {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const melody = [
      { f: 440, t: 0.0, d: 0.25 },
      { f: 415.3, t: 0.28, d: 0.25 },
      { f: 392, t: 0.56, d: 0.25 },
      { f: 349.2, t: 0.84, d: 0.6 }
    ];

    melody.forEach(note => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(note.f, now + note.t);

      gain.gain.setValueAtTime(0.25, now + note.t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + note.t + note.d);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + note.t);
      osc.stop(now + note.t + note.d);
    });
  }

  // 7. Barrier blocked bounce sound
  public playBlocked() {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.1);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  // 8. Positive Modifier Gate powerup (+N)
  public playPowerupGate() {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const arpeggio = [587.33, 739.99, 880.0, 1174.66]; // D5, F#5, A5, D6
    arpeggio.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.05);

      gain.gain.setValueAtTime(0.3, now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.2);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.22);
    });
  }

  // 9. Negative Modifier Gate penalty (-N)
  public playPenaltyGate() {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(95, now + 0.25);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  // 10. Ladder rung place sound
  public playLadderRung(rungIndex: number, totalRungs: number) {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const progress = Math.min(Math.max(rungIndex / totalRungs, 0), 1);
    const freq = 520 + progress * 480;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.06);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }
}

export const sounds = new SoundSystem();
