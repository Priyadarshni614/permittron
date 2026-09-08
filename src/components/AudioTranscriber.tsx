import React, { useState, useRef } from 'react';
import { Mic, Square, Loader2, Volume2, AlertCircle } from 'lucide-react';

interface AudioTranscriberProps {
  onTranscribed: (text: string) => void;
  buttonLabel?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const AudioTranscriber: React.FC<AudioTranscriberProps> = ({
  onTranscribed,
  buttonLabel = 'Voice Input',
  className = '',
  size = 'md',
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [transcribeError, setTranscribeError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<any>(null);

  const startRecording = async () => {
    setTranscribeError(null);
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
        // Stop audio tracks
        stream.getTracks().forEach((track) => track.stop());
        clearInterval(timerRef.current);

        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        await handleTranscribe(audioBlob, mimeType);
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.warn('Mic access notice:', err);
      setTranscribeError(
        err?.name === 'NotAllowedError'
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
          const res = reader.result as string;
          const base64 = res.split(',')[1];
          resolve(base64);
        };
        reader.onerror = reject;
      });
      reader.readAsDataURL(audioBlob);

      const base64Audio = await base64Promise;

      const response = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioData: base64Audio,
          mimeType,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || `HTTP ${response.status}: Transcription failed`);
      }

      const data = await response.json();
      if (data.transcript) {
        onTranscribed(data.transcript);
      } else {
        setTranscribeError('No spoken words detected in audio memo.');
      }
    } catch (err: any) {
      console.warn('Transcription notice:', err);
      setTranscribeError(err?.message || 'Audio transcription failed. Please try again.');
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
          className="flex items-center gap-2 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-red-950/50 hover:bg-red-500 transition-all animate-pulse"
          title="Click to stop and transcribe"
        >
          <Square className="h-3.5 w-3.5 fill-current" />
          <span>Stop ({formatTime(recordingSeconds)})</span>
        </button>
        <span className="flex items-center gap-1 font-mono text-[11px] text-red-400">
          <Volume2 className="h-3 w-3 animate-ping" />
          gemini-3.5-transcribe
        </span>
      </div>
    );
  }

  if (isTranscribing) {
    return (
      <div className={`flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-300 font-mono ${className}`}>
        <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
        <span>Transcribing audio...</span>
      </div>
    );
  }

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={startRecording}
        className={`flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-850 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-amber-500/50 hover:bg-zinc-800 hover:text-white ${className}`}
        title="Record voice note using gemini-3.5-transcribe"
      >
        <Mic className="h-3.5 w-3.5 text-amber-400" />
        <span>{buttonLabel}</span>
      </button>

      {transcribeError && (
        <div className="absolute left-0 top-full z-20 mt-1 flex w-64 items-center gap-1.5 rounded-lg border border-red-500/40 bg-zinc-900 p-2 text-[11px] text-red-300 shadow-xl">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400" />
          <span className="flex-1">{transcribeError}</span>
          <button
            type="button"
            onClick={() => setTranscribeError(null)}
            className="text-zinc-500 hover:text-white"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
};
