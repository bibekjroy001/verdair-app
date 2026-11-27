import React, { useState, useRef, useEffect } from 'react';
import { Bot, Send, User, Copy, Check, Cpu } from 'lucide-react';
import { queryAeroGuardAi } from '../services/aiService';
import type { AiResponse } from '../services/aiService';
import type { VulnerabilityPersona } from '../utils/bioDosimetry';
import type { ComprehensiveAqiResult } from '../utils/cpcbAqi';
import type { InversionAnalysis } from '../utils/inversionEngine';

interface GeminiCoPilotProps {
  aqiData: ComprehensiveAqiResult;
  inversion: InversionAnalysis;
  locationName: string;
  selectedPersona?: VulnerabilityPersona;
  onSelectPersona?: (persona: VulnerabilityPersona) => void;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  structuredGuidance?: AiResponse['structuredGuidance'];
  timestamp: string;
  modelUsed?: string;
}

const QUICK_PROMPT_CHIPS = [
  'Should I take my child out at 8 AM today?',
  'How do I ventilate indoors without letting toxic smog in?',
  'Compare N95 vs surgical mask for today’s AQI',
  'What is the safest window for my commute today?',
];

// Lightweight safe markdown renderer for chat
function renderFormattedMessage(text: string) {
  const lines = text.split('\n');
  return lines.map((line, idx) => {
    // Check for headings
    if (line.startsWith('### ') || line.startsWith('#### ')) {
      const headingText = line.replace(/^#{3,4}\s+/, '');
      return (
        <h4 key={idx} className="font-semibold text-zinc-100 text-sm mt-2 mb-1">
          {headingText}
        </h4>
      );
    }
    // Check for bullet items
    if (line.startsWith('* ') || line.startsWith('- ')) {
      const bulletText = line.slice(2);
      return (
        <li key={idx} className="list-disc ml-4 text-zinc-300 my-0.5">
          {formatBoldText(bulletText)}
        </li>
      );
    }
    // Normal paragraph
    return (
      <p key={idx} className="text-zinc-300 leading-relaxed min-h-[1.2em]">
        {formatBoldText(line)}
      </p>
    );
  });
}

function formatBoldText(text: string): React.ReactNode {
  const cleanItalics = text.replace(/^\*([^*]+)\*$/, '$1').replace(/\*([^*]+)\*/g, '$1');
  const parts = cleanItalics.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-zinc-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

export const GeminiCoPilot: React.FC<GeminiCoPilotProps> = ({
  aqiData,
  inversion,
  locationName,
  selectedPersona: externalPersona,
  onSelectPersona,
}) => {
  const [internalPersona, setInternalPersona] = useState<VulnerabilityPersona>('HEALTHY_ADULT');
  const activePersona = externalPersona || internalPersona;

  const handlePersonaChange = (p: VulnerabilityPersona) => {
    setInternalPersona(p);
    if (onSelectPersona) onSelectPersona(p);
  };

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: `Hello! I am AeroGuard AI, your atmospheric boundary layer and clinical smog co-pilot for ${locationName}.\n\nCurrent CPCB AQI is **${aqiData.aqi} (${aqiData.category.category})** with dominant toxicant **${aqiData.dominantPollutant.toUpperCase()}**.\n\nAsk me regarding commute timing, pediatric masking, or building a DIY Corsi-Rosenthal clean air box.`,
      structuredGuidance: {
        safeTravelWindow: `${inversion.solarWindow.startHour}:00 - ${inversion.solarWindow.endHour}:00 (Solar convective window)`,
        ventilationProtocol: 'Pre-ignition kitchen exhaust; keep morning traps sealed',
        clinicalMaskingRx: 'NIOSH N95 with dual overhead elastic straps',
        emergencyThreshold: 'AQI > 300: Immediate indoor containment',
      },
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      modelUsed: 'aeroguard-deterministic-engine',
    },
  ]);

  const [inputPrompt, setInputPrompt] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSendMessage = async (promptToSend?: string) => {
    const text = (promptToSend || inputPrompt).trim();
    if (!text || isLoading) return;

    const userMessage: ChatMessage = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputPrompt('');
    setIsLoading(true);

    try {
      const response = await queryAeroGuardAi({
        userPrompt: text,
        persona: activePersona,
        aqiData,
        inversion,
        locationName,
      });

      const assistantMessage: ChatMessage = {
        id: `ast_${Date.now()}`,
        sender: 'assistant',
        text: response.content,
        structuredGuidance: response.structuredGuidance,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        modelUsed: response.modelUsed,
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch {
      const fallbackMessage: ChatMessage = {
        id: `err_${Date.now()}`,
        sender: 'assistant',
        text: 'An error occurred while generating guidance. Please consult the deterministic family scheduler.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, fallbackMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 sm:p-6 shadow-sm flex flex-col h-[650px]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-200">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-zinc-100 tracking-tight">
                AeroGuard AI co-pilot
              </h3>
              <span className="text-[10px] px-2 py-0.5 rounded font-mono bg-zinc-800 text-zinc-300 border border-zinc-700">
                Multi-model
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Interactive environmental health and diurnal boundary layer reasoning
            </p>
          </div>
        </div>

        {/* Persona quick select for chat */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-zinc-400">Active profile:</span>
          <select
            value={activePersona}
            onChange={(e) => handlePersonaChange(e.target.value as VulnerabilityPersona)}
            className="py-1 px-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer"
          >
            <option value="HEALTHY_ADULT">Healthy adult</option>
            <option value="INFANT_TODDLER">Infant / toddler</option>
            <option value="ASTHMATIC">Asthmatic / Reactive</option>
            <option value="COMMUTER">Daily commuter</option>
            <option value="SENIOR">Senior citizen (65+)</option>
          </select>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto my-4 pr-1 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {msg.sender === 'assistant' && (
              <div className="w-7 h-7 rounded-md bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300 shrink-0 mt-1">
                <Bot className="w-4 h-4" />
              </div>
            )}

            <div
              className={`max-w-[85%] rounded-xl p-4 text-xs leading-relaxed ${
                msg.sender === 'user'
                  ? 'bg-zinc-800 text-zinc-100 rounded-tr-none border border-zinc-700/80'
                  : 'bg-zinc-950 border border-zinc-800 text-zinc-200 rounded-tl-none space-y-2'
              }`}
            >
              {/* Message body with Markdown Formatting */}
              <div className="space-y-1.5">
                {renderFormattedMessage(msg.text)}
              </div>

              {/* Structured Guidance Badges */}
              {msg.structuredGuidance && (
                <div className="mt-3 pt-3 border-t border-zinc-800 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded bg-zinc-900 border border-zinc-800">
                    <span className="text-emerald-400 font-medium block">Safe transit window:</span>
                    <span className="text-zinc-300">{msg.structuredGuidance.safeTravelWindow}</span>
                  </div>
                  <div className="p-2.5 rounded bg-zinc-900 border border-zinc-800">
                    <span className="text-zinc-200 font-medium block">Masking protocol:</span>
                    <span className="text-zinc-300">{msg.structuredGuidance.clinicalMaskingRx}</span>
                  </div>
                </div>
              )}

              {/* Message footer */}
              <div className="flex items-center justify-between pt-1 text-[11px] text-zinc-500 border-t border-zinc-800/60 mt-2">
                <span className="font-mono tabular-nums">{msg.timestamp}</span>
                {msg.sender === 'assistant' && (
                  <div className="flex items-center gap-2">
                    {msg.modelUsed && (
                      <span className="flex items-center gap-1 font-mono text-zinc-400">
                        <Cpu className="w-3 h-3" />
                        {msg.modelUsed}
                      </span>
                    )}
                    <button
                      onClick={() => copyToClipboard(msg.text, msg.id)}
                      className="hover:text-zinc-300 transition-colors flex items-center gap-1 focus:outline-none"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {msg.sender === 'user' && (
              <div className="w-7 h-7 rounded-md bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300 shrink-0 mt-1">
                <User className="w-4 h-4" />
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex gap-3 justify-start">
            <div className="w-7 h-7 rounded-md bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300 shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl rounded-tl-none p-3.5 text-xs text-zinc-400 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span>Analyzing diurnal inversion curve & clinical telemetry...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompt Chips */}
      <div className="pt-2 pb-3 flex flex-wrap gap-1.5 border-t border-zinc-800/80">
        {QUICK_PROMPT_CHIPS.map((chip, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleSendMessage(chip)}
            disabled={isLoading}
            className="px-2.5 py-1 rounded-md text-[11px] bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors disabled:opacity-50 text-left"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Input Field */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={inputPrompt}
          onChange={(e) => setInputPrompt(e.target.value)}
          placeholder={`Ask AeroGuard AI regarding smog mitigation for ${activePersona.toLowerCase().replace('_', ' ')}...`}
          disabled={isLoading}
          className="flex-1 px-3.5 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={isLoading || !inputPrompt.trim()}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <Send className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
};
