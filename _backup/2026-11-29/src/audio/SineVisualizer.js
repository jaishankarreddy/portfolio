// Live Sine Wave Audio Visualizer Canvas

export class SineVisualizer {
  constructor(canvas, soundMgr) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.soundManager = soundMgr;
    this.width = canvas.width = 32;
    this.height = canvas.height = 14;
    this.phase = 0;
    this.isDestroyed = false;

    this.render = this.render.bind(this);
    this.render();
  }

  render() {
    if (this.isDestroyed) return;

    this.ctx.clearRect(0, 0, this.width, this.height);
    const isPlaying = !this.soundManager.isMuted;

    this.ctx.beginPath();
    this.ctx.strokeStyle = isPlaying ? '#10b981' : 'rgba(0, 0, 0, 0.35)';
    this.ctx.lineWidth = 1.5;
    this.ctx.lineCap = 'round';

    const midY = this.height / 2;
    const amp = isPlaying ? 4.5 : 1.0;
    const freq = isPlaying ? 0.45 : 0.2;

    for (let x = 0; x < this.width; x++) {
      const y = midY + Math.sin(x * freq + this.phase) * amp;
      if (x === 0) {
        this.ctx.moveTo(x, y);
      } else {
        this.ctx.lineTo(x, y);
      }
    }
    this.ctx.stroke();

    this.phase += isPlaying ? 0.15 : 0.03;
    requestAnimationFrame(this.render);
  }

  destroy() {
    this.isDestroyed = true;
  }
}
