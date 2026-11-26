import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Loader2, Volume2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { authorizedFetch } from '../lib/firebase.js';

interface AudioTranscriberProps {
  onTranscribed: (text: string) => void;
  buttonLabel?: string;
  className?: string;
}

export const AudioTranscriber: React.FC<AudioTranscriberProps> = ({
  onTranscribed,
  buttonLabel = 'Voice Input',
  className = '',
}) => {
  const { ensureSignedIn } = useAuth();
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [transcribeError, setTranscribeError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  const startRecording = async () => {
    setTranscribeError(null);
    try {
      await ensureSignedIn();
    } catch {
      setTranscribeError('Please sign in with Google to use voice transcription.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];

      let mimeType = 'audio/webm;codecs=opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'audio/webm';
      }

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }

        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        await handleTranscribe(audioBlob, mimeType);
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err: unknown) {
      const errName = err instanceof Error ? err.name : '';
      setTranscribeError(
        errName === 'NotAllowedError'
          ? 'Microphone permission denied. Please allow microphone access.'
          : 'Could not access microphone.'
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleTranscribe = async (audioBlob: Blob, mimeType: string) => {
    setIsTranscribing(true);
    try {
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onloadend = () => {
          const res = typeof reader.result === 'string' ? reader.result : '';
          const base64 = res.split(',')[1] || '';
          resolve(base64);
        };
        reader.onerror = reject;
      });
      reader.readAsDataURL(audioBlob);

      const base64Audio = await base64Promise;
      const baseMime = mimeType.split(';')[0].trim() || 'audio/webm';

      const response = await authorizedFetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioData: base64Audio,
          mimeType: baseMime,
        }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || `HTTP ${response.status}: Transcription failed`);
      }

      const data = (await response.json()) as { transcript?: string };
      if (data.transcript) {
        onTranscribed(data.transcript);
      } else {
        setTranscribeError('No spoken words detected in audio memo.');
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message !== 'AUTH_REQUIRED'
          ? err.message
          : 'Audio transcription failed. Please try again.';
      setTranscribeError(msg);
    } finally {
      setIsTranscribing(false);
      setRecordingSeconds(0);
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (isRecording) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <button
          type="button"
          onClick={stopRecording}
          aria-label="Stop recording and transcribe voice memo"
          className="flex items-center gap-2 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-red-950/50 hover:bg-red-500 transition-all animate-pulse"
        >
          <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          <span>Stop ({formatTime(recordingSeconds)})</span>
        </button>
        <span className="flex items-center gap-1 font-mono text-[11px] text-red-400">
          <Volume2 className="h-3 w-3 animate-ping" aria-hidden="true" />
          <span>gemini-3.5-transcribe</span>
        </span>
      </div>
    );
  }

  if (isTranscribing) {
    return (
      <div
        role="status"
        className={`flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-300 font-mono ${className}`}
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" aria-hidden="true" />
        <span>Transcribing audio...</span>
      </div>
    );
  }

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => void startRecording()}
        aria-label="Record voice memo for transcription"
        className={`flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-amber-500/50 hover:bg-zinc-800 hover:text-white ${className}`}
        title="Record voice note using gemini-3.5-transcribe"
      >
        <Mic className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
        <span>{buttonLabel}</span>
      </button>

      {transcribeError && (
        <div
          role="alert"
          className="absolute left-0 bottom-full z-20 mb-2 flex w-64 items-center gap-1.5 rounded-lg border border-red-500/40 bg-zinc-900 p-2 text-[11px] text-red-300 shadow-xl"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
          <span className="flex-1">{transcribeError}</span>
          <button
            type="button"
            aria-label="Dismiss transcription error"
            onClick={() => setTranscribeError(null)}
            className="text-zinc-400 hover:text-white px-1"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
};
