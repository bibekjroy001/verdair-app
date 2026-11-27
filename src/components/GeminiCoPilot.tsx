import React, { useState } from 'react';
import { Bot, Send, Sparkles, User, Copy, Check, Cpu } from 'lucide-react';
import { queryAeroGuardAi } from '../services/aiService';
import type { AiResponse } from '../services/aiService';
import type { VulnerabilityPersona } from '../utils/bioDosimetry';
import type { ComprehensiveAqiResult } from '../utils/cpcbAqi';
import type { InversionAnalysis } from '../utils/inversionEngine';

interface GeminiCoPilotProps {
  aqiData: ComprehensiveAqiResult;
  inversion: InversionAnalysis;
  locationName: string;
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
  'Should I take my toddler out at 8 AM today?',
  'How do I ventilate indoors without letting toxic smog in?',
  'Compare N95 vs surgical mask for today’s AQI',
  'What is the safest window for my commute today?',
];

export const GeminiCoPilot: React.FC<GeminiCoPilotProps> = ({
  aqiData,
  inversion,
  locationName,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: `Hello! I am AeroGuard AI, your atmospheric boundary layer and clinical smog co-pilot for ${locationName}.\n\nCurrent CPCB AQI is ${aqiData.aqi} (${aqiData.category.category}) with dominant toxicant ${aqiData.dominantPollutant.toUpperCase()}.\n\nAsk me regarding commute timing, pediatric masking, or building a DIY Corsi-Rosenthal clean air box.`,
      structuredGuidance: {
        safeTravelWindow: '12:45 - 15:15 (Solar convective window)',
        ventilationProtocol: 'Pre-ignition kitchen exhaust; keep morning traps sealed',
        clinicalMaskingRx: 'NIOSH N95 with dual overhead straps',
        emergencyThreshold: 'AQI > 300: Immediate indoor containment',
      },
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      modelUsed: 'aeroguard-deterministic-engine',
    },
  ]);

  const [inputPrompt, setInputPrompt] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [selectedPersona, setSelectedPersona] = useState<VulnerabilityPersona>('HEALTHY_ADULT');
  const [copiedId, setCopiedId] = useState<string | null>(null);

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
        persona: selectedPersona,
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
          <span className="text-zinc-400">Persona:</span>
          <select
            value={selectedPersona}
            onChange={(e) => setSelectedPersona(e.target.value as VulnerabilityPersona)}
            className="py-1 px-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer"
          >
            <option value="HEALTHY_ADULT">Healthy adult</option>
            <option value="INFANT_TODDLER">Infant / toddler</option>
            <option value="ASTHMATIC">Asthmatic profile</option>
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
                  : 'bg-zinc-950 border border-zinc-800 text-zinc-200 rounded-tl-none space-y-3'
              }`}
            >
              {/* Message body */}
              <div className="whitespace-pre-line space-y-2">
                {msg.text}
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
                      className="p-1 hover:text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500"
                      title="Copy response"
                    >
                      {copiedId === msg.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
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
            <div className="w-7 h-7 rounded-md bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300 shrink-0 mt-1">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl rounded-tl-none p-3.5 text-xs text-zinc-400 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span>Analyzing boundary layer kinetics & calculating clinical bio-dose...</span>
            </div>
          </div>
        )}
      </div>

      {/* Quick Prompt Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 text-xs no-scrollbar">
        {QUICK_PROMPT_CHIPS.map((chip, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleSendMessage(chip)}
            disabled={isLoading}
            className="shrink-0 px-2.5 py-1 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className="mt-2 flex items-center gap-2 pt-2 border-t border-zinc-800"
      >
        <input
          type="text"
          value={inputPrompt}
          onChange={(e) => setInputPrompt(e.target.value)}
          placeholder={`Ask AeroGuard AI about ${locationName}'s smog conditions...`}
          disabled={isLoading}
          className="flex-1 px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        />
        <button
          type="submit"
          disabled={isLoading || !inputPrompt.trim()}
          className="p-2.5 bg-zinc-100 hover:bg-white disabled:opacity-40 text-zinc-900 font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
