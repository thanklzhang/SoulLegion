export class Soundscape {
  play(type, enabled) {
    if (!enabled) return;
    const Context = globalThis.AudioContext;
    if (!Context) return;
    this.audio ??= new Context();
    if (this.audio.state === "suspended") this.audio.resume().catch(() => {});
    const oscillator = this.audio.createOscillator();
    const volume = this.audio.createGain();
    const frequencies = {
      click: 360,
      start: 220,
      hit: 122,
      crit: 163,
      cast: 480,
      death: 82,
      win: 660,
      loss: 135,
    };
    const frequency = frequencies[type];
    if (!frequency) return;
    const start = this.audio.currentTime;
    oscillator.type = type === "hit" ? "triangle" : "sine";
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(
      frequency * (type === "win" ? 1.5 : 0.61),
      start + 0.17,
    );
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(0.065, start + 0.013);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.23);
    oscillator.connect(volume).connect(this.audio.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.25);
  }
}
