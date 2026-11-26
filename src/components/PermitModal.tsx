import React, { useEffect } from 'react';
import {
  X,
  ExternalLink,
  FileText,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  HelpCircle,
} from 'lucide-react';
import { PermitItem } from '../types.js';
import { ProvenanceBadge } from './ProvenanceBadge.js';
import { sanitizeUrl } from '../utils/url.js';

interface PermitModalProps {
  permit: PermitItem | null;
  onClose: () => void;
}

export const PermitModal: React.FC<PermitModalProps> = ({ permit, onClose }) => {
  useEffect(() => {
    if (!permit) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [permit, onClose]);

  if (!permit) return null;

  const safeApplicationUrl = sanitizeUrl(permit.application_url);
  const safeSourceUrl = sanitizeUrl(permit.source_url);

  const renderStatusIcon = () => {
    switch (permit.status) {
      case 'ON_TIME':
        return <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />;
      case 'AT_RISK':
        return <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />;
      case 'TOO_LATE':
        return <AlertOctagon className="h-3.5 w-3.5" aria-hidden="true" />;
      default:
        return <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />;
    }
  };

  return (
    <div
      id="permit-details-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="permit-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close permit details dialog"
          className="absolute top-4 right-4 rounded-lg p-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        {/* Modal Header */}
        <div className="border-b border-zinc-800 pb-4 pr-8">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-mono font-bold uppercase ${
                permit.status === 'TOO_LATE'
                  ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                  : permit.status === 'AT_RISK'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : permit.status === 'ON_TIME'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-zinc-800 text-zinc-300 border border-zinc-700'
              }`}
            >
              {renderStatusIcon()}
              <span>{permit.status?.replace('_', ' ') || 'REQUIRED'}</span>
            </span>
            <span className="text-xs font-mono text-zinc-300">
              {permit.required ? 'Mandatory Filing' : 'Conditional Filing'}
            </span>
            <ProvenanceBadge
              status={permit.verification_status}
              isOfficialSource={permit.is_official_source}
              sourceDate={permit.source_date}
            />
          </div>

          <h2 id="permit-modal-title" className="mt-2 font-mono text-xl font-bold text-white sm:text-2xl">
            {permit.name}
          </h2>
          <p className="text-sm font-medium text-amber-400 mt-1">
            Issuing Authority: {permit.authority}
          </p>
        </div>

        {/* Modal Body */}
        <div className="mt-6 space-y-6 text-sm text-zinc-300">
          {/* Key Metric Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
              <span className="block text-[11px] font-mono uppercase text-zinc-400">Processing Window</span>
              <span className="font-mono font-bold text-white text-sm">
                {permit.processing_days !== null ? `${permit.processing_days} business days` : 'Needs Confirmation'}
              </span>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
              <span className="block text-[11px] font-mono uppercase text-zinc-400">Recommended Submit</span>
              <span className="font-mono font-bold text-amber-300 text-sm">
                {permit.recommended_submission_date || 'ASAP'}
              </span>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 col-span-2 sm:col-span-1">
              <span className="block text-[11px] font-mono uppercase text-zinc-400">Timeline Shortfall</span>
              <span
                className={`font-mono font-bold text-sm ${
                  permit.days_shortfall ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {permit.days_shortfall && permit.days_shortfall > 0
                  ? `-${permit.days_shortfall} bus. days deficit`
                  : '0 days (On Schedule)'}
              </span>
            </div>
          </div>

          {/* Required Documents Checklist */}
          <div>
            <h3 className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-zinc-200 mb-3">
              <FileText className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>Required Submission Documents &amp; Exhibits</span>
            </h3>
            {permit.required_documents.length > 0 ? (
              <ul className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
                {permit.required_documents.map((doc, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-xs text-zinc-300">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-zinc-400 italic">
                Standard certificate of insurance, site plan, and filming schedule required upon application.
              </p>
            )}
          </div>

          {/* Evidence Excerpt Grounding */}
          <div>
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-zinc-200 mb-2">
              Researched Regulatory Evidence
            </h3>
            <blockquote className="rounded-xl border-l-4 border-amber-500 bg-zinc-950/80 p-4 text-xs italic text-zinc-300">
              "{permit.evidence}"
            </blockquote>
          </div>

          {/* Official Source Link & Application Portal */}
          <div className="flex flex-col gap-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="block text-[11px] font-mono uppercase text-zinc-400">
                Researched Source Citation
              </span>
              <span className="text-xs text-zinc-300 truncate max-w-sm block">
                {safeSourceUrl || 'No external source URL verified — confirm with local film office.'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {safeApplicationUrl && (
                <a
                  href={safeApplicationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                >
                  <span>Online Portal</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
              {safeSourceUrl && (
                <a
                  href={safeSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-700"
                >
                  <span>Verify Evidence</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
