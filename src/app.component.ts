import { Component, inject, signal, computed, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GeminiService } from './services/gemini.service';
import { AudioService } from './services/audio.service';
import { VisualizerComponent } from './components/visualizer/visualizer.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, VisualizerComponent],
  templateUrl: './app.component.html'
})
export class AppComponent {
  private gemini = inject(GeminiService);
  public audio = inject(AudioService);

  // UI State
  showControls = signal(true);
  isBusy = signal(false);
  activeMode = signal<'mic' | 'search' | 'video' | 'veo'>('mic');
  
  // Data State
  consoleOutput = signal<string[]>(['> System initialized.', '> Awaiting input...']);
  bgVideoUrl = signal<string | null>(null);
  
  // Inputs
  searchQuery = signal('');
  veoPrompt = signal('');
  
  // Visualizer Control
  glitchLevel = signal(0.01);
  visColor = signal('#00ffcc');

  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;
  @ViewChild('imageInput') imageInput!: ElementRef<HTMLInputElement>;

  constructor() {
    this.log('> NeuroSync Core Online');
  }

  log(msg: string) {
    this.consoleOutput.update(logs => [msg, ...logs].slice(0, 50));
  }

  toggleMic() {
    if (this.audio.isListening()) {
      this.audio.stopMicrophone();
      this.log('> Microphone deactivated.');
    } else {
      this.audio.startMicrophone();
      this.log('> Microphone active. Listening...');
    }
  }

  toggleRecording() {
    if (this.audio.isRecording()) {
      this.stopRecordingAndTranscribe();
    } else {
      this.audio.startRecording();
      this.log('> Recording audio buffer...');
    }
  }

  async stopRecordingAndTranscribe() {
    const blob = await this.audio.stopRecording();
    if (!blob) return;
    
    this.isBusy.set(true);
    this.log('> Transcribing audio...');
    try {
      const text = await this.gemini.transcribeAudio(blob);
      this.log(`> Transcription: "${text}"`);
      // Auto-analyze transcription for "vibes"
      if (text.length > 5) {
        this.runThoughtProcess(`Analyze this statement for emotional color and chaos level (0-1): "${text}"`);
      }
    } catch (e) {
      this.log('> Error during transcription.');
    } finally {
      this.isBusy.set(false);
    }
  }

  async runSearch() {
    const q = this.searchQuery();
    if (!q) return;

    this.isBusy.set(true);
    this.log(`> Searching: ${q}`);
    this.activeMode.set('search');
    this.searchQuery.set(''); // clear

    try {
      const result = await this.gemini.generateSearchResponse(q);
      this.log(`> Result: ${result.text.substring(0, 100)}...`);
      
      // Speak result
      this.log('> Synthesizing speech...');
      const audioBlob = await this.gemini.generateSpeech(result.text);
      if (audioBlob) {
        this.audio.playAudioBlob(audioBlob);
        this.log('> Audio playback started (Network).');
      } else {
        // Fallback to browser TTS
        this.log('> Network audio unavailable. Using local synthesis.');
        const utterance = new SpeechSynthesisUtterance(result.text);
        utterance.rate = 1.1;
        utterance.pitch = 0.9;
        window.speechSynthesis.speak(utterance);
      }

    } catch (e) {
      this.log('> Search/TTS failed.');
    } finally {
      this.isBusy.set(false);
    }
  }

  async runThoughtProcess(prompt: string) {
    this.isBusy.set(true);
    this.log('> Thinking deeply...');
    try {
      const thought = await this.gemini.generateDeepThought(prompt);
      this.log(`> Insight: ${thought.substring(0, 150)}...`);
      
      // Simple heuristic to drive visuals from text (Demo purpose)
      if (thought.toLowerCase().includes("chaos") || thought.toLowerCase().includes("disorder")) {
        this.glitchLevel.set(0.2);
        this.visColor.set('#ff0055');
      } else if (thought.toLowerCase().includes("peace") || thought.toLowerCase().includes("calm")) {
        this.glitchLevel.set(0.0);
        this.visColor.set('#00aaff');
      }

    } catch (e) {
      this.log('> Thinking failed.');
    } finally {
      this.isBusy.set(false);
    }
  }

  triggerImageUpload() {
    this.imageInput.nativeElement.click();
  }

  onImageSelected(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;

    const p = this.veoPrompt() || "Cinematic, slow motion, 4k, futuristic background";
    this.isBusy.set(true);
    this.log(`> Generative Video (Veo) initiated with prompt: "${p}"`);
    this.activeMode.set('veo');
    
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const base64 = (e.target?.result as string).split(',')[1];
        const videoUrl = await this.gemini.generateVideo(base64, p);
        if (videoUrl) {
          this.bgVideoUrl.set(videoUrl);
          this.log('> Video generated and looped.');
        } else {
          this.log('> Veo generation returned no URL.');
        }
      } catch (err: any) {
        console.error(err);
        if (err.message && err.message.includes('403')) {
          this.log('> ACCESS DENIED: Veo model not enabled for this API Key.');
        } else {
          this.log('> Veo generation error.');
        }
      } finally {
        this.isBusy.set(false);
      }
    };
    reader.onerror = () => {
      this.log('> Error reading file.');
      this.isBusy.set(false);
    };
    reader.readAsDataURL(file);
  }

  triggerVideoUpload() {
    this.fileInput.nativeElement.click();
  }

  async onVideoSelected(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;

    this.isBusy.set(true);
    this.log('> Uploading video for analysis...');
    this.activeMode.set('video');

    try {
      const analysis = await this.gemini.analyzeVideo(file);
      this.log('> Video Analysis Complete.');
      this.log(`> ${analysis.substring(0, 100)}...`);
      // Use the analysis to set visualizer properties?
      if (analysis.toLowerCase().includes('fast')) {
        this.glitchLevel.set(0.1);
      }
    } catch (e) {
      this.log('> Video analysis failed.');
    } finally {
      this.isBusy.set(false);
    }
  }
}