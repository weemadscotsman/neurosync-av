import { Injectable } from '@angular/core';
import { GoogleGenAI } from '@google/genai';

@Injectable({
  providedIn: 'root'
})
export class GeminiService {
  private ai: GoogleGenAI;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env['API_KEY'] });
  }

  async generateSearchResponse(prompt: string): Promise<{text: string, sources: any[]}> {
    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          tools: [{googleSearch: {}}]
        }
      });

      const text = response.text || "No response generated.";
      // Extract grounding chunks if available
      const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      
      return { text, sources };
    } catch (e) {
      console.error("Search error", e);
      throw e;
    }
  }

  async generateDeepThought(prompt: string): Promise<string> {
    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingBudget: 2048 },
          maxOutputTokens: 4096 
        }
      });
      return response.text || "I have no thoughts on this.";
    } catch (e) {
      console.error("Thinking error", e);
      // Fallback without thinking if it fails or model issues
      return "Thinking process interrupted.";
    }
  }

  async generateVideo(imageBase64: string, prompt: string): Promise<string | null> {
    try {
      // Using Veo for video generation
      let operation = await this.ai.models.generateVideos({
        model: 'veo-2.0-generate-001',
        prompt: prompt,
        image: {
          imageBytes: imageBase64,
          mimeType: 'image/png'
        },
        config: {
          aspectRatio: '16:9',
        }
      });

      // Poll for completion
      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        operation = await this.ai.operations.getVideosOperation({operation});
      }

      if (operation.response?.generatedVideos?.[0]?.video?.uri) {
         // The URI needs the API key appended to be downloadable/viewable
         return `${operation.response.generatedVideos[0].video.uri}&key=${process.env['API_KEY']}`;
      }
      return null;
    } catch (e) {
      console.error("Veo error", e);
      throw e;
    }
  }

  async transcribeAudio(audioBlob: Blob): Promise<string> {
    try {
      const base64Audio = await this.blobToBase64(audioBlob);
      const mimeType = audioBlob.type || 'audio/wav';
      
      const response = await this.ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
          parts: [
            { inlineData: { mimeType, data: base64Audio } },
            { text: "Transcribe this audio exactly." }
          ]
        }
      });
      return response.text || "";
    } catch (e) {
      console.error("Transcription error", e);
      throw e;
    }
  }

  async analyzeVideo(videoFile: File): Promise<string> {
     try {
       const base64Video = await this.blobToBase64(videoFile);
       // Note: Large videos may fail via base64. 
       const response = await this.ai.models.generateContent({
         model: 'gemini-2.5-flash',
         contents: {
           parts: [
             { inlineData: { mimeType: videoFile.type, data: base64Video } },
             { text: "Analyze this video's visual style, tempo, and mood. Provide a description suitable for a VJ." }
           ]
         }
       });
       return response.text || "";
     } catch (e) {
       console.error("Video analysis error", e);
       throw e;
     }
  }

  async generateSpeech(text: string): Promise<Blob | null> {
    // Currently no allowed audio generation models in the list.
    // Returning null to signal consumer to use fallback.
    return null;
  }

  private blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        // Remove data URL prefix
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
}