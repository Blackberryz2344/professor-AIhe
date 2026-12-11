/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Mic, 
  MicOff, 
  MessageSquare, 
  ChevronLeft, 
  Sparkles, 
  GraduationCap,
  Volume2,
  CheckCircle2,
  AlertCircle,
  Globe,
  Trophy,
  BarChart3,
  Settings,
  ArrowRight,
  AudioWaveform,
  Briefcase,
  RotateCcw,
  HelpCircle
} from 'lucide-react';
import {
  LESSONS,
  Lesson,
  LANGUAGES,
  Level,
  PracticeMode,
  PRONUNCIATION_GUIDES,
  UserProgress,
} from './constants';
import { useAudioProcessor } from './hooks/useAudioProcessor';
import { cn } from './lib/utils';

const STORAGE_KEY = 'linguist_ai_progress';

interface TranscriptItem {
  id: number;
  role: 'user' | 'model';
  text: string;
  translation?: string;
}

type CategoryFilter = 'Todos' | 'Trabalho' | 'Pronúncia' | 'Cotidiano';

export default function App() {
  const [showSetup, setShowSetup] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('Todos');
  const [progress, setProgress] = useState<UserProgress>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          selectedLanguage: LANGUAGES.includes(parsed.selectedLanguage) ? parsed.selectedLanguage : 'Inglês',
          level: (['Iniciante', 'Intermediário', 'Avançado'] as Level[]).includes(parsed.level) ? parsed.level : 'Iniciante',
          practiceMode: parsed.practiceMode === 'pronunciation' ? 'pronunciation' : 'conversation',
          completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
          totalConversations: typeof parsed.totalConversations === 'number' ? parsed.totalConversations : 0,
          lastPerformanceScore: typeof parsed.lastPerformanceScore === 'number' ? parsed.lastPerformanceScore : 0,
        };
      }
    } catch {
      // Fallback to defaults if localStorage data is malformed
    }
    return {
      selectedLanguage: 'Inglês',
      level: 'Iniciante',
      practiceMode: 'conversation',
      completedLessons: [],
      totalConversations: 0,
      lastPerformanceScore: 0
    };
  });

  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [transcripts, setTranscripts] = useState<TranscriptItem[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const { isRecording, startRecording, stopRecording, playAudioChunk, resetPlayback } = useAudioProcessor();
  const wsRef = useRef<WebSocket | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nextTurnIdRef = useRef(0);
  const currentTurnRef = useRef<{ id: number; role: 'user' | 'model'; text: string } | null>(null);
  const translatedTurnsRef = useRef<Set<number>>(new Set());
  const userTranslateTimerRef = useRef<number | null>(null);

  const activePracticeMode: PracticeMode = progress.practiceMode ?? 'conversation';
  const pronunciationGuide = PRONUNCIATION_GUIDES[progress.selectedLanguage];

  const translateText = async (text: string, fromLang: string, toLang: string = 'Português') => {
    try {
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, fromLang, toLang }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        console.error('Translation API error:', errData.error || response.statusText);
        return null;
      }

      const data = await response.json();
      return typeof data.translation === 'string' ? data.translation : null;
    } catch (err) {
      console.error('Translation error:', err);
      return null;
    }
  };

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  }, [progress]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcripts]);

  useEffect(() => {
    return () => {
      if (userTranslateTimerRef.current !== null) {
        window.clearTimeout(userTranslateTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      stopRecording();
      resetPlayback();
    };
  }, [stopRecording, resetPlayback]);

  const filteredLessons = useMemo(() => {
    return LESSONS.filter((l) => {
      if (l.level !== progress.level) return false;
      if (categoryFilter === 'Todos') return true;
      return l.category === categoryFilter;
    });
  }, [progress.level, categoryFilter]);

  const sendPracticeAction = (action: 'next_phrase' | 'repeat_slower' | 'pronunciation_tip') => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'action', action }));
    }
  };

  const connectToTeacher = async (lesson: Lesson) => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (userTranslateTimerRef.current !== null) {
      window.clearTimeout(userTranslateTimerRef.current);
      userTranslateTimerRef.current = null;
    }

    setIsConnecting(true);
    setError(null);
    setTranscripts([]);
    currentTurnRef.current = null;
    translatedTurnsRef.current.clear();
    resetPlayback();

    const languageForSession = progress.selectedLanguage;
    const modeForSession: PracticeMode =
      lesson.category === 'Pronúncia' ? 'pronunciation' : activePracticeMode;

    const finalizeAndTranslateTurn = (turn: { id: number; role: 'user' | 'model'; text: string } | null) => {
      if (!turn) return;
      const trimmed = turn.text.trim();
      if (!trimmed || translatedTurnsRef.current.has(turn.id)) return;
      translatedTurnsRef.current.add(turn.id);

      void translateText(trimmed, languageForSession).then((translation) => {
        if (!translation) return;
        setTranscripts((prev) =>
          prev.map((item) => (item.id === turn.id ? { ...item, translation } : item))
        );
      });
    };

    const appendTranscriptChunk = (role: 'user' | 'model', chunk: string) => {
      if (!chunk) return;

      if (userTranslateTimerRef.current !== null) {
        window.clearTimeout(userTranslateTimerRef.current);
        userTranslateTimerRef.current = null;
      }

      if (currentTurnRef.current && currentTurnRef.current.role === role) {
        const updatedText = currentTurnRef.current.text + chunk;
        const turnId = currentTurnRef.current.id;
        currentTurnRef.current.text = updatedText;

        setTranscripts((prev) =>
          prev.map((item) => (item.id === turnId ? { ...item, text: updatedText } : item))
        );
      } else {
        if (currentTurnRef.current) {
          finalizeAndTranslateTurn(currentTurnRef.current);
        }
        const id = ++nextTurnIdRef.current;
        const newTurn = { id, role, text: chunk };
        currentTurnRef.current = newTurn;
        setTranscripts((prev) => [...prev, { id, role, text: chunk }]);
      }

      if (role === 'user') {
        const activeUserTurn = currentTurnRef.current;
        userTranslateTimerRef.current = window.setTimeout(() => {
          if (currentTurnRef.current?.id === activeUserTurn?.id) {
            finalizeAndTranslateTurn(activeUserTurn);
          }
        }, 1200);
      }
    };

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live`);
      wsRef.current = ws;

      let receivedError = false;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'start',
            lessonId: lesson.id,
            language: progress.selectedLanguage,
            level: progress.level,
            practiceMode: modeForSession,
          })
        );
      };

      ws.onmessage = (event) => {
        let message: {
          type?: string;
          data?: string;
          text?: string;
          message?: string;
        };

        try {
          message = JSON.parse(event.data);
        } catch {
          return;
        }

        switch (message.type) {
          case 'ready':
            setIsConnected(true);
            setIsConnecting(false);
            void startRecording((base64Data) => {
              if (wsRef.current?.readyState === WebSocket.OPEN) {
                wsRef.current.send(
                  JSON.stringify({ type: 'audio', data: base64Data })
                );
              }
            });
            break;

          case 'audio':
            if (message.data) {
              playAudioChunk(message.data);
            }
            break;

          case 'outputTranscription':
            if (message.text) {
              appendTranscriptChunk('model', message.text);
            }
            break;

          case 'inputTranscription':
            if (message.text) {
              appendTranscriptChunk('user', message.text);
            }
            break;

          case 'interrupted':
            resetPlayback();
            if (currentTurnRef.current) {
              finalizeAndTranslateTurn(currentTurnRef.current);
              currentTurnRef.current = null;
            }
            break;

          case 'turnComplete':
            if (currentTurnRef.current) {
              finalizeAndTranslateTurn(currentTurnRef.current);
              currentTurnRef.current = null;
            }
            break;

          case 'error':
            receivedError = true;
            setError(message.message || 'Erro na conexão. Tente novamente.');
            setIsConnecting(false);
            setIsConnected(false);
            stopRecording();
            break;

          case 'closed':
            if (currentTurnRef.current) {
              finalizeAndTranslateTurn(currentTurnRef.current);
              currentTurnRef.current = null;
            }
            setIsConnected(false);
            setIsConnecting(false);
            stopRecording();
            break;
        }
      };

      ws.onerror = () => {
        receivedError = true;
        setError('Erro na conexão. Tente novamente.');
        setIsConnecting(false);
        setIsConnected(false);
        stopRecording();
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (currentTurnRef.current) {
          finalizeAndTranslateTurn(currentTurnRef.current);
          currentTurnRef.current = null;
        }
        setIsConnected(false);
        setIsConnecting((connecting) => {
          if (connecting && !receivedError) {
            setError('Não foi possível iniciar a aula.');
          }
          return false;
        });
        stopRecording();
      };
    } catch (err) {
      console.error('Failed to connect:', err);
      setError('Não foi possível iniciar a aula.');
      setIsConnecting(false);
    }
  };

  const disconnect = () => {
    if (userTranslateTimerRef.current !== null) {
      window.clearTimeout(userTranslateTimerRef.current);
      userTranslateTimerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    stopRecording();
    resetPlayback();
    setIsConnected(false);
    setIsConnecting(false);
    
    // Update progress when leaving a lesson
    if (selectedLesson && transcripts.length > 4) {
      setProgress(prev => ({
        ...prev,
        totalConversations: prev.totalConversations + 1,
        completedLessons: prev.completedLessons.includes(selectedLesson.id) 
          ? prev.completedLessons 
          : [...prev.completedLessons, selectedLesson.id]
      }));
    }
    
    setSelectedLesson(null);
  };

  const handleSetupComplete = () => {
    setShowSetup(false);
  };

  const isPronunciationActive =
    activePracticeMode === 'pronunciation' || selectedLesson?.category === 'Pronúncia';

  return (
    <div className="min-h-screen bg-black text-zinc-100 font-sans selection:bg-blue-600/30 selection:text-white">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-black/85 backdrop-blur-md border-b border-white/10 px-6 py-4 flex items-center justify-between">
        <div
          className="flex items-center gap-3 cursor-pointer"
          onClick={() => !isConnected && !isConnecting && setShowSetup(true)}
        >
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-950/80">
            <GraduationCap size={24} />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight text-white">LinguistAI</h1>
            <p className="text-[10px] uppercase tracking-widest text-blue-400 font-bold">
              {progress.selectedLanguage} • {progress.level} •{' '}
              {activePracticeMode === 'pronunciation' ? 'Modo Pronúncia' : 'Conversação'}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          {isConnected ? (
            <button 
              onClick={disconnect}
              className="text-sm font-medium text-zinc-400 hover:text-red-400 transition-colors flex items-center gap-1"
            >
              <ChevronLeft size={16} />
              Encerrar Aula
            </button>
          ) : selectedLesson ? (
            <button 
              onClick={() => setSelectedLesson(null)}
              className="text-sm font-medium text-zinc-400 hover:text-blue-400 transition-colors flex items-center gap-1"
            >
              <ChevronLeft size={16} />
              Voltar às Aulas
            </button>
          ) : (
            <button 
              onClick={() => setShowSetup(true)}
              aria-label="Configurações do perfil"
              className="p-2 text-zinc-400 hover:text-blue-400 transition-colors"
            >
              <Settings size={20} />
            </button>
          )}
        </div>
      </header>

      <main className="pt-24 pb-12 px-6 max-w-5xl mx-auto">
        <AnimatePresence mode="wait">
          {showSetup ? (
            <motion.div 
              key="setup"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-2xl mx-auto space-y-10"
            >
              <div className="text-center space-y-3">
                <h2 className="text-4xl font-serif italic text-white">Configure seu Perfil</h2>
                <p className="text-zinc-400">Escolha o idioma, seu nível e como deseja treinar com a Sofia.</p>
              </div>

              <div className="bg-zinc-950 p-8 rounded-[32px] border border-white/10 shadow-2xl space-y-8">
                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-xs font-bold text-zinc-400 uppercase tracking-widest">
                    <Globe size={16} className="text-blue-400" /> Idioma de Estudo
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {LANGUAGES.map(lang => (
                      <button
                        key={lang}
                        onClick={() => setProgress(prev => ({ ...prev, selectedLanguage: lang }))}
                        className={cn(
                          "py-3 px-4 rounded-2xl text-sm font-semibold transition-all border",
                          progress.selectedLanguage === lang 
                            ? "bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-950/70" 
                            : "bg-zinc-900 text-zinc-300 border-white/5 hover:border-blue-500/40 hover:text-white"
                        )}
                      >
                        {lang}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-xs font-bold text-zinc-400 uppercase tracking-widest">
                    <BarChart3 size={16} className="text-blue-400" /> Nível de Proficiência
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(['Iniciante', 'Intermediário', 'Avançado'] as Level[]).map(lvl => (
                      <button
                        key={lvl}
                        onClick={() => setProgress(prev => ({ ...prev, level: lvl }))}
                        className={cn(
                          "py-3 px-4 rounded-2xl text-sm font-semibold transition-all border",
                          progress.level === lvl 
                            ? "bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-950/70" 
                            : "bg-zinc-900 text-zinc-300 border-white/5 hover:border-blue-500/40 hover:text-white"
                        )}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-xs font-bold text-zinc-400 uppercase tracking-widest">
                    <AudioWaveform size={16} className="text-blue-400" /> Modo de Prática Padrão
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      onClick={() => setProgress(prev => ({ ...prev, practiceMode: 'conversation' }))}
                      className={cn(
                        "p-4 rounded-2xl text-left transition-all border space-y-1",
                        activePracticeMode === 'conversation'
                          ? "bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-950/70"
                          : "bg-zinc-900 text-zinc-300 border-white/5 hover:border-blue-500/40 hover:text-white"
                      )}
                    >
                      <div className="font-semibold text-sm flex items-center gap-2">
                        <MessageSquare size={16} /> Conversação Guiada
                      </div>
                      <p className={cn(
                        "text-xs",
                        activePracticeMode === 'conversation' ? "text-blue-100" : "text-zinc-400"
                      )}>
                        Diálogos naturais com correções de fala e gramática.
                      </p>
                    </button>

                    <button
                      onClick={() => setProgress(prev => ({ ...prev, practiceMode: 'pronunciation' }))}
                      className={cn(
                        "p-4 rounded-2xl text-left transition-all border space-y-1",
                        activePracticeMode === 'pronunciation'
                          ? "bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-950/70"
                          : "bg-zinc-900 text-zinc-300 border-white/5 hover:border-blue-500/40 hover:text-white"
                      )}
                    >
                      <div className="font-semibold text-sm flex items-center gap-2">
                        <AudioWaveform size={16} /> Modo Pronúncia
                      </div>
                      <p className={cn(
                        "text-xs",
                        activePracticeMode === 'pronunciation' ? "text-blue-100" : "text-zinc-400"
                      )}>
                        Treino fonético frase a frase com análise da pronúncia.
                      </p>
                    </button>
                  </div>
                </div>

                <button
                  onClick={handleSetupComplete}
                  className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-500 transition-all shadow-lg shadow-blue-950/60 flex items-center justify-center gap-2 group"
                >
                  Salvar e Continuar <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            </motion.div>
          ) : !selectedLesson ? (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-10"
            >
              {/* Progress Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-zinc-950 p-6 rounded-3xl border border-white/10 flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-500/15 text-blue-400 rounded-2xl flex items-center justify-center">
                    <Trophy size={24} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Lições</p>
                    <p className="text-xl font-bold text-white">{progress.completedLessons.length}</p>
                  </div>
                </div>
                <div className="bg-zinc-950 p-6 rounded-3xl border border-white/10 flex items-center gap-4">
                  <div className="w-12 h-12 bg-indigo-500/15 text-indigo-400 rounded-2xl flex items-center justify-center">
                    <MessageSquare size={24} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Conversas</p>
                    <p className="text-xl font-bold text-white">{progress.totalConversations}</p>
                  </div>
                </div>
                <div className="bg-zinc-950 p-6 rounded-3xl border border-white/10 flex items-center gap-4">
                  <div className="w-12 h-12 bg-sky-500/15 text-sky-400 rounded-2xl flex items-center justify-center">
                    <BarChart3 size={24} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Nível</p>
                    <p className="text-xl font-bold text-white">{progress.level}</p>
                  </div>
                </div>
              </div>

              <div className="text-center space-y-4">
                <h2 className="text-4xl md:text-5xl font-serif italic text-white">
                  Aulas para {progress.level}s
                </h2>
                <p className="text-zinc-400 max-w-xl mx-auto">
                  Pratique seu {progress.selectedLanguage} em situações do dia a dia, diálogos no trabalho e treinos de pronúncia.
                </p>
              </div>

              {/* Controls Bar: Category Filters + Practice Mode Toggle */}
              <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-zinc-950 p-3 rounded-2xl border border-white/10">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {(['Todos', 'Trabalho', 'Pronúncia', 'Cotidiano'] as CategoryFilter[]).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setCategoryFilter(cat)}
                      className={cn(
                        "px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 border",
                        categoryFilter === cat
                          ? "bg-blue-600 text-white border-blue-500 shadow-sm"
                          : "bg-zinc-900 text-zinc-400 border-white/5 hover:text-white hover:border-white/15"
                      )}
                    >
                      {cat === 'Trabalho' && <Briefcase size={13} />}
                      {cat === 'Pronúncia' && <AudioWaveform size={13} />}
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 bg-zinc-900 p-1 rounded-xl border border-white/5">
                  <button
                    onClick={() => setProgress(prev => ({ ...prev, practiceMode: 'conversation' }))}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5",
                      activePracticeMode === 'conversation'
                        ? "bg-blue-600 text-white"
                        : "text-zinc-400 hover:text-white"
                    )}
                  >
                    <MessageSquare size={13} /> Conversação
                  </button>
                  <button
                    onClick={() => setProgress(prev => ({ ...prev, practiceMode: 'pronunciation' }))}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5",
                      activePracticeMode === 'pronunciation'
                        ? "bg-blue-600 text-white"
                        : "text-zinc-400 hover:text-white"
                    )}
                  >
                    <AudioWaveform size={13} /> Modo Pronúncia
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredLessons.map((lesson) => (
                  <motion.button
                    key={lesson.id}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      setError(null);
                      setTranscripts([]);
                      setSelectedLesson(lesson);
                    }}
                    className="group relative bg-zinc-950 p-8 rounded-[32px] border border-white/10 hover:border-blue-500/40 hover:shadow-xl hover:shadow-blue-950/40 transition-all text-left overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 p-6 opacity-15 group-hover:opacity-30 transition-opacity">
                      <span className="text-6xl">{lesson.icon}</span>
                    </div>
                    
                    <div className="relative z-10 space-y-4">
                      <div className="flex flex-wrap items-center gap-2">
                        {progress.completedLessons.includes(lesson.id) && (
                          <span className="px-3 py-1 bg-blue-500/20 text-blue-300 text-[10px] font-bold uppercase tracking-wider rounded-full flex items-center gap-1">
                            <CheckCircle2 size={10} /> Concluída
                          </span>
                        )}
                        <span className={cn(
                          "px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border",
                          lesson.category === 'Trabalho'
                            ? "bg-indigo-500/15 text-indigo-300 border-indigo-500/25"
                            : lesson.category === 'Pronúncia'
                            ? "bg-blue-500/15 text-blue-300 border-blue-500/25"
                            : "bg-zinc-900 text-zinc-400 border-white/10"
                        )}>
                          {lesson.topic}
                        </span>
                      </div>
                      
                      <div>
                        <h3 className="text-2xl font-bold text-white mb-2">{lesson.title}</h3>
                        <p className="text-zinc-400 text-sm leading-relaxed">{lesson.description}</p>
                      </div>

                      <div className="pt-4 flex items-center text-blue-400 font-semibold text-sm gap-2">
                        {lesson.category === 'Pronúncia' || activePracticeMode === 'pronunciation'
                          ? 'Treinar Pronúncia'
                          : 'Começar Aula'}{' '}
                        <Sparkles size={16} />
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="classroom"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-8 min-h-[calc(100vh-12rem)]"
            >
              {/* Sidebar / Info */}
              <div className="lg:col-span-1 space-y-5">
                <div className="bg-zinc-950 p-6 rounded-3xl border border-white/10 space-y-5">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 bg-blue-500/15 border border-blue-500/20 rounded-2xl flex items-center justify-center text-3xl shrink-0">
                      {selectedLesson.icon}
                    </div>
                    <div>
                      <h3 className="font-bold text-xl text-white">{selectedLesson.title}</h3>
                      <p className="text-xs text-blue-400 font-bold uppercase tracking-tighter">
                        Sofia está pronta
                      </p>
                    </div>
                  </div>
                  
                  <div className="space-y-3 pt-4 border-t border-white/10">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 text-blue-400"><Globe size={16} /></div>
                      <p className="text-sm text-zinc-300">Praticando: <strong className="text-white">{progress.selectedLanguage}</strong></p>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 text-blue-400"><BarChart3 size={16} /></div>
                      <p className="text-sm text-zinc-300">Nível: <strong className="text-white">{progress.level}</strong></p>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 text-blue-400"><AudioWaveform size={16} /></div>
                      <p className="text-sm text-zinc-300">
                        Modo:{' '}
                        <strong className="text-white">
                          {isPronunciationActive ? 'Treino de Pronúncia' : 'Conversação'}
                        </strong>
                      </p>
                    </div>
                  </div>

                  {!isConnected && !isConnecting && selectedLesson.category !== 'Pronúncia' && (
                    <div className="pt-2 border-t border-white/10">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 mb-2">
                        Alternar Modo da Aula
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => setProgress(prev => ({ ...prev, practiceMode: 'conversation' }))}
                          className={cn(
                            "py-2 px-3 rounded-xl text-xs font-semibold transition-all border",
                            activePracticeMode === 'conversation'
                              ? "bg-blue-600 text-white border-blue-500"
                              : "bg-zinc-900 text-zinc-400 border-white/5 hover:text-white"
                          )}
                        >
                          Conversação
                        </button>
                        <button
                          onClick={() => setProgress(prev => ({ ...prev, practiceMode: 'pronunciation' }))}
                          className={cn(
                            "py-2 px-3 rounded-xl text-xs font-semibold transition-all border",
                            activePracticeMode === 'pronunciation'
                              ? "bg-blue-600 text-white border-blue-500"
                              : "bg-zinc-900 text-zinc-400 border-white/5 hover:text-white"
                          )}
                        >
                          Pronúncia
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Pronunciation Guide Card */}
                <div className="bg-zinc-950 p-5 rounded-3xl border border-blue-500/20 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-400">
                    <AudioWaveform size={15} /> Foco de Pronúncia ({progress.selectedLanguage})
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    {pronunciationGuide.focus}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {pronunciationGuide.sampleSounds.map((sample) => (
                      <span
                        key={sample}
                        className="px-2.5 py-1 bg-zinc-900 border border-white/10 rounded-lg text-[11px] text-zinc-200 font-medium"
                      >
                        {sample}
                      </span>
                    ))}
                  </div>
                </div>

                {!isConnected && !isConnecting && (
                  <button
                    onClick={() => connectToTeacher(selectedLesson)}
                    className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold shadow-lg shadow-blue-950/70 hover:bg-blue-500 transition-all flex items-center justify-center gap-2"
                  >
                    {isPronunciationActive ? 'Iniciar Treino de Pronúncia' : 'Iniciar Conversa'}{' '}
                    <Volume2 size={20} />
                  </button>
                )}

                {isConnecting && (
                  <div className="w-full py-4 bg-zinc-900 text-zinc-300 border border-white/10 rounded-2xl font-bold flex items-center justify-center gap-3">
                    <div className="w-5 h-5 border-2 border-zinc-700 border-t-blue-500 rounded-full animate-spin" />
                    Conectando...
                  </div>
                )}

                {isConnected && (
                  <div className="grid grid-cols-1 gap-2">
                    <button
                      onClick={() => sendPracticeAction('next_phrase')}
                      className="w-full py-3 px-4 bg-zinc-900 hover:bg-zinc-800 text-zinc-100 border border-white/10 rounded-2xl text-xs font-semibold transition-all flex items-center justify-center gap-2"
                    >
                      <Sparkles size={15} className="text-blue-400" />
                      Pedir Nova Frase para Pronúncia
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => sendPracticeAction('repeat_slower')}
                        className="py-2.5 px-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-white/10 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw size={14} className="text-blue-400" />
                        Mais Devagar
                      </button>
                      <button
                        onClick={() => sendPracticeAction('pronunciation_tip')}
                        className="py-2.5 px-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-white/10 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5"
                      >
                        <HelpCircle size={14} className="text-blue-400" />
                        Dica Fonética
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="p-4 bg-red-950/60 border border-red-500/30 rounded-2xl flex items-start gap-3 text-red-300 text-sm">
                    <AlertCircle size={18} className="shrink-0 mt-0.5 text-red-400" />
                    <p>{error}</p>
                  </div>
                )}
              </div>

              {/* Chat / Interaction Area */}
              <div className="lg:col-span-2 flex flex-col bg-zinc-950 rounded-3xl border border-white/10 overflow-hidden relative h-[calc(100vh-12rem)]">
                {/* Visualizer */}
                <div className="h-28 bg-zinc-900/70 flex items-center justify-center border-b border-white/10 shrink-0">
                  <div className="flex items-end gap-1.5 h-8">
                    {[...Array(12)].map((_, i) => (
                      <motion.div
                        key={i}
                        animate={isConnected && isRecording ? {
                          height: [8, Math.random() * 32 + 8, 8]
                        } : { height: 8 }}
                        transition={{
                          repeat: Infinity,
                          duration: 0.5 + Math.random() * 0.5,
                          ease: "easeInOut"
                        }}
                        className="w-1.5 bg-blue-500 rounded-full"
                      />
                    ))}
                  </div>
                </div>

                {/* Transcripts */}
                <div 
                  ref={scrollRef}
                  className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth"
                >
                  {transcripts.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center space-y-4 text-zinc-500">
                      <MessageSquare size={48} className="opacity-50" />
                      <p className="text-sm font-medium">
                        A transcrição e a tradução aparecerão aqui.
                      </p>
                    </div>
                  ) : (
                    transcripts.map((t) => (
                      <motion.div 
                        key={t.id}
                        initial={{ opacity: 0, x: t.role === 'user' ? 10 : -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className={cn(
                          "flex flex-col max-w-[85%]",
                          t.role === 'user' ? "ml-auto items-end" : "mr-auto items-start"
                        )}
                      >
                        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">
                          {t.role === 'user' ? 'Você' : 'Sofia'}
                        </span>
                        <div className={cn(
                          "px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-sm",
                          t.role === 'user' 
                            ? "bg-blue-600 text-white rounded-tr-none" 
                            : "bg-zinc-900 text-zinc-100 border border-white/10 rounded-tl-none"
                        )}>
                          <p className="font-medium">{t.text}</p>
                          {t.translation && (
                            <p className={cn(
                              "mt-1.5 pt-1.5 border-t text-[11px] italic",
                              t.role === 'user'
                                ? "border-white/20 text-blue-100"
                                : "border-white/10 text-zinc-400"
                            )}>
                              {t.translation}
                            </p>
                          )}
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>

                {/* Controls */}
                <div className="p-6 bg-zinc-900/50 border-t border-white/10 flex items-center justify-center shrink-0">
                  <div className="flex items-center gap-6">
                    <button
                      disabled={!isConnected}
                      className={cn(
                        "w-16 h-16 rounded-full flex items-center justify-center transition-all shadow-xl",
                        !isConnected ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" : 
                        isRecording ? "bg-red-500 text-white shadow-red-950/70" : "bg-blue-600 text-white shadow-blue-950/70"
                      )}
                    >
                      {isRecording ? <Mic size={28} /> : <MicOff size={28} />}
                    </button>
                    
                    <div className="text-center">
                      <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">Status</p>
                      <p className={cn(
                        "text-sm font-bold",
                        isConnected ? "text-blue-400" : "text-zinc-500"
                      )}>
                        {isConnected ? "Ouvindo..." : "Desconectado"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer Decoration */}
      <footer className="fixed bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-blue-600" />
    </div>
  );
}
