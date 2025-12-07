import { GoogleGenAI, Type, Modality } from "@google/genai";
import { DictionaryEntry, SupportedLanguage, ExampleSentence } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- Helpers for Audio ---

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

export const playTextToSpeech = async (text: string, lang: string): Promise<void> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' }, // Using a neutral/pleasant voice
            },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("No audio generated");

    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    const outputAudioContext = new AudioContextClass({sampleRate: 24000});
    const outputNode = outputAudioContext.createGain();
    
    const audioBuffer = await decodeAudioData(
      decode(base64Audio),
      outputAudioContext,
      24000,
      1,
    );
    
    const source = outputAudioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(outputNode);
    outputNode.connect(outputAudioContext.destination);
    source.start();

  } catch (error) {
    console.error("TTS Error:", error);
    alert("Could not play audio. Please try again.");
  }
};

// --- Dictionary Lookup ---

export const lookupTerm = async (
  term: string,
  nativeLang: SupportedLanguage,
  targetLang: SupportedLanguage
): Promise<DictionaryEntry> => {
  
  const prompt = `
    You are a cool, culturally savvy linguistic expert.
    Translate and explain the term "${term}" (Target Language: ${targetLang}) for a speaker of ${nativeLang}.
    
    Return a JSON object with:
    1. definition: A natural, clear explanation in ${nativeLang}.
    2. examples: An array of 2 objects, each having 'target' (sentence in ${targetLang}) and 'native' (translation in ${nativeLang}).
    3. funUsage: A casual, chatty paragraph in ${nativeLang}. Start directly. Mention cultural context, slang usage, tone (formal/informal), and similar words or false friends. Keep it witty and concise (max 60 words).
  `;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          definition: { type: Type.STRING },
          examples: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                target: { type: Type.STRING },
                native: { type: Type.STRING },
              }
            }
          },
          funUsage: { type: Type.STRING }
        }
      }
    }
  });

  const text = response.text;
  if (!text) throw new Error("No response from AI");
  
  const data = JSON.parse(text);

  return {
    id: Date.now().toString(),
    term: term,
    definition: data.definition,
    examples: data.examples,
    funUsage: data.funUsage,
    timestamp: Date.now()
  };
};

// --- Image Generation ---

export const generateConceptImage = async (term: string): Promise<string | undefined> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{
          text: `A simple, vibrant, fun vector art illustration representing the concept of "${term}". Minimalist flat design, bright colors, white background. No text in the image.`
        }]
      },
      config: {
        // No responseMimeType for image models
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
  } catch (e) {
    console.error("Image gen failed", e);
    return undefined; // Fail silently for images is okay
  }
  return undefined;
};

// --- Chat ---

export const createChatSession = (initialContext: string) => {
  return ai.chats.create({
    model: 'gemini-2.5-flash',
    config: {
      systemInstruction: `You are a helpful language tutor. Context: ${initialContext}. Keep answers short and friendly.`,
    }
  });
};

// --- Story Generation ---

export const generateStory = async (entries: DictionaryEntry[], targetLang: string, nativeLang: string): Promise<string> => {
  const words = entries.map(e => e.term).join(", ");
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `Write a short, funny, and coherent story in ${targetLang} that includes all these words: ${words}. 
    The story should be simple enough for a learner. 
    After the story, provide a brief summary in ${nativeLang}.
    Bold the keywords in the story.`
  });
  
  return response.text || "Could not generate story.";
};
