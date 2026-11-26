import React, { useState, useRef, useEffect } from 'react';
import {
  MessageSquare,
  Send,
  Sparkles,
  Bot,
  User,
  Zap,
  Scale,
  Loader2,
  Trash2,
  Copy,
  Check,
  Plane,
  Shield,
  Sliders,
  LogIn,
} from 'lucide-react';
import { AudioTranscriber } from './AudioTranscriber.js';
import { useAuth } from '../context/AuthContext.js';
import { authorizedFetch, saveChatSessionToFirestore } from '../lib/firebase.js';
import { AnalysisResponse, ProductionInput } from '../types.js';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
  modelUsed?: string;
}

type ModelType = 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen' | 'gemini-3.1-pro-preview';

interface ChatRole {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  recommendedModel: ModelType;
  systemInstruction: string;
  sampleGreeting: string;
}

const CHAT_ROLES: ChatRole[] = [
  {
    id: 'counsel',
    title: 'Senior Production Counsel',
    description: 'Municipal film permits, jurisdiction agreements, and indemnity clauses',
    icon: Scale,
    recommendedModel: 'gemini-4-hydrogen',
    systemInstruction: `You are PERMITTRON Senior Production Counsel & Permitting Expediter.
You advise commercial film producers, location managers, and studio coordinators.
Analyze municipal codes, local film commission guidelines, Certificate of Insurance (COI) endorsements, and city permit lead times. Provide authoritative, highly practical legal and operational guidance.`,
    sampleGreeting: `Hello! I am PERMITTRON Senior Production Counsel. I can advise you on municipal permit ordinances, authority review lead times, and Certificate of Insurance (COI) indemnification requirements. What location or filming issue are you evaluating?`,
  },
  {
    id: 'airspace',
    title: 'FAA Airspace & Drone Specialist',
    description: 'Part 107 rules, LAANC authorizations, and municipal airspace bans',
    icon: Plane,
    recommendedModel: 'gemini-3.1-pro-preview',
    systemInstruction: `You are PERMITTRON FAA Airspace & UAS Flight Operations Specialist.
Provide deep regulatory counsel regarding commercial drone filming under 14 CFR Part 107, Remote ID, night operations over people, Class B/C/D airspace grid ceilings, LAANC, and local municipal/park parkland takeoff/landing restrictions. Recommend specific waiver strategies when standard operations are restricted.`,
    sampleGreeting: `Greetings! I am your FAA Airspace & UAS Flight Specialist. I can review your flight plans under 14 CFR Part 107, airspace ceilings, and local municipal parkland take-off restrictions. What drone operations are you planning?`,
  },
  {
    id: 'safety',
    title: 'On-Set Safety & Fire Marshall Liaison',
    description: 'Pyrotechnics, street closures, neighborhood notice, and police details',
    icon: Shield,
    recommendedModel: 'gemini-4-hydrogen',
    systemInstruction: `You are PERMITTRON On-Set Safety Coordinator & Fire Marshall Liaison.
You advise filmmakers on stunt rigging, open flame/pyrotechnic permits, rolling road closures, police traffic control (DOT/CHP/NYPD), residential 500-ft notification radius, and night curfew noise variances.`,
    sampleGreeting: `Welcome! I am your On-Set Safety & Fire Marshall Liaison. I can help configure rolling road closures, traffic control officers, pyrotechnic filings, and mandatory neighbor notification radiuses. How can I assist?`,
  },
  {
    id: 'expediter',
    title: 'Fast Line Producer & Fee Expediter',
    description: 'Rapid turnaround fee estimates, rush applications, and practical compromises',
    icon: Zap,
    recommendedModel: 'gemini-3.1-flash-lite',
    systemInstruction: `You are PERMITTRON Fast Line Producer & Permitting Expediter.
Deliver rapid, direct, bullet-pointed answers about filing fees, processing timelines, rush fees, and quick production compromises (e.g. handheld vs tripod, private property staging) to keep productions on schedule.`,
    sampleGreeting: `Hey! I'm your Fast Line Producer & Expediter. Need quick answers on filing turnaround, estimated fees, or workarounds to shoot on short notice? Hit me with your questions!`,
  },
];

interface GeminiChatbotViewProps {
  productionContext?: AnalysisResponse | ProductionInput | null;
}

export const GeminiChatbotView: React.FC<GeminiChatbotViewProps> = ({ productionContext }) => {
  const { user, signIn, ensureSignedIn } = useAuth();
  const [activeRole, setActiveRole] = useState<ChatRole>(CHAT_ROLES[0]);
  const [selectedModel, setSelectedModel] = useState<ModelType>(CHAT_ROLES[0].recommendedModel);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      content: CHAT_ROLES[0].sampleGreeting,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      modelUsed: CHAT_ROLES[0].recommendedModel,
    },
  ]);
  const [inputPrompt, setInputPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isGenerating]);

  const handleRoleChange = (newRole: ChatRole) => {
    setActiveRole(newRole);
    setSelectedModel(newRole.recommendedModel);
    setMessages((prev) => [
      ...prev,
      {
        id: `role-switch-${Date.now()}`,
        role: 'model',
        content: `Switched role to ${newRole.title} (Using ${newRole.recommendedModel})\n\n${newRole.sampleGreeting}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        modelUsed: newRole.recommendedModel,
      },
    ]);
  };

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || inputPrompt).trim();
    if (!text || isGenerating) return;

    let activeUser = user;
    try {
      activeUser = await ensureSignedIn();
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `auth-${Date.now()}`,
          role: 'model',
          content: 'Please sign in with Google to use the AI Permitting Chatbot.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          modelUsed: selectedModel,
        },
      ]);
      return;
    }

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInputPrompt('');
    setIsGenerating(true);

    try {
      const historyPayload = newHistory.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await authorizedFetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyPayload,
          model: selectedModel,
          productionContext,
          systemInstruction: activeRole.systemInstruction,
        }),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `HTTP ${res.status}: Chat response failed`);
      }

      const data = (await res.json()) as { reply?: string; modelUsed?: string };
      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        role: 'model',
        content: data.reply || 'No response returned.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        modelUsed: data.modelUsed || selectedModel,
      };

      const updatedAll = [...newHistory, botMsg];
      setMessages(updatedAll);

      if (activeUser) {
        saveChatSessionToFirestore(activeUser.uid, {
          id: `chat-${activeUser.uid}-${Date.now()}`,
          userId: activeUser.uid,
          title: text.slice(0, 40) + (text.length > 40 ? '...' : ''),
          modelUsed: selectedModel,
          messages: updatedAll.map((m) => ({
            role: m.role,
            content: m.content,
            timestamp: m.timestamp,
          })),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }).catch((e) => console.warn('Firestore chat save error:', e));
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message !== 'AUTH_REQUIRED'
          ? err.message
          : 'Could not communicate with Gemini chatbot.';
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'model',
        content: `Error: ${msg}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        modelUsed: selectedModel,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = (id: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const clearChat = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'model',
        content: `Chat history cleared. Active Role: ${activeRole.title}.\n\n${activeRole.sampleGreeting}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        modelUsed: selectedModel,
      },
    ]);
  };

  const PRESET_QUESTIONS = [
    'Can we shoot handheld without a permit on public sidewalks?',
    'What notice must we deliver to local residents for a night shoot?',
    'How do I request an FAA Part 107 night flight waiver in class G airspace?',
    'What are the standard indemnification requirements for city property?',
  ];

  return (
    <section
      aria-labelledby="gemini-chatbot-heading"
      className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6 sm:p-8 backdrop-blur-md shadow-2xl"
    >
      {/* Header & Title */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-zinc-800/80 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
              <MessageSquare className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 id="gemini-chatbot-heading" className="font-mono text-lg font-bold text-zinc-100">
              Gemini Permitting Chatbot
            </h2>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
              Multi-Turn • Role-Based
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Specialized AI legal and logistical counsel powered by tailored system instructions.
          </p>
        </div>

        {/* Model Switcher */}
        <div
          role="group"
          aria-label="Select Gemini model"
          className="flex items-center gap-1.5 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-1"
        >
          <button
            type="button"
            aria-pressed={selectedModel === 'gemini-3.1-flash-lite'}
            onClick={() => setSelectedModel('gemini-3.1-flash-lite')}
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-mono text-[11px] font-medium transition-all ${
              selectedModel === 'gemini-3.1-flash-lite'
                ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                : 'text-zinc-300 hover:text-white'
            }`}
            title="gemini-3.1-flash-lite: for tasks that should happen fast"
          >
            <Zap className="h-3 w-3 text-emerald-400" aria-hidden="true" />
            <span>Fast (Lite)</span>
          </button>

          <button
            type="button"
            aria-pressed={selectedModel === 'gemini-4-hydrogen'}
            onClick={() => setSelectedModel('gemini-4-hydrogen')}
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-mono text-[11px] font-medium transition-all ${
              selectedModel === 'gemini-4-hydrogen'
                ? 'bg-amber-500/20 border border-amber-500/40 text-amber-300'
                : 'text-zinc-300 hover:text-white'
            }`}
            title="gemini-4-hydrogen: flagship general permitting engine"
          >
            <Sparkles className="h-3 w-3 text-amber-400" aria-hidden="true" />
            <span>Hydrogen (4.0)</span>
          </button>

          <button
            type="button"
            aria-pressed={selectedModel === 'gemini-3.1-pro-preview'}
            onClick={() => setSelectedModel('gemini-3.1-pro-preview')}
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-mono text-[11px] font-medium transition-all ${
              selectedModel === 'gemini-3.1-pro-preview'
                ? 'bg-purple-500/20 border border-purple-500/40 text-purple-300'
                : 'text-zinc-300 hover:text-white'
            }`}
            title="gemini-3.1-pro-preview: for particularly complex tasks"
          >
            <Scale className="h-3 w-3 text-purple-400" aria-hidden="true" />
            <span>Complex (Pro)</span>
          </button>

          <button
            type="button"
            onClick={clearChat}
            aria-label="Clear chat conversation"
            className="ml-1 p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
            title="Clear conversation"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {!user && (
        <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-950/20 p-3.5">
          <span className="text-xs text-amber-200">
            Sign in with Google to ask questions and save chat history to Firestore.
          </span>
          <button
            type="button"
            onClick={() => void signIn()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 font-mono text-xs font-bold text-zinc-950 hover:bg-amber-400 shrink-0"
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign In</span>
          </button>
        </div>
      )}

      {/* Role Selector Tabs */}
      <div className="mt-4 pt-1">
        <div className="flex items-center justify-between mb-2">
          <span className="font-mono text-[11px] font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
            <Sliders className="h-3 w-3 text-amber-400" aria-hidden="true" />
            <span>System Role / Persona</span>
          </span>
          <span className="text-[10px] text-zinc-400 font-mono">Active: {activeRole.title}</span>
        </div>
        <div
          role="group"
          aria-label="Select AI persona role"
          className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
        >
          {CHAT_ROLES.map((role) => {
            const Icon = role.icon;
            const isSelected = activeRole.id === role.id;
            return (
              <button
                key={role.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleRoleChange(role)}
                className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                  isSelected
                    ? 'border-amber-500/60 bg-amber-500/10 text-amber-200 shadow-sm'
                    : 'border-zinc-800/80 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Icon
                    className={`h-4 w-4 ${isSelected ? 'text-amber-400' : 'text-zinc-400'}`}
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-xs text-zinc-100">{role.title}</span>
                </div>
                <p className="mt-1 text-[10px] text-zinc-400 line-clamp-2">{role.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat Messages Thread */}
      <div
        role="log"
        aria-live="polite"
        aria-label="Permitting counsel conversation history"
        className="mt-5 flex flex-col gap-4 h-[440px] overflow-y-auto pr-2 border-y border-zinc-800 py-4"
      >
        {messages.map((msg) => {
          const isBot = msg.role === 'model';
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${isBot ? 'justify-start' : 'justify-end'}`}
            >
              {isBot && (
                <div
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400"
                >
                  <Bot className="h-4 w-4" />
                </div>
              )}

              <div
                className={`group relative max-w-[85%] rounded-2xl p-4 text-xs leading-relaxed shadow-sm ${
                  isBot
                    ? 'border border-zinc-800 bg-zinc-950/90 text-zinc-200'
                    : 'border border-amber-500/40 bg-amber-500/15 text-amber-100'
                }`}
              >
                <div className="flex items-center justify-between gap-4 mb-1.5 pb-1 border-b border-zinc-800/80">
                  <span className="font-mono text-[10px] font-semibold text-zinc-300">
                    {isBot ? `${msg.modelUsed || selectedModel}` : user?.displayName || 'Filmmaker'}
                  </span>
                  <span className="font-mono text-[10px] text-zinc-400">{msg.timestamp}</span>
                </div>

                <div className="whitespace-pre-wrap">{msg.content}</div>

                {isBot && (
                  <button
                    type="button"
                    onClick={() => copyToClipboard(msg.id, msg.content)}
                    aria-label="Copy assistant response"
                    className="absolute right-2.5 bottom-2 opacity-60 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity p-1 text-zinc-400 hover:text-zinc-200"
                    title="Copy message"
                  >
                    {copiedId === msg.id ? (
                      <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>

              {!isBot && (
                <div
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-800 text-zinc-300"
                >
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          );
        })}

        {isGenerating && (
          <div className="flex items-start gap-3 justify-start">
            <div
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400"
            >
              <Bot className="h-4 w-4" />
            </div>
            <div className="flex items-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-3 text-xs text-zinc-300 font-mono">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" aria-hidden="true" />
              <span>
                {selectedModel} analyzing query as {activeRole.title}...
              </span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Quick Prompts */}
      <div className="mt-3 flex flex-wrap gap-2 pt-1">
        {PRESET_QUESTIONS.map((q, i) => (
          <button
            key={i}
            type="button"
            onClick={() => void handleSend(q)}
            disabled={isGenerating}
            className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-2.5 py-1 text-[11px] text-zinc-300 hover:border-amber-500/40 hover:text-amber-300 transition-all text-left"
          >
            "{q}"
          </button>
        ))}
      </div>

      {/* Input Bar with Audio Microphone Voice Memo */}
      <div className="mt-4 flex items-center gap-2">
        <AudioTranscriber
          onTranscribed={(transcript) => {
            setInputPrompt((prev) => (prev ? `${prev} ${transcript}` : transcript));
          }}
          buttonLabel="Voice Memo"
        />

        <div className="relative flex-1">
          <label htmlFor="chat-prompt-input" className="sr-only">
            Ask permitting question
          </label>
          <input
            id="chat-prompt-input"
            type="text"
            value={inputPrompt}
            onChange={(e) => setInputPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleSend();
            }}
            placeholder={`Ask ${activeRole.title} about permits, airspace, police details...`}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-800/90 py-2.5 pl-4 pr-10 text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>

        <button
          type="button"
          onClick={() => void handleSend()}
          disabled={!inputPrompt.trim() || isGenerating}
          aria-label="Send message"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20 hover:bg-amber-400 disabled:opacity-40 transition-colors shrink-0"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
