// Procedural Web Audio API sound synthesizer for authentic AK-47 mechanical & ballistic acoustics

class WeaponAudioEngine {
  private ctx: AudioContext | null = null;
  public muted: boolean = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  // Sharp metallic detent click for selector switch (SAFE / AUTO / SEMI)
  public playSelectorClick(mode: 'SAFE' | 'AUTO' | 'SEMI') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Sheet metal scratch lead-in
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.045);
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(mode === 'SAFE' ? 3200 : mode === 'AUTO' ? 2700 : 2400, now);
    bandpass.Q.value = 4.5;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.28, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

    noise.connect(bandpass);
    bandpass.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);

    // Detent dimple snap
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const baseFreq = mode === 'SAFE' ? 1450 : mode === 'AUTO' ? 1180 : 980;
    osc.frequency.setValueAtTime(baseFreq, now + 0.01);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.35, now + 0.01);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now + 0.01);
    osc.stop(now + 0.055);
  }

  // Bolt carrier sliding back against recoil spring
  public playBoltPullBack(cockHammer: boolean = true) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Steel rail slide friction
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.14);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.linearRampToValueAtTime(2900, now + 0.12);
    filter.Q.value = 3.0;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.13);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    if (cockHammer) {
      // Hammer sear catch click + rear trunnion stop
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(920, now + 0.06);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.12);

      const clickGain = ctx.createGain();
      clickGain.gain.setValueAtTime(0.32, now + 0.06);
      clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

      osc.connect(clickGain);
      clickGain.connect(ctx.destination);
      osc.start(now + 0.06);
      osc.stop(now + 0.135);
    }
  }

  // Bolt carrier slamming forward under recoil spring tension (famous AK clack-chunk)
  public playBoltSlamForward(chamberedRound: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Cartridge strip / carrier surge
    const slideNoise = ctx.createBufferSource();
    slideNoise.buffer = this.createNoiseBuffer(ctx, 0.08);
    const slideFilter = ctx.createBiquadFilter();
    slideFilter.type = 'bandpass';
    slideFilter.frequency.setValueAtTime(2200, now);
    slideFilter.Q.value = 2.5;
    const slideGain = ctx.createGain();
    slideGain.gain.setValueAtTime(0.25, now);
    slideGain.gain.exponentialRampToValueAtTime(0.01, now + 0.075);
    slideNoise.connect(slideFilter);
    slideFilter.connect(slideGain);
    slideGain.connect(ctx.destination);
    slideNoise.start(now);

    // 2. Heavy rotating bolt lock into front trunnion
    const impactDelay = chamberedRound ? 0.045 : 0.03;
    const slamNoise = ctx.createBufferSource();
    slamNoise.buffer = this.createNoiseBuffer(ctx, 0.09);
    const slamFilter = ctx.createBiquadFilter();
    slamFilter.type = 'highpass';
    slamFilter.frequency.setValueAtTime(900, now + impactDelay);

    const slamGain = ctx.createGain();
    slamGain.gain.setValueAtTime(0.55, now + impactDelay);
    slamGain.gain.exponentialRampToValueAtTime(0.001, now + impactDelay + 0.085);

    slamNoise.connect(slamFilter);
    slamFilter.connect(slamGain);
    slamGain.connect(ctx.destination);
    slamNoise.start(now + impactDelay);

    // Metallic ring resonance
    const ring = ctx.createOscillator();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(chamberedRound ? 680 : 820, now + impactDelay);
    ring.frequency.exponentialRampToValueAtTime(140, now + impactDelay + 0.09);
    const ringGain = ctx.createGain();
    ringGain.gain.setValueAtTime(0.45, now + impactDelay);
    ringGain.gain.exponentialRampToValueAtTime(0.001, now + impactDelay + 0.095);
    ring.connect(ringGain);
    ringGain.connect(ctx.destination);
    ring.start(now + impactDelay);
    ring.stop(now + impactDelay + 0.1);
  }

  // Magazine catch paddle release
  public playMagCatchRelease() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.045);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  // Magazine rock-out detach sound
  public playMagRemove() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.11);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.linearRampToValueAtTime(850, now + 0.1);
    filter.Q.value = 3.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  // Magazine front lug hook + rear catch rock-and-lock
  public playMagInsertLock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Front lug hook clink
    const frontOsc = ctx.createOscillator();
    frontOsc.type = 'triangle';
    frontOsc.frequency.setValueAtTime(520, now);
    frontOsc.frequency.exponentialRampToValueAtTime(210, now + 0.045);
    const frontGain = ctx.createGain();
    frontGain.gain.setValueAtTime(0.32, now);
    frontGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    frontOsc.connect(frontGain);
    frontGain.connect(ctx.destination);
    frontOsc.start(now);
    frontOsc.stop(now + 0.055);

    // Rear catch latch SNAP
    const lockTime = now + 0.055;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.06);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, lockTime);
    filter.Q.value = 3.5;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.4, lockTime);
    nGain.gain.exponentialRampToValueAtTime(0.001, lockTime + 0.055);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(lockTime);

    const latchOsc = ctx.createOscillator();
    latchOsc.type = 'sawtooth';
    latchOsc.frequency.setValueAtTime(1320, lockTime);
    latchOsc.frequency.exponentialRampToValueAtTime(340, lockTime + 0.055);
    const lGain = ctx.createGain();
    lGain.gain.setValueAtTime(0.35, lockTime);
    lGain.gain.exponentialRampToValueAtTime(0.001, lockTime + 0.06);
    latchOsc.connect(lGain);
    lGain.connect(ctx.destination);
    latchOsc.start(lockTime);
    latchOsc.stop(lockTime + 0.065);
  }

  // Dry fire hammer drop or blocked trigger click
  public playDryFire(blockedBySafety: boolean = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = blockedBySafety ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(blockedBySafety ? 1800 : 1350, now);
    osc.frequency.exponentialRampToValueAtTime(blockedBySafety ? 700 : 180, now + (blockedBySafety ? 0.025 : 0.055));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(blockedBySafety ? 0.16 : 0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (blockedBySafety ? 0.03 : 0.06));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  // 7.62x39mm Gunshot + cyclic bolt action + casing ping
  public playGunshot() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Low-frequency muzzle blast punch
    const punchOsc = ctx.createOscillator();
    punchOsc.type = 'sine';
    punchOsc.frequency.setValueAtTime(165, now);
    punchOsc.frequency.exponentialRampToValueAtTime(28, now + 0.16);

    const punchGain = ctx.createGain();
    punchGain.gain.setValueAtTime(0.85, now);
    punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    punchOsc.connect(punchGain);
    punchGain.connect(ctx.destination);
    punchOsc.start(now);
    punchOsc.stop(now + 0.19);

    // 2. Supersonic crack & explosive broadband transient
    const crackNoise = ctx.createBufferSource();
    crackNoise.buffer = this.createNoiseBuffer(ctx, 0.36);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(4800, now);
    lowpass.frequency.exponentialRampToValueAtTime(420, now + 0.34);

    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.75, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    crackNoise.connect(lowpass);
    lowpass.connect(crackGain);
    crackGain.connect(ctx.destination);
    crackNoise.start(now);

    // 3. Mechanical AK piston & bolt carrier cycle clank (50ms after ignition)
    const mechOsc = ctx.createOscillator();
    mechOsc.type = 'sawtooth';
    mechOsc.frequency.setValueAtTime(980, now + 0.045);
    mechOsc.frequency.exponentialRampToValueAtTime(260, now + 0.095);

    const mechGain = ctx.createGain();
    mechGain.gain.setValueAtTime(0.28, now + 0.045);
    mechGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    mechOsc.connect(mechGain);
    mechGain.connect(ctx.destination);
    mechOsc.start(now + 0.045);
    mechOsc.stop(now + 0.105);

    // 4. Spent brass shell casing high-frequency metallic ping
    const shellOsc = ctx.createOscillator();
    shellOsc.type = 'sine';
    shellOsc.frequency.setValueAtTime(4100 + Math.random() * 500, now + 0.18);
    shellOsc.frequency.exponentialRampToValueAtTime(3400, now + 0.26);

    const shellGain = ctx.createGain();
    shellGain.gain.setValueAtTime(0.08, now + 0.18);
    shellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    shellOsc.connect(shellGain);
    shellGain.connect(ctx.destination);
    shellOsc.start(now + 0.18);
    shellOsc.stop(now + 0.28);
  }

  // Subtle drag tick when scrubbing a part along its track
  public playSubtleScrub(pitch: number = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.015);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.02);
  }
}

export const weaponAudio = new WeaponAudioEngine();
