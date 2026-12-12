const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11, 12],
  minor: [0, 2, 3, 5, 7, 8, 10, 12],
  dorian: [0, 2, 3, 5, 7, 9, 10, 12],
  phrygian: [0, 1, 3, 5, 7, 8, 10, 12]
};

const CHORD_PROGRESSIONS = {
  synthwave: [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]],
  lofi: [[0, 2, 4, 6], [3, 5, 7, 9], [5, 7, 9, 11], [4, 6, 8, 10]],
  acoustic: [[0, 2, 4], [4, 6, 8], [5, 7, 9], [3, 5, 7]],
  piano: [[0, 2, 4], [5, 7, 9], [2, 4, 6], [4, 6, 8]],
  groove: [[0, 2, 4], [0, 2, 4], [3, 5, 7], [4, 6, 8]],
  ambient: [[0, 4, 7], [3, 7, 10], [5, 9, 12], [2, 6, 9]]
};

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class WebAudioPlayer {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isPlaying = false;
    this.volume = 0.72;
    this.isMuted = false;
    this.currentTime = 0;
    this.duration = 180;
    this.track = null;

    this._rafId = null;
    this._lastFrameTime = 0;
    this._stepIndex = 0;
    this._nextStepTimer = null;

    this.onTimeUpdate = null;
    this.onEnded = null;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  loadTrack(track, autoPlay = false) {
    this.stopLoop();
    this.track = track;
    this.currentTime = 0;
    this.duration = track?.duration || 180;
    this._stepIndex = 0;
    if (this.onTimeUpdate) {
      this.onTimeUpdate(this.currentTime, this.duration);
    }
    if (autoPlay) {
      this.play();
    }
  }

  play() {
    if (!this.track) return;
    this._ensureContext();
    if (this.isPlaying) return;

    this.isPlaying = true;
    this._lastFrameTime = performance.now();
    this._scheduleStep();
    this._startProgressLoop();
  }

  pause() {
    this.isPlaying = false;
    this.stopLoop();
  }

  stopLoop() {
    if (this._nextStepTimer) {
      clearTimeout(this._nextStepTimer);
      this._nextStepTimer = null;
    }
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  seek(seconds) {
    const clamped = Math.max(0, Math.min(seconds, this.duration));
    this.currentTime = clamped;
    this._lastFrameTime = performance.now();
    if (this.onTimeUpdate) {
      this.onTimeUpdate(this.currentTime, this.duration);
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      const target = this.isMuted ? 0 : this.volume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    }
  }

  setMuted(muted) {
    this.isMuted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      const target = this.isMuted ? 0 : this.volume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    }
  }

  _startProgressLoop() {
    const tick = (now) => {
      if (!this.isPlaying) return;
      const dt = (now - this._lastFrameTime) / 1000;
      this._lastFrameTime = now;
      this.currentTime += dt;

      if (this.currentTime >= this.duration) {
        this.currentTime = this.duration;
        if (this.onTimeUpdate) {
          this.onTimeUpdate(this.currentTime, this.duration);
        }
        this.pause();
        if (this.onEnded) {
          this.onEnded();
        }
        return;
      }

      if (this.onTimeUpdate) {
        this.onTimeUpdate(this.currentTime, this.duration);
      }
      this._rafId = requestAnimationFrame(tick);
    };
    this._rafId = requestAnimationFrame(tick);
  }

  _scheduleStep() {
    if (!this.isPlaying || !this.track || !this.ctx) return;

    const profile = this.track.audioProfile || {
      bpm: 96,
      rootMidi: 60,
      scale: 'major',
      style: 'lofi'
    };

    const stepMs = (60 / profile.bpm / 2) * 1000; // eighth notes
    this._playMusicalStep(profile, this._stepIndex);
    this._stepIndex = (this._stepIndex + 1) % 32;

    this._nextStepTimer = setTimeout(() => {
      this._scheduleStep();
    }, stepMs);
  }

  _playMusicalStep(profile, step) {
    const now = this.ctx.currentTime;
    const scale = SCALES[profile.scale] || SCALES.major;
    const prog = CHORD_PROGRESSIONS[profile.style] || CHORD_PROGRESSIONS.lofi;
    const bar = Math.floor(step / 8) % prog.length;
    const stepInBar = step % 8;
    const chord = prog[bar];

    // Pad / Chord hit at start of bar
    if (stepInBar === 0) {
      chord.forEach((deg, idx) => {
        const octaveOffset = Math.floor(deg / scale.length) * 12;
        const note = profile.rootMidi + scale[deg % scale.length] + octaveOffset;
        const oscType = profile.style === 'synthwave' ? 'sawtooth' : profile.style === 'ambient' ? 'sine' : 'triangle';
        this._triggerTone(midiToFreq(note), now, 1.35, 0.055 - idx * 0.008, oscType, 950);
      });
    }

    // Bass note on steps 0, 3, 4
    if (stepInBar === 0 || stepInBar === 3 || (profile.style === 'groove' && stepInBar === 6)) {
      const rootNote = profile.rootMidi - 12 + scale[chord[0] % scale.length];
      this._triggerTone(midiToFreq(rootNote), now, 0.35, 0.12, 'triangle', 420);
    }

    // Arpeggio / Melody notes
    if (profile.style !== 'ambient' && stepInBar % 2 === 0) {
      const noteIdx = (stepInBar / 2 + bar) % chord.length;
      const deg = chord[noteIdx];
      const note = profile.rootMidi + 12 + scale[deg % scale.length];
      const wave = profile.style === 'piano' || profile.style === 'lofi' ? 'sine' : 'triangle';
      this._triggerTone(midiToFreq(note), now, 0.28, 0.055, wave, 1800);
    }

    // Subtle soft percussion for rhythmic tracks
    if (profile.style !== 'ambient' && profile.style !== 'piano') {
      if (stepInBar === 0 || stepInBar === 4) {
        this._triggerKick(now, 0.09);
      }
      if (stepInBar % 2 === 1) {
        this._triggerHat(now, 0.018);
      }
    }
  }

  _triggerTone(freq, startTime, duration, peakGain, oscType, cutoffHz) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = oscType;
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain), startTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  _triggerKick(startTime, peakGain) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, startTime);
    osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.11);

    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(startTime);
    osc.stop(startTime + 0.16);
  }

  _triggerHat(startTime, peakGain) {
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.03);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6500, startTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.03);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    noise.start(startTime);
    noise.stop(startTime + 0.035);
  }
}
