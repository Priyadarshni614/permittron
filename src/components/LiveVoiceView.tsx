import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Radio,
  Volume2,
  Sparkles,
  AlertCircle,
  Activity,
} from 'lucide-react';

export const LiveVoiceView: React.FC = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [status, setStatus] = useState<
    'idle' | 'connecting' | 'connected' | 'speaking' | 'listening' | 'error'
  >('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState<number>(0);

  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const isMutedRef = useRef(false);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  // Convert Float32Array to 16-bit little-endian PCM base64
  const floatTo16BitPCMBase64 = (float32Array: Float32Array): string => {
    const buffer = new ArrayBuffer(float32Array.length * 2);
    const view = new DataView(buffer);
    let offset = 0;
    for (let i = 0; i < float32Array.length; i++, offset += 2) {
      const s = Math.max(-1, Math.min(1, float32Array[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    // Base64 encode
    let binary = '';
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  // Decode 24kHz raw PCM little-endian base64 into AudioBuffer
  const pcm24kToAudioBuffer = (
    ctx: AudioContext,
    base64: string
  ): AudioBuffer => {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const view = new DataView(bytes.buffer);
    const numSamples = bytes.length / 2;
    const audioBuffer = ctx.createBuffer(1, numSamples, 24000);
    const channelData = audioBuffer.getChannelData(0);

    for (let i = 0; i < numSamples; i++) {
      const sample = view.getInt16(i * 2, true);
      channelData[i] = sample < 0 ? sample / 0x8000 : sample / 0x7fff;
    }
    return audioBuffer;
  };

  const playAudioChunk = (base64Audio: string) => {
    if (!outputAudioCtxRef.current) {
      outputAudioCtxRef.current = new (window.AudioContext ||
        (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    const ctx = outputAudioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    try {
      const audioBuffer = pcm24kToAudioBuffer(ctx, base64Audio);
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);

      const currentTime = ctx.currentTime;
      if (nextStartTimeRef.current < currentTime) {
        nextStartTimeRef.current = currentTime;
      }

      source.start(nextStartTimeRef.current);
      nextStartTimeRef.current += audioBuffer.duration;

      activeSourcesRef.current.push(source);
      setStatus('speaking');

      source.onended = () => {
        activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
        if (activeSourcesRef.current.length === 0) {
          setStatus('listening');
        }
      };
    } catch (err) {
      console.warn('Audio chunk decode/playback error:', err);
    }
  };

  const stopAllPlayback = () => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch (e) {}
    }
    activeSourcesRef.current = [];
    if (outputAudioCtxRef.current) {
      nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
    }
  };

  const startVoiceSession = async () => {
    setErrorMessage(null);
    setStatus('connecting');

    try {
      // 1. Setup mic
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      mediaStreamRef.current = stream;

      // 2. Setup Web Audio for capture (16kHz)
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: 16000,
      });
      inputAudioCtxRef.current = inputCtx;
      if (inputCtx.state === 'suspended') {
        await inputCtx.resume();
      }

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      // Setup output audio context
      outputAudioCtxRef.current = new (window.AudioContext ||
        (window as any).webkitAudioContext)({ sampleRate: 24000 });
      nextStartTimeRef.current = 0;

      // 3. Connect WebSocket to server
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/live`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        setStatus('listening');
        console.log('Live API WebSocket open');
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.error) {
            setErrorMessage(msg.error);
            setStatus('error');
            return;
          }
          if (msg.interrupted) {
            stopAllPlayback();
            setStatus('listening');
          }
          if (msg.audio) {
            playAudioChunk(msg.audio);
          }
        } catch (e) {
          console.warn('WS message parse error:', e);
        }
      };

      ws.onerror = (err) => {
        console.warn('WebSocket Live API notice:', err);
        setErrorMessage('WebSocket connection error. Verify network and server.');
        setStatus('error');
      };

      ws.onclose = () => {
        setIsConnected(false);
        setStatus('idle');
      };

      // 4. Stream audio from microphone
      processor.onaudioprocess = (e) => {
        if (isMutedRef.current || ws.readyState !== WebSocket.OPEN) return;

        const inputData = e.inputBuffer.getChannelData(0);

        // Compute instant level for meter
        let sum = 0;
        for (let i = 0; i < inputData.length; i++) {
          sum += Math.abs(inputData[i]);
        }
        setAudioLevel(Math.min(100, Math.round((sum / inputData.length) * 400)));

        const base64 = floatTo16BitPCMBase64(inputData);
        ws.send(JSON.stringify({ audio: base64 }));
      };

      source.connect(processor);
      processor.connect(inputCtx.destination);
    } catch (err: any) {
      console.warn('Live API voice session notice:', err);
      setErrorMessage(
        err?.name === 'NotAllowedError'
          ? 'Microphone permission denied. Allow mic access in browser settings.'
          : err?.message || 'Could not initialize Live API voice session.'
      );
      setStatus('error');
      endVoiceSession();
    }
  };

  const endVoiceSession = () => {
    stopAllPlayback();

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }

    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }

    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    setIsConnected(false);
    setStatus('idle');
    setAudioLevel(0);
  };

  useEffect(() => {
    return () => {
      endVoiceSession();
    };
  }, []);

  return (
    <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 sm:p-8 backdrop-blur-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-zinc-800/80 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <Radio className="h-5 w-5" />
            </div>
            <h3 className="font-mono text-lg font-bold text-zinc-100">
              Real-Time Voice Assistant
            </h3>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-400">
              Live API: gemini-3.1-flash-live-preview
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Bidirectional spoken conversation for on-set location scouts and filmmakers with live voice responses.
          </p>
        </div>

        {/* Live Status Pill */}
        <div className="flex items-center gap-2">
          {isConnected ? (
            <div className="flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-950/40 px-3 py-1 text-xs font-mono text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
              <span>
                {status === 'speaking'
                  ? 'AI Speaking...'
                  : isMuted
                  ? 'Microphone Muted'
                  : 'Listening...'}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950 px-3 py-1 text-xs font-mono text-zinc-500">
              <span className="h-2 w-2 rounded-full bg-zinc-600" />
              <span>Standby</span>
            </div>
          )}
        </div>
      </div>

      {/* Main Interactive Stage */}
      <div className="mt-8 flex flex-col items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950/60 p-8 text-center">
        {/* Animated Radial Orb */}
        <div className="relative mb-6 flex items-center justify-center">
          {isConnected && (
            <>
              <div
                className="absolute h-36 w-36 rounded-full bg-emerald-500/10 animate-ping"
                style={{ animationDuration: status === 'speaking' ? '1.2s' : '2.5s' }}
              />
              <div
                className="absolute h-28 w-28 rounded-full bg-emerald-500/20 blur-md transition-all duration-150"
                style={{
                  transform: `scale(${1 + audioLevel / 100})`,
                }}
              />
            </>
          )}

          <div
            className={`flex h-20 w-20 items-center justify-center rounded-full border shadow-2xl transition-all duration-300 ${
              isConnected
                ? status === 'speaking'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-300 shadow-amber-500/20'
                  : 'border-emerald-400 bg-emerald-500/20 text-emerald-300 shadow-emerald-500/20'
                : 'border-zinc-700 bg-zinc-850 text-zinc-400'
            }`}
          >
            {status === 'speaking' ? (
              <Volume2 className="h-8 w-8 animate-pulse" />
            ) : isConnected ? (
              <Mic className="h-8 w-8" />
            ) : (
              <Radio className="h-8 w-8" />
            )}
          </div>
        </div>

        <h4 className="font-mono text-base font-bold text-zinc-100">
          {isConnected
            ? status === 'speaking'
              ? 'PERMITTRON is Responding...'
              : 'Speak naturally — Gemini is listening'
            : 'Start Walkie-Talkie Voice Session'}
        </h4>

        <p className="mt-1.5 max-w-md text-xs text-zinc-400">
          {isConnected
            ? 'Ask questions about permit lead times, parking rules, drone guidelines, or emergency protocols. Interrupt anytime.'
            : 'Click Connect to start a live spoken audio conversation via WebSocket with low latency.'}
        </p>

        {/* Audio Meter */}
        {isConnected && (
          <div className="mt-6 flex items-center gap-1.5 w-48 h-2 rounded-full bg-zinc-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-75"
              style={{ width: `${Math.max(5, audioLevel)}%` }}
            />
          </div>
        )}

        {/* Controls */}
        <div className="mt-8 flex items-center gap-3">
          {!isConnected ? (
            <button
              type="button"
              onClick={startVoiceSession}
              disabled={status === 'connecting'}
              className="flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 font-mono text-xs font-bold text-white shadow-lg shadow-emerald-950/50 hover:bg-emerald-500 disabled:opacity-50 transition-all"
            >
              <PhoneCall className="h-4 w-4" />
              <span>{status === 'connecting' ? 'Connecting to Live API...' : 'Start Voice Conversation'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setIsMuted((prev) => !prev)}
                className={`flex items-center gap-2 rounded-2xl border px-4 py-2.5 font-mono text-xs font-semibold transition-colors ${
                  isMuted
                    ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                    : 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:text-white'
                }`}
              >
                {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                <span>{isMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
              </button>

              <button
                type="button"
                onClick={endVoiceSession}
                className="flex items-center gap-2 rounded-2xl bg-red-600 px-5 py-2.5 font-mono text-xs font-bold text-white shadow-lg shadow-red-950/40 hover:bg-red-500 transition-colors"
              >
                <PhoneOff className="h-4 w-4" />
                <span>Disconnect Call</span>
              </button>
            </>
          )}
        </div>

        {errorMessage && (
          <div className="mt-6 flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/20 px-4 py-2 text-xs text-red-300">
            <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>
    </div>
  );
};
