import { Component, ElementRef, ViewChild, AfterViewInit, OnDestroy, inject, input, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AudioService } from '../../services/audio.service';

@Component({
  selector: 'app-visualizer',
  standalone: true,
  imports: [CommonModule],
  template: `
    <canvas #canvas class="w-full h-full block"></canvas>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }
  `]
})
export class VisualizerComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas') canvasRef!: ElementRef<HTMLCanvasElement>;
  
  audioService = inject(AudioService);
  
  // Inputs to control visual style from parent (AI driven)
  glitchIntensity = input<number>(0); 
  primaryColor = input<string>('#00ffcc');

  private ctx: CanvasRenderingContext2D | null = null;
  private animationId: number = 0;
  private width = 0;
  private height = 0;

  ngAfterViewInit() {
    this.initCanvas();
    this.animate();
    window.addEventListener('resize', () => this.resize());
  }

  ngOnDestroy() {
    cancelAnimationFrame(this.animationId);
    window.removeEventListener('resize', () => this.resize());
  }

  private initCanvas() {
    const canvas = this.canvasRef.nativeElement;
    this.width = canvas.offsetWidth;
    this.height = canvas.offsetHeight;
    canvas.width = this.width;
    canvas.height = this.height;
    this.ctx = canvas.getContext('2d');
  }

  private resize() {
    if (!this.canvasRef) return;
    const canvas = this.canvasRef.nativeElement;
    this.width = canvas.offsetWidth;
    this.height = canvas.offsetHeight;
    canvas.width = this.width;
    canvas.height = this.height;
  }

  private animate() {
    this.animationId = requestAnimationFrame(() => this.animate());
    
    if (!this.ctx) return;

    const buffer = this.audioService.getAudioData();
    const waveBuffer = this.audioService.getWaveformData();
    
    // Clear with fade effect for trails
    this.ctx.fillStyle = 'rgba(5, 5, 5, 0.2)';
    this.ctx.fillRect(0, 0, this.width, this.height);

    if (buffer.length === 0) return;

    // Draw Circular Spectrum
    const cx = this.width / 2;
    const cy = this.height / 2;
    const radius = Math.min(this.width, this.height) * 0.35;
    const barWidth = (Math.PI * 2) / buffer.length;

    this.ctx.save();
    this.ctx.translate(cx, cy);
    
    // Rotate based on time slowly
    this.ctx.rotate(Date.now() * 0.0001);

    for (let i = 0; i < buffer.length; i++) {
      const value = buffer[i];
      const percent = value / 255;
      const barHeight = radius * 0.5 * percent;
      const hue = (i / buffer.length) * 360 + (Date.now() * 0.05); // Cycle hue

      this.ctx.fillStyle = `hsla(${hue}, 80%, 60%, 0.8)`;
      this.ctx.rotate(barWidth);

      // Draw bar
      this.ctx.beginPath();
      this.ctx.rect(0, radius, barWidth * radius * 0.8, barHeight);
      this.ctx.fill();

      // Draw reflection
      this.ctx.fillStyle = `hsla(${hue}, 80%, 60%, 0.2)`;
      this.ctx.beginPath();
      this.ctx.rect(0, radius, barWidth * radius * 0.8, -barHeight * 0.5);
      this.ctx.fill();
    }
    this.ctx.restore();

    // Draw Waveform Overlay
    this.ctx.lineWidth = 2;
    this.ctx.strokeStyle = this.primaryColor();
    this.ctx.beginPath();

    const sliceWidth = this.width / waveBuffer.length;
    let x = 0;

    for (let i = 0; i < waveBuffer.length; i++) {
      const v = waveBuffer[i] / 128.0;
      const y = (v * this.height) / 2;

      if (i === 0) {
        this.ctx.moveTo(x, y);
      } else {
        this.ctx.lineTo(x, y);
      }
      x += sliceWidth;
    }
    this.ctx.stroke();

    // Glitch Effect (Random slice displacement)
    if (this.glitchIntensity() > 0 && Math.random() < this.glitchIntensity()) {
      const sliceHeight = Math.random() * 50;
      const sliceY = Math.random() * this.height;
      const displacement = (Math.random() - 0.5) * 50;
      
      const imageData = this.ctx.getImageData(0, sliceY, this.width, sliceHeight);
      this.ctx.putImageData(imageData, displacement, sliceY);
    }
  }
}