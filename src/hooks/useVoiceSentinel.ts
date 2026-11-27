import { useState, useEffect, useRef, useCallback } from 'react';
import type { AirQualityMetrics } from '../services/openMeteoService';
import type { InversionAnalysis } from '../utils/inversionEngine';
import { sanitizeAndGuardPrompt } from '../utils/security';
import { queryAeroGuardAi } from '../services/aiService';

// Browser Web Speech API type definitions for TypeScript
interface IWindowSpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: (event: any) => void;
  onerror: (event: any) => void;
  onend: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => IWindowSpeechRecognition;
    webkitSpeechRecognition?: new () => IWindowSpeechRecognition;
  }
}

interface UseVoiceSentinelProps {
  metrics: AirQualityMetrics | null;
  inversion: InversionAnalysis | null;
}

export function useVoiceSentinel({ metrics, inversion }: UseVoiceSentinelProps) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [plantReply, setPlantReply] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const recognitionRef = useRef<IWindowSpeechRecognition | null>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);

  // Initialize SpeechSynthesis
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      synthRef.current = window.speechSynthesis;
    }
  }, []);

  // Text-to-Speech function
  const speakText = useCallback((text: string) => {
    if (!synthRef.current) return;

    // Cancel any active speech
    synthRef.current.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.05; // Slightly warmer tone for Aero the plant

    utterance.onstart = () => {
      setIsSpeaking(true);
    };

    utterance.onend = () => {
      setIsSpeaking(false);
    };

    utterance.onerror = () => {
      setIsSpeaking(false);
    };

    synthRef.current.speak(utterance);
  }, []);

  // Generate plant response using Gemini or clinical air-physics rule engine
  const processQuery = useCallback(
    async (rawUserText: string) => {
      const scan = sanitizeAndGuardPrompt(rawUserText);
      const cleanUserText = scan.sanitizedText.trim();
      if (!cleanUserText) return;

      if (!metrics || !inversion) {
        const fallback = 'I am still sensing the air quality around us. Give me one moment.';
        setPlantReply(fallback);
        speakText(fallback);
        return;
      }

      const { aqi, category } = metrics.aqiResult;
      const isMorningTrap = inversion.currentProfile.isMorningTrap;
      const solarStart = inversion.solarWindow.startHour;
      const solarEnd = inversion.solarWindow.endHour;

      // Try AI service first
      try {
        const plantPrompt = `You are Aero, a living indoor plant sentinel in ${metrics.locationName}. Current conditions: AQI is ${aqi} (${category.category}), PM2.5 is ${metrics.pm25} µg/m³, temperature is ${metrics.temperature}°C. Nocturnal inversion smog trap: ${isMorningTrap ? 'ACTIVE right now' : 'Clear'}. Optimal clean ventilation window: ${solarStart}:00 to ${solarEnd}:00.
The user asks: "${cleanUserText}".
Respond directly in first person as Aero. Keep it empathetic, protective, practical, and strictly under 35 words.`;

        const aiResponse = await queryAeroGuardAi({
          userPrompt: plantPrompt,
          persona: 'HEALTHY_ADULT',
          aqiData: metrics.aqiResult,
          inversion,
          locationName: metrics.locationName,
        });

        // Sanitize generated text to plain speech-friendly prose (strip markdown asterisks and headers)
        const speechCleanText = aiResponse.content
          .replace(/[*#_`]/g, '')
          .replace(/\n+/g, ' ')
          .slice(0, 200)
          .trim();
        setPlantReply(speechCleanText);
        speakText(speechCleanText);
      } catch {
        // Deterministic Fallback if network/AI is offline
        let fallbackReply = `The air quality in ${metrics.locationName} is ${category} at AQI ${aqi}. `;
        if (isMorningTrap) {
          fallbackReply += `The nocturnal inversion is trapping smog outside. Keep our windows sealed until around ${solarStart}:00.`;
        } else if (aqi <= 100) {
          fallbackReply += 'The air is relatively comfortable. A brief walk or gentle room ventilation is safe right now.';
        } else {
          fallbackReply += 'PM2.5 is elevated. Run our indoor air filter and wear a mask if stepping outside.';
        }

        setPlantReply(fallbackReply);
        speakText(fallbackReply);
      }
    },
    [metrics, inversion, speakText]
  );

  // Initialize SpeechRecognition
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceError('Voice recognition not supported in this browser. You can still read my telemetry.');
      return;
    }

    const rec = new SpeechRec();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = 'en-US';

    rec.onresult = (event: any) => {
      const current = event.resultIndex;
      const resultTranscript = event.results[current][0].transcript;
      setTranscript(resultTranscript);

      if (event.results[current].isFinal) {
        setIsListening(false);
        processQuery(resultTranscript);
      }
    };

    rec.onerror = (event: any) => {
      // Ignore user abort or no-speech timeouts
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setVoiceError(`Microphone notice: ${event.error}`);
      }
      setIsListening(false);
    };

    rec.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = rec;

    return () => {
      try {
        rec.abort();
      } catch {
        // no-op cleanup
      }
    };
  }, [processQuery]);

  // Toggle Microphone
  const toggleListening = useCallback(() => {
    if (voiceError && !recognitionRef.current) return;

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // no-op
      }
      setIsListening(false);
    } else {
      setVoiceError(null);
      setTranscript('');
      try {
        recognitionRef.current?.start();
        setIsListening(true);
      } catch (err: any) {
        setVoiceError('Could not start microphone. Please check permissions.');
        setIsListening(false);
      }
    }
  }, [isListening, voiceError]);

  return {
    isListening,
    isSpeaking,
    transcript,
    plantReply,
    voiceError,
    toggleListening,
    speakText,
  };
}
