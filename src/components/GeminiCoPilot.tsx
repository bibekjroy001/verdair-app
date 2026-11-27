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
      text: `Hello! I am **AeroGuard AI**, your atmospheric boundary layer and clinical smog co-pilot for **${locationName}**.\n\nCurrent CPCB AQI is **${aqiData.aqi} (${aqiData.category.category})** with dominant toxicant **${aqiData.dominantPollutant.toUpperCase()}**.\n\nAsk me anything regarding commute timing, pediatric masking, or building a DIY Corsi-Rosenthal clean air box.`,
      structuredGuidance: {
        safeTravelWindow: '12:45 PM - 15:15 PM (Solar Convective Window)',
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
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col h-[650px]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500 to-teal-400 flex items-center justify-center text-slate-950 font-bold shadow-md shadow-cyan-500/20">
            <Bot className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-white tracking-tight">
                AeroGuard AI Assistant & Inversion Co-Pilot
              </h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-cyan-950 text-cyan-300 border border-cyan-800 font-mono">
                Multi-Model
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Interactive clinical environmental health and diurnal boundary layer reasoning
            </p>
          </div>
        </div>

        {/* Persona quick select for chat */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400 text-[11px]">Persona Context:</span>
          <select
            value={selectedPersona}
            onChange={(e) => setSelectedPersona(e.target.value as VulnerabilityPersona)}
            className="py-1 px-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
          >
            <option value="HEALTHY_ADULT">Healthy Adult</option>
            <option value="INFANT_TODDLER">Infant / Toddler</option>
            <option value="ASTHMATIC">Asthmatic Profile</option>
            <option value="COMMUTER">Daily Commuter</option>
            <option value="SENIOR">Senior Citizen (65+)</option>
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
              <div className="w-7 h-7 rounded-lg bg-cyan-950 border border-cyan-800 flex items-center justify-center text-cyan-400 shrink-0 mt-1">
                <Bot className="w-4 h-4" />
              </div>
            )}

            <div
              className={`max-w-[85%] rounded-2xl p-4 text-xs leading-relaxed ${
                msg.sender === 'user'
                  ? 'bg-cyan-600 text-white rounded-tr-none'
                  : 'bg-slate-950/80 border border-slate-800 text-slate-200 rounded-tl-none space-y-3'
              }`}
            >
              {/* Message body */}
              <div className="whitespace-pre-line space-y-2">
                {msg.text}
              </div>

              {/* Structured Guidance Badges */}
              {msg.structuredGuidance && (
                <div className="mt-3 pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="text-cyan-400 font-semibold block">☀️ Safe Transit Window:</span>
                    <span className="text-slate-300">{msg.structuredGuidance.safeTravelWindow}</span>
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="text-emerald-400 font-semibold block">😷 Masking Rx:</span>
                    <span className="text-slate-300">{msg.structuredGuidance.clinicalMaskingRx}</span>
                  </div>
                </div>
              )}

              {/* Message footer */}
              <div className="flex items-center justify-between pt-1 text-[10px] text-slate-400 border-t border-slate-800/60 mt-2">
                <span className="font-mono">{msg.timestamp}</span>
                {msg.sender === 'assistant' && (
                  <div className="flex items-center gap-2">
                    {msg.modelUsed && (
                      <span className="flex items-center gap-1 font-mono text-cyan-400/80">
                        <Cpu className="w-3 h-3" />
                        {msg.modelUsed}
                      </span>
                    )}
                    <button
                      onClick={() => copyToClipboard(msg.text, msg.id)}
                      className="p-1 hover:text-slate-200 transition"
                      title="Copy response"
                    >
                      {copiedId === msg.id ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {msg.sender === 'user' && (
              <div className="w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 shrink-0 mt-1">
                <User className="w-4 h-4" />
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex gap-3 justify-start">
            <div className="w-7 h-7 rounded-lg bg-cyan-950 border border-cyan-800 flex items-center justify-center text-cyan-400 shrink-0 mt-1">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-2xl rounded-tl-none p-3.5 text-xs text-slate-400 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400 animate-spin" />
              <span>Analyzing boundary layer kinetics & calculating clinical bio-dose...</span>
            </div>
          </div>
        )}
      </div>

      {/* Quick Prompt Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 text-[11px] no-scrollbar">
        {QUICK_PROMPT_CHIPS.map((chip, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleSendMessage(chip)}
            disabled={isLoading}
            className="shrink-0 px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 transition"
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
        className="mt-2 flex items-center gap-2 pt-2 border-t border-slate-800"
      >
        <input
          type="text"
          value={inputPrompt}
          onChange={(e) => setInputPrompt(e.target.value)}
          placeholder={`Ask AeroGuard AI about ${locationName}'s smog conditions...`}
          disabled={isLoading}
          className="flex-1 px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
        />
        <button
          type="submit"
          disabled={isLoading || !inputPrompt.trim()}
          className="p-2.5 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-bold rounded-xl transition shadow-md shadow-cyan-500/20"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
