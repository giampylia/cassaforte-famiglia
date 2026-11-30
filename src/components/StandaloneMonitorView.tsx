import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Volume2, VolumeX, Maximize2, Minimize2, Sparkles } from 'lucide-react';
import { VideoNotice } from '../data/initialData';
import { QueueState } from '../context/AppContext';
import { unlockAudioEngine } from './EliminacodeView';

/**
 * Ottimizza gli URL Google Drive (lh3.googleusercontent.com/d/<ID>) limitando la larghezza a 1600px (Full HD nitido).
 * Evita di decodificare immagini 5000x3500px (~70MB RAM RGBA ciascuna) che causano il crash "Memoria insufficiente" su TV/Safari.
 */
export function optimizeMonitorImageUrl(rawUrl?: string, useRawFallback = false): string {
  const clean = String(rawUrl || '').trim();
  if (!clean || useRawFallback) return clean;
  if (
    clean.startsWith('https://lh3.googleusercontent.com/d/') &&
    !/=[ws]\d+/i.test(clean) &&
    !clean.includes('?')
  ) {
    return `${clean}=w1600`;
  }
  return clean;
}

// Chime audio leggero condiviso per il Monitor autonomo
let monitorAudioCtx: AudioContext | null = null;
let monitorWavUrl: string | null = null;
let lastMonitorPlayedNum = -1;
let lastMonitorPlayedTs = 0;
let monitorSpeechTimer: any = null;

function getMonitorChimeUrl(): string {
  if (monitorWavUrl) return monitorWavUrl;
  const sampleRate = 22050; // Dimezza l'uso memoria mantenendo timbro cristallino
  const durationSec = 1.1;
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    let sample = 0;
    if (t < 0.55) {
      const env1 = Math.exp(-t * 5.2);
      sample +=
        env1 *
        (0.65 * Math.sin(2 * Math.PI * 659.25 * t) +
          0.25 * Math.sin(2 * Math.PI * 1318.5 * t));
    }
    if (t >= 0.32) {
      const t2 = t - 0.32;
      const env2 = Math.exp(-t2 * 3.8);
      sample +=
        env2 *
        (0.7 * Math.sin(2 * Math.PI * 523.25 * t2) +
          0.22 * Math.sin(2 * Math.PI * 1046.5 * t2));
    }
    const clamped = Math.max(-1, Math.min(1, sample * 0.92));
    view.setInt16(44 + i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }

  monitorWavUrl = URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
  return monitorWavUrl;
}

function playMonitorCallChime(number: number, name: string, voiceActive: boolean, force = false) {
  const now = Date.now();
  if (!force && number === lastMonitorPlayedNum && now - lastMonitorPlayedTs < 8000) return;
  lastMonitorPlayedNum = number;
  lastMonitorPlayedTs = now;

  try {
    const audio = new Audio(getMonitorChimeUrl());
    audio.volume = 1.0;
    audio.play().catch(() => {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        if (!monitorAudioCtx) monitorAudioCtx = new AudioCtx();
        if (monitorAudioCtx.state === 'suspended') monitorAudioCtx.resume().catch(() => {});
        const t0 = monitorAudioCtx.currentTime;
        const osc = monitorAudioCtx.createOscillator();
        const gain = monitorAudioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(659.25, t0);
        osc.frequency.setValueAtTime(523.25, t0 + 0.32);
        gain.gain.setValueAtTime(0.65, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 1.05);
        osc.connect(gain);
        gain.connect(monitorAudioCtx.destination);
        osc.start(t0);
        osc.stop(t0 + 1.05);
      } catch {}
    });
  } catch {}

  if (voiceActive && 'speechSynthesis' in window) {
    try {
      if (monitorSpeechTimer) clearTimeout(monitorSpeechTimer);
      window.speechSynthesis.cancel();
      monitorSpeechTimer = setTimeout(() => {
        monitorSpeechTimer = null;
        const cleanSpokenName =
          !name || name.trim() === '' || /socio\s+sconosciuto/i.test(name)
            ? 'Socio sconosciuto'
            : name.trim();
        const utter = new SpeechSynthesisUtterance(`Turno numero ${number}, ${cleanSpokenName}`);
        utter.lang = 'it-IT';
        utter.volume = 1.0;
        utter.rate = 0.95;
        const voices = window.speechSynthesis.getVoices?.() || [];
        const itVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('it'));
        if (itVoice) utter.voice = itVoice;
        window.speechSynthesis.speak(utter);
      }, 650);
    } catch {}
  }
}

const DEFAULT_MONITOR_QUEUE: QueueState = {
  title: "Università della Terza Età — Quartu Sant'Elena",
  currentNumber: 0,
  items: [],
  callPulse: 0,
  updatedAt: 0,
  pdfFileName: '',
  standbyMode: 'closed',
  standbyMessage: 'SPORTELLO CHIUSO — NON OPERATIVO',
};

export const StandaloneMonitorView: React.FC = () => {
  const [queueState, setQueueState] = useState<QueueState>(DEFAULT_MONITOR_QUEUE);
  const [videoNotices, setVideoNotices] = useState<VideoNotice[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [flashActive, setFlashActive] = useState<boolean>(false);

  const [currentSlideIndex, setCurrentSlideIndex] = useState<number>(0);
  const [slideOpacity, setSlideOpacity] = useState<number>(1);
  const [rawFallbackIds, setRawFallbackIds] = useState<Record<string, boolean>>({});
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const monitorContainerRef = useRef<HTMLDivElement | null>(null);
  const queueUpdatedAtRef = useRef<number>(0);
  const noticesUpdatedAtRef = useRef<number>(0);
  const lastPlayedPulseRef = useRef<number>(0);
  const hasHydratedPulseRef = useRef<boolean>(false);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const lastMonitorEtagRef = useRef<string>('');
  const preloaderRef = useRef<HTMLImageElement | null>(null);

  // Disattiva qualsiasi Service Worker attivo sulla pagina /monitor per azzerare l'uso RAM di CacheStorage su Smart TV / Safari
  useEffect(() => {
    document.body.style.backgroundColor = '#064e3b';
    document.documentElement.style.backgroundColor = '#064e3b';
    document.body.style.margin = '0px';
    document.body.style.overflow = 'hidden';

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => {
          regs.forEach((r) => r.unregister().catch(() => {}));
        })
        .catch(() => {});
    }
  }, []);

  // Sincronizzazione ultra-leggera (< 2 KB) dedicata esclusivamente al Monitor TV
  useEffect(() => {
    let isCancelled = false;

    const applyMonitorPayload = (data: {
      queueState?: QueueState | null;
      videoNotices?: VideoNotice[] | null;
      videoNoticesUpdatedAt?: number;
    }) => {
      if (isCancelled || !data) return;

      if (data.queueState) {
        const incomingQ = data.queueState;
        const incomingTs = Number(incomingQ.updatedAt || 0);
        if (incomingTs >= queueUpdatedAtRef.current || queueUpdatedAtRef.current === 0) {
          queueUpdatedAtRef.current = incomingTs;
          setQueueState(incomingQ);

          const pulse = Number(incomingQ.callPulse || 0);
          if (!hasHydratedPulseRef.current) {
            hasHydratedPulseRef.current = true;
            lastPlayedPulseRef.current = pulse;
          } else if (pulse > 0 && pulse !== lastPlayedPulseRef.current) {
            lastPlayedPulseRef.current = pulse;
            const isStby =
              incomingQ.currentNumber <= 0 ||
              (Boolean(incomingQ.standbyMode) && incomingQ.standbyMode !== 'none');
            if (!isStby && incomingQ.currentNumber > 0) {
              setFlashActive(true);
              setTimeout(() => setFlashActive(false), 1400);
              if (soundEnabledRef.current) {
                const found = (incomingQ.items || []).find(
                  (it) => it.number === incomingQ.currentNumber
                );
                playMonitorCallChime(incomingQ.currentNumber, found?.name || '', true, true);
              }
            }
          }
        }
      }

      if (Array.isArray(data.videoNotices)) {
        const incomingVnTs = Number(data.videoNoticesUpdatedAt || 0);
        if (incomingVnTs >= noticesUpdatedAtRef.current || noticesUpdatedAtRef.current === 0) {
          noticesUpdatedAtRef.current = incomingVnTs;
          // Conserva in RAM SOLO gli avvisi attivi, scartando eventuali vecchi blob pesanti disattivati
          const onlyActive = data.videoNotices.filter((n) => n && n.isActive !== false);
          setVideoNotices((prev) => {
            const prevSig = prev
              .map((x) => `${x.id}:${x.durationSec}:${x.orderIndex}:${x.isActive}:${x.startDate}:${x.endDate}:${x.tickerText}:${x.imageUrl?.length || 0}`)
              .join('|');
            const nextSig = onlyActive
              .map((x) => `${x.id}:${x.durationSec}:${x.orderIndex}:${x.isActive}:${x.startDate}:${x.endDate}:${x.tickerText}:${x.imageUrl?.length || 0}`)
              .join('|');
            return prevSig === nextSig ? prev : onlyActive;
          });
        }
      }
    };

    const fetchMonitorData = async () => {
      try {
        const headers: Record<string, string> = {};
        if (lastMonitorEtagRef.current) {
          headers['If-None-Match'] = lastMonitorEtagRef.current;
        }
        const res = await fetch('/api/monitor', { headers, cache: 'no-store' });
        if (res.status === 304) return;
        if (!res.ok) return;
        const etag = res.headers.get('ETag');
        if (etag) lastMonitorEtagRef.current = etag;
        const json = await res.json();
        if (json && json.ok) {
          applyMonitorPayload(json);
        }
      } catch {
        // Offline / retry on next tick
      }
    };

    fetchMonitorData();

    let es: EventSource | null = null;
    try {
      es = new EventSource('/api/events?mode=monitor');
      es.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data);
          if (parsed.type === 'MONITOR_SYNC' && parsed.payload) {
            applyMonitorPayload(parsed.payload);
          } else if (parsed.type === 'QUEUE_SYNC' && parsed.payload?.queueState) {
            applyMonitorPayload({ queueState: parsed.payload.queueState });
          } else if (parsed.type === 'VIDEO_NOTICES_SYNC' && Array.isArray(parsed.payload?.videoNotices)) {
            applyMonitorPayload({
              videoNotices: parsed.payload.videoNotices,
              videoNoticesUpdatedAt: parsed.payload.videoNoticesUpdatedAt,
            });
          }
        } catch {}
      };
    } catch {}

    const pollId = setInterval(fetchMonitorData, 8000);

    return () => {
      isCancelled = true;
      clearInterval(pollId);
      if (es) es.close();
      if (preloaderRef.current) {
        preloaderRef.current.src = '';
        preloaderRef.current = null;
      }
    };
  }, []);

  // Data odierna aggiornata ogni minuto per attivare/scadere puntualmente gli avvisi programmati
  const [todayIso, setTodayIso] = useState<string>(() => new Date().toISOString().slice(0, 10));
  useEffect(() => {
    const id = setInterval(() => {
      const next = new Date().toISOString().slice(0, 10);
      setTodayIso((prev) => (prev === next ? prev : next));
    }, 60000);
    return () => clearInterval(id);
  }, []);

  const activeVideoNotices = useMemo(() => {
    if (!videoNotices || videoNotices.length === 0) return [];
    return videoNotices
      .filter((n) => {
        if (!n.isActive) return false;
        if (n.startDate && n.startDate > todayIso) return false;
        if (n.endDate && n.endDate < todayIso) return false;
        return true;
      })
      .sort(
        (a, b) =>
          (a.orderIndex ?? (a as any).order ?? 0) - (b.orderIndex ?? (b as any).order ?? 0)
      );
  }, [videoNotices, todayIso]);

  const safeSlideIndex =
    activeVideoNotices.length > 0 ? currentSlideIndex % activeVideoNotices.length : 0;
  const currentVideoNotice =
    activeVideoNotices.length > 0 ? activeVideoNotices[safeSlideIndex] : null;
  const currentDurationSec = Math.max(1, Number(currentVideoNotice?.durationSec) || 7);

  // Pre-carica in anticipo SOLO la prossima slide (1 sola immagine in RAM!) così il cambio a 3 secondi è istantaneo al millisecondo
  useEffect(() => {
    if (queueState.standbyMode !== 'closed' || activeVideoNotices.length <= 1) return;
    const nextNotice = activeVideoNotices[(safeSlideIndex + 1) % activeVideoNotices.length];
    const nextRaw = String(nextNotice?.imageUrl || '').trim();
    if (!nextRaw || nextRaw.toLowerCase().endsWith('.pdf')) return;

    const nextUrl = optimizeMonitorImageUrl(
      nextRaw,
      Boolean(nextNotice?.id && rawFallbackIds[nextNotice.id])
    );
    if (preloaderRef.current) {
      preloaderRef.current.src = '';
    }
    const img = new Image();
    img.decoding = 'async';
    img.src = nextUrl;
    preloaderRef.current = img;

    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [queueState.standbyMode, safeSlideIndex, activeVideoNotices, rawFallbackIds]);

  // Timer di rotazione esatto al millisecondo (non viene mai resettato da aggiornamenti SSE di sfondo!)
  useEffect(() => {
    if (queueState.standbyMode !== 'closed' || activeVideoNotices.length <= 1) return;

    const totalMs = currentDurationSec * 1000;
    const fadeMs = 200;
    const fadeStartMs = Math.max(100, totalMs - fadeMs);

    setSlideOpacity(1);

    const fadeTimer = setTimeout(() => {
      setSlideOpacity(0);
    }, fadeStartMs);

    const switchTimer = setTimeout(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % activeVideoNotices.length);
      setSlideOpacity(1);
    }, totalMs);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(switchTimer);
    };
  }, [queueState.standbyMode, safeSlideIndex, activeVideoNotices.length, currentDurationSec]);

  const currentItem = useMemo(() => {
    return queueState.items.find((it) => it.number === queueState.currentNumber) || null;
  }, [queueState.items, queueState.currentNumber]);

  const isStandby =
    queueState.currentNumber <= 0 ||
    (Boolean(queueState.standbyMode) && queueState.standbyMode !== 'none');

  const standbyDisplay = useMemo(() => {
    const mode = queueState.standbyMode || (queueState.currentNumber <= 0 ? 'waiting' : 'none');
    if (mode === 'paused') {
      return {
        badge: 'AVVISO SALA D’ATTESA',
        title: queueState.standbyMessage || 'SERVIZIO TEMPORANEAMENTE IN PAUSA',
        subtitle: 'Le chiamate riprenderanno a breve — Grazie per l’attesa',
      };
    }
    if (mode === 'closed') {
      return {
        badge: 'AVVISO SALA D’ATTESA',
        title: queueState.standbyMessage || 'SPORTELLO CHIUSO — NON OPERATIVO',
        subtitle: 'Il servizio di chiamata turni non è attivo in questo momento',
      };
    }
    return {
      badge: 'AVVISO SALA D’ATTESA',
      title: queueState.standbyMessage || 'IN ATTESA DI PRIMA CHIAMATA',
      subtitle: 'Il servizio inizierà a breve — Attendere l’avvio delle chiamate',
    };
  }, [queueState.standbyMode, queueState.standbyMessage, queueState.currentNumber]);

  const nextItem = useMemo(() => {
    const baseNum = isStandby
      ? queueState.currentNumber > 0
        ? queueState.currentNumber
        : 1
      : queueState.currentNumber + 1;
    return (
      queueState.items.find((it) => it.number === baseNum) || {
        number: baseNum,
        name: '',
      }
    );
  }, [queueState.items, queueState.currentNumber, isStandby]);

  const isCurrentUnknown = !currentItem?.name || /socio\s+sconosciuto/i.test(currentItem.name);

  const toggleBrowserFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        monitorContainerRef.current?.requestFullscreen?.();
        setIsFullscreen(true);
      } else {
        document.exitFullscreen?.();
        setIsFullscreen(false);
      }
    } catch {}
  };

  return (
    <div
      ref={monitorContainerRef}
      onClick={() => {
        if (!audioUnlocked) {
          unlockAudioEngine();
          setAudioUnlocked(true);
          if (soundEnabled && !isStandby && queueState.currentNumber > 0) {
            playMonitorCallChime(queueState.currentNumber, currentItem?.name || '', true, true);
          } else if (soundEnabled) {
            playMonitorCallChime(1, '', false, true);
          }
        }
      }}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100vh',
        minHeight: '100vh',
        backgroundColor: '#064e3b',
        zIndex: 99999,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        overflow: 'hidden',
        margin: 0,
        padding: 0,
      }}
      className="select-none text-white"
    >
      <main className="flex-1 min-h-0 w-full h-full flex flex-col items-center justify-center p-1 sm:p-2 text-center overflow-hidden">
        {queueState.standbyMode === 'closed' ? (
          currentVideoNotice ? (
            <div
              style={{ opacity: slideOpacity, transition: 'opacity 0.18s ease-out' }}
              className="w-full h-full min-h-0 flex items-center justify-center"
            >
              <div
                className="relative rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl border-2 sm:border-4 border-white bg-black flex items-center justify-center p-0"
                style={{
                  aspectRatio: '4961 / 3508',
                  maxHeight: '100%',
                  maxWidth: '100%',
                  height: '100%',
                  width: 'auto',
                }}
              >
                {(() => {
                  const noticeId = currentVideoNotice.id;
                  const rawUrl = String(currentVideoNotice.imageUrl || '').trim();
                  const isPdf = rawUrl.toLowerCase().endsWith('.pdf');
                  const useRaw = Boolean(noticeId && rawFallbackIds[noticeId]);
                  const effectiveUrl = optimizeMonitorImageUrl(rawUrl, useRaw);
                  const hasFailed = Boolean(noticeId && imgErrors[noticeId]);

                  if (hasFailed || !effectiveUrl) {
                    return (
                      <div className="w-full h-full bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-900 flex flex-col items-center justify-center p-8 text-center">
                        <img
                          src="/logo-associazione-qu3.png?v=15"
                          alt="Logo QU3"
                          className="h-24 w-24 mb-5 rounded-2xl bg-white p-2 object-contain shadow-xl"
                        />
                        <h2 className="text-3xl sm:text-5xl font-black text-white mb-4 tracking-tight max-w-4xl">
                          {currentVideoNotice.title}
                        </h2>
                        {currentVideoNotice.tickerText && (
                          <p className="text-lg sm:text-2xl text-emerald-200 font-bold max-w-3xl leading-relaxed">
                            {currentVideoNotice.tickerText}
                          </p>
                        )}
                      </div>
                    );
                  }

                  if (isPdf) {
                    return (
                      <iframe
                        key={noticeId}
                        src={rawUrl}
                        title={currentVideoNotice.title}
                        className="w-full h-full border-none bg-white"
                      />
                    );
                  }

                  return (
                    <img
                      key={noticeId}
                      src={effectiveUrl}
                      alt={currentVideoNotice.title}
                      decoding="async"
                      className="w-full h-full object-contain"
                      onError={() => {
                        if (!noticeId) return;
                        if (!useRaw && effectiveUrl !== rawUrl) {
                          setRawFallbackIds((prev) => ({ ...prev, [noticeId]: true }));
                        } else {
                          setImgErrors((prev) => ({ ...prev, [noticeId]: true }));
                        }
                      }}
                    />
                  );
                })()}

                {activeVideoNotices.length > 1 && (
                  <div className="absolute bottom-3 right-4 pointer-events-none z-10">
                    <span className="rounded-full bg-black/85 text-emerald-200 font-bold text-xs sm:text-sm px-3.5 py-1 border border-white/30 shadow-md">
                      {safeSlideIndex + 1} / {activeVideoNotices.length}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div
              className={`w-full max-w-6xl rounded-[2.5rem] border-4 border-white px-8 py-10 sm:py-14 flex flex-col items-center justify-center shadow-2xl ${
                flashActive ? 'bg-emerald-600' : 'bg-emerald-800/90'
              }`}
            >
              <div className="rounded-full border-2 border-white bg-white/15 px-8 py-2 text-lg sm:text-2xl font-extrabold uppercase tracking-[0.2em] text-white mb-6">
                {standbyDisplay.badge}
              </div>
              <div
                className="font-black uppercase tracking-wide text-white leading-tight py-4"
                style={{ fontSize: 'clamp(2.8rem, 7vw, 6.2rem)' }}
              >
                {standbyDisplay.title}
              </div>
              <div className="mt-6 w-full border-t-2 border-white/60 pt-6">
                <div
                  className="font-semibold text-emerald-100 tracking-wide leading-snug"
                  style={{ fontSize: 'clamp(1.4rem, 3.2vw, 2.6rem)' }}
                >
                  {standbyDisplay.subtitle}
                </div>
              </div>
            </div>
          )
        ) : queueState.standbyMode === 'paused' ||
          queueState.standbyMode === 'waiting' ||
          (queueState.currentNumber <= 0 && queueState.standbyMode !== 'none') ? (
          <div
            className={`w-full max-w-6xl rounded-[2.5rem] border-4 border-white px-8 py-10 sm:py-14 flex flex-col items-center justify-center shadow-2xl ${
              flashActive ? 'bg-emerald-600' : 'bg-emerald-800/90'
            }`}
          >
            <div className="rounded-full border-2 border-white bg-white/15 px-8 py-2 text-lg sm:text-2xl font-extrabold uppercase tracking-[0.2em] text-white mb-6">
              {standbyDisplay.badge}
            </div>
            <div
              className="font-black uppercase tracking-wide text-white leading-tight py-4"
              style={{ fontSize: 'clamp(2.8rem, 7vw, 6.2rem)' }}
            >
              {standbyDisplay.title}
            </div>
            <div className="mt-6 w-full border-t-2 border-white/60 pt-6">
              <div
                className="font-semibold text-emerald-100 tracking-wide leading-snug"
                style={{ fontSize: 'clamp(1.4rem, 3.2vw, 2.6rem)' }}
              >
                {standbyDisplay.subtitle}
              </div>
            </div>
          </div>
        ) : (
          <div
            className={`w-full max-w-6xl rounded-[2.5rem] border-4 border-white px-8 py-10 sm:py-14 flex flex-col items-center justify-center shadow-2xl ${
              flashActive ? 'bg-emerald-600' : 'bg-emerald-800/90'
            }`}
          >
            <div className="rounded-full border-2 border-white bg-white/15 px-8 py-2 text-lg sm:text-3xl font-extrabold uppercase tracking-[0.2em] text-white mb-4">
              TURNO CHIAMATO
            </div>
            <div
              className="font-black tabular-nums leading-none tracking-tight text-white"
              style={{ fontSize: 'clamp(8rem, 25vw, 18rem)' }}
            >
              {queueState.currentNumber}
            </div>
            <div className="mt-6 w-full border-t-2 border-white/60 pt-6">
              <div
                className="font-bold text-white tracking-wide leading-tight break-words"
                style={{ fontSize: 'clamp(2.2rem, 5.5vw, 4.6rem)' }}
              >
                {isCurrentUnknown
                  ? `Turno N° ${queueState.currentNumber} — Socio sconosciuto`
                  : currentItem?.name}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* NEWS TICKER IN BASSO */}
      <div className="bg-emerald-950 border-t border-emerald-500/40 py-1.5 sm:py-2 px-3 sm:px-4 text-white flex items-center overflow-hidden shrink-0 z-20">
        <div className="inline-flex items-center gap-1.5 shrink-0 mr-3 bg-emerald-600 text-white text-xs sm:text-sm font-black uppercase px-2.5 py-1 rounded-md tracking-wider">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          <span>News UTE</span>
        </div>
        <div className="flex-1 overflow-hidden relative">
          <div
            key={`ticker-${currentVideoNotice?.id || safeSlideIndex}`}
            className="animate-marquee whitespace-nowrap text-base sm:text-2xl font-black tracking-wide text-amber-300"
          >
            {currentVideoNotice?.tickerText ||
              currentVideoNotice?.title ||
              'Università della Terza Età Quartu Sant’Elena — Benvenuti alle attività e lezioni'}
          </div>
        </div>
      </div>

      {/* PIE' DI PAGINA */}
      <footer className="px-3 sm:px-6 py-2 sm:py-2.5 bg-emerald-900 border-t border-white/20 text-center text-xs sm:text-base font-semibold text-emerald-100 flex items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src="/logo-associazione-qu3.png?v=15"
            alt="Logo QU3"
            className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-white p-0.5 object-contain shrink-0"
          />
          <span className="font-bold text-white text-xs sm:text-base hidden md:inline">
            Università della Terza Età — Quartu Sant&apos;Elena
          </span>
          <span className="font-bold text-white text-xs sm:text-sm md:hidden">UTE Quartu</span>
        </div>

        <div className="flex-1 text-center truncate px-2">
          {isStandby ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 px-3.5 py-1 text-xs sm:text-sm font-extrabold uppercase tracking-wide">
              ● {standbyDisplay.title}
            </span>
          ) : (
            <span className="text-white text-xs sm:text-sm font-bold">
              Prossimo turno:{' '}
              <strong className="text-amber-300 font-extrabold">
                N° {nextItem.number} {nextItem.name ? `— ${nextItem.name}` : ''}
              </strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            title={soundEnabled ? 'Audio Attivo (clicca per mutare)' : 'Audio Muto (clicca per attivare)'}
            onClick={(e) => {
              e.stopPropagation();
              unlockAudioEngine();
              setAudioUnlocked(true);
              const nextVal = !soundEnabled;
              setSoundEnabled(nextVal);
              if (nextVal) {
                if (!isStandby && queueState.currentNumber > 0) {
                  playMonitorCallChime(queueState.currentNumber, currentItem?.name || '', true, true);
                } else {
                  playMonitorCallChime(1, '', false, true);
                }
              }
            }}
            className={`p-2 rounded-xl transition cursor-pointer border ${
              !audioUnlocked
                ? 'bg-amber-400 text-emerald-950 border-amber-300 animate-pulse'
                : soundEnabled
                ? 'bg-white text-emerald-900 border-white'
                : 'bg-emerald-950/80 text-white/70 border-white/30 hover:text-white'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </button>

          <button
            type="button"
            title={isFullscreen ? 'Esci da tutto schermo' : 'Tutto schermo'}
            onClick={(e) => {
              e.stopPropagation();
              toggleBrowserFullscreen();
            }}
            className="p-2 rounded-xl bg-emerald-950/80 hover:bg-emerald-900 border border-white/30 text-white transition cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
          </button>
        </div>
      </footer>
    </div>
  );
};

export default StandaloneMonitorView;
