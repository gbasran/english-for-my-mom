// Runs beside the page: turns the microphone into 16 kHz pieces of 40 ms.
class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.ratio = sampleRate / 16000; this.sum = 0; this.count = 0; this.at = 0; this.out = new Int16Array(640); this.n = 0; }
  process([input]) {
    for (const v of input[0] ?? []) {
      this.sum += v; this.count++; this.at++;
      if (this.at < this.ratio) continue;
      this.at -= this.ratio;
      this.out[this.n++] = Math.max(-1, Math.min(1, this.sum / this.count)) * 32767;
      this.sum = this.count = 0;
      if (this.n === 640) { this.port.postMessage(this.out.slice()); this.n = 0; }
    }
    return true;
  }
}
registerProcessor('mic', Mic);
