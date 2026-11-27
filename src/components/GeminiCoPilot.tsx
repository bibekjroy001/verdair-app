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
  'Safe commute window today?',
  'How to cross-ventilate safely?',
  'N95 vs surgical mask for current AQI',
  'Pediatric protection guidelines',
];

function renderFormattedMessage(text: string) {
  const lines = text.split('\n');
  return lines.map((line, idx) => {
    if (line.startsWith('### ') || line.startsWith('#### ')) {
      const headingText = line.replace(/^#{3,4}\s+/, '');
      return (
        <h4 key={idx} className="font-semibold text-slate-900 dark:text-white text-xs mt-2 mb-1">
          {headingText}
        </h4>
      );
    }
    if (line.startsWith('* ') || line.startsWith('- ')) {
      const bulletText = line.slice(2);
      return (
        <li key={idx} className="list-disc ml-4 text-slate-700 dark:text-zinc-300 my-0.5">
          {formatBoldText(bulletText)}
        </li>
      );
    }
    return (
      <p key={idx} className="text-slate-700 dark:text-zinc-300 leading-relaxed min-h-[1.2em]">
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
        <strong key={i} className="font-semibold text-slate-900 dark:text-white">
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
      text: `Hello! I am AeroGuard AI co-pilot for ${locationName}.\n\nCurrent AQI is **${aqiData.aqi} (${aqiData.category.category})** with dominant toxicant **${aqiData.dominantPollutant.toUpperCase()}**.\n\nAsk regarding commute timing, pediatric masking, or indoor filtration.`,
      structuredGuidance: {
        safeTravelWindow: `${inversion.solarWindow.startHour}:00 - ${inversion.solarWindow.endHour}:00 (Solar window)`,
        ventilationProtocol: 'Pre-ignition kitchen fan; seal morning traps',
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
        text: 'An error occurred while generating guidance. Please consult the deterministic schedule.',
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
    <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/80 border border-black/[0.06] dark:border-white/[0.08] rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col h-[650px]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-black/[0.05] dark:border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
              AeroGuard AI Co-Pilot
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Boundary layer & clinical health guidance
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-zinc-400">Profile:</span>
          <select
            value={activePersona}
            onChange={(e) => handlePersonaChange(e.target.value as VulnerabilityPersona)}
            className="py-1 px-2.5 bg-black/[0.04] dark:bg-white/[0.06] border border-transparent rounded-full text-xs text-slate-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
          >
            <option value="HEALTHY_ADULT">Healthy adult</option>
            <option value="INFANT_TODDLER">Infant / toddler</option>
            <option value="ASTHMATIC">Asthmatic</option>
            <option value="COMMUTER">Commuter</option>
            <option value="SENIOR">Senior (65+)</option>
          </select>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto my-3 pr-1 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-2.5 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {msg.sender === 'assistant' && (
              <div className="w-7 h-7 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 mt-1">
                <Bot className="w-3.5 h-3.5" />
              </div>
            )}

            <div
              className={`max-w-[85%] rounded-2xl p-3.5 text-xs leading-relaxed ${
                msg.sender === 'user'
                  ? 'bg-blue-600 text-white rounded-tr-xs shadow-xs'
                  : 'bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.04] dark:border-white/[0.05] rounded-tl-xs space-y-2'
              }`}
            >
              <div className="space-y-1.5">{renderFormattedMessage(msg.text)}</div>

              {msg.structuredGuidance && (
                <div className="mt-2.5 pt-2.5 border-t border-black/[0.06] dark:border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded-xl bg-black/[0.02] dark:bg-white/[0.03]">
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium block">Safe Transit Window:</span>
                    <span className="text-slate-700 dark:text-zinc-300">{msg.structuredGuidance.safeTravelWindow}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-black/[0.02] dark:bg-white/[0.03]">
                    <span className="text-slate-800 dark:text-zinc-200 font-medium block">Masking:</span>
                    <span className="text-slate-700 dark:text-zinc-300">{msg.structuredGuidance.clinicalMaskingRx}</span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-1 text-[10px] text-slate-400 dark:text-zinc-500 border-t border-black/[0.04] dark:border-white/[0.04] mt-2">
                <span className="font-mono">{msg.timestamp}</span>
                {msg.sender === 'assistant' && (
                  <div className="flex items-center gap-2">
                    {msg.modelUsed && (
                      <span className="flex items-center gap-1 font-mono">
                        <Cpu className="w-3 h-3" />
                        {msg.modelUsed}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => copyToClipboard(msg.text, msg.id)}
                      className="hover:text-slate-700 dark:hover:text-zinc-300 transition-colors flex items-center gap-1"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-500" />
                          <span className="text-emerald-500">Copied</span>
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
              <div className="w-7 h-7 rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-900 flex items-center justify-center shrink-0 mt-1">
                <User className="w-3.5 h-3.5" />
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex gap-2.5 justify-start">
            <div className="w-7 h-7 rounded-full bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
              <Bot className="w-3.5 h-3.5" />
            </div>
            <div className="bg-black/[0.03] dark:bg-white/[0.04] rounded-2xl rounded-tl-xs p-3 text-xs text-slate-500 flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-ping" />
              <span>Synthesizing boundary layer guidance...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Chips */}
      <div className="py-2 flex flex-wrap gap-1.5 border-t border-black/[0.05] dark:border-white/[0.06]">
        {QUICK_PROMPT_CHIPS.map((chip, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleSendMessage(chip)}
            disabled={isLoading}
            className="px-2.5 py-1 rounded-full text-[11px] bg-black/[0.03] hover:bg-black/[0.06] dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-slate-600 dark:text-zinc-300 transition-colors disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className="flex gap-2 pt-1"
      >
        <input
          type="text"
          value={inputPrompt}
          onChange={(e) => setInputPrompt(e.target.value)}
          placeholder={`Ask AeroGuard AI...`}
          disabled={isLoading}
          className="flex-1 px-4 py-2 bg-black/[0.04] dark:bg-white/[0.06] border border-transparent focus:border-blue-500/40 rounded-full text-xs text-slate-900 dark:text-zinc-100 placeholder-slate-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={isLoading || !inputPrompt.trim()}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-full text-xs font-medium transition-colors flex items-center gap-1.5 disabled:opacity-40"
        >
          <Send className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
};
