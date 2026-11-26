import React, { useState } from 'react';
import { PermitDocumentPackage } from '../types.js';
import {
  FileText,
  CheckSquare,
  Square,
  Copy,
  Check,
  Printer,
  Download,
  Calendar,
  ShieldCheck,
  Building,
  Bell,
  Sparkles,
} from 'lucide-react';
import { ProvenanceBadge } from './ProvenanceBadge.js';

interface PermitDocumentsViewProps {
  documentPackage: PermitDocumentPackage;
  locationName: string;
  shootDate: string;
}

const DOC_TYPE_ICONS: Record<string, React.FC<{ className?: string }>> = {
  APPLICATION: Building,
  COI_SPEC: ShieldCheck,
  SAFETY_PLAN: Sparkles,
  COMMUNITY_NOTICE: Bell,
};

export const PermitDocumentsView: React.FC<PermitDocumentsViewProps> = ({
  documentPackage,
  locationName,
  shootDate,
}) => {
  const [selectedDocId, setSelectedDocId] = useState<string>(
    documentPackage.documents[0]?.id || ''
  );
  const [checklist, setChecklist] = useState(documentPackage.checklistItems);
  const [copied, setCopied] = useState(false);

  const currentDoc =
    documentPackage.documents.find((d) => d.id === selectedDocId) ||
    documentPackage.documents[0];

  const toggleChecklist = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    );
  };

  const handleCopyDoc = () => {
    if (!currentDoc) return;
    const formatted = `${currentDoc.title}\nDate: ${currentDoc.generatedDate}\nLocation: ${locationName}\n\n${currentDoc.sections
      .map((s) => `${s.heading}\n${s.content}`)
      .join('\n\n')}`;

    void navigator.clipboard.writeText(formatted);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadAll = () => {
    const fullPackage = `# DRAFT FILM PERMIT FILING PACKAGE (TEMPLATE)
Location: ${locationName}
Target Shoot Date: ${shootDate}
Generated: ${new Date().toLocaleDateString()}

================================================================================
${documentPackage.documents
  .map(
    (doc) => `
## ${doc.title.toUpperCase()}
Type: ${doc.documentType}
Summary: ${doc.summary}

${doc.sections.map((s) => `### ${s.heading}\n${s.content}`).join('\n\n')}
--------------------------------------------------------------------------------`
  )
  .join('\n')}

================================================================================
# SUBMISSION CHECKLIST
${checklist
  .map(
    (c) =>
      `[${c.completed ? 'X' : ' '}] ${c.task} (Agency: ${c.agency} | Due: ${c.dueDaysBeforeShoot} business days prior)`
  )
  .join('\n')}
`;

    const blob = new Blob([fullPackage], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `permit_filing_package_${locationName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.md`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div id="permit-documents-module" className="space-y-6">
      {/* Action Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <FileText className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <h2 className="font-mono text-base font-bold text-white uppercase tracking-wide">
              Draft Permit Paperwork &amp; COI Templates
            </h2>
            <ProvenanceBadge status="AI_SYNTHESIS" compact />
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Structured draft riders, COI certificate specifications, and compliance checklists — fill bracketed production placeholders before official agency submission.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyDoc}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/90 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-700 hover:text-white"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied' : 'Copy Text'}</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/90 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-700 hover:text-white"
          >
            <Printer className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
            <span>Print Form</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadAll}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-zinc-950 shadow transition-colors hover:bg-amber-400"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download Complete Filing Package</span>
          </button>
        </div>
      </div>

      {/* Document Selector Tabs */}
      <div
        role="tablist"
        aria-label="Draft permit documents"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {documentPackage.documents.map((doc) => {
          const isSelected = doc.id === (currentDoc?.id || selectedDocId);
          const Icon = DOC_TYPE_ICONS[doc.documentType] || FileText;

          return (
            <button
              key={doc.id}
              id={`tab-${doc.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`panel-${doc.id}`}
              onClick={() => setSelectedDocId(doc.id)}
              className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                isSelected
                  ? 'border-amber-500 bg-amber-500/10 shadow-sm'
                  : 'border-zinc-800 bg-zinc-900/70 hover:border-zinc-700 hover:bg-zinc-800/60'
              }`}
            >
              <div className="flex items-center gap-2">
                <Icon
                  className={`h-4 w-4 ${isSelected ? 'text-amber-400' : 'text-zinc-400'}`}
                  aria-hidden="true"
                />
                <span
                  className={`text-[11px] font-mono uppercase tracking-wider ${
                    isSelected ? 'text-amber-300 font-bold' : 'text-zinc-400'
                  }`}
                >
                  {doc.documentType.replace('_', ' ')}
                </span>
              </div>
              <span
                className={`mt-2 line-clamp-1 text-xs font-medium ${
                  isSelected ? 'text-white' : 'text-zinc-200'
                }`}
              >
                {doc.title}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Grid: Document Previewer + Submission Checklist */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Document Content (2 cols) */}
        {currentDoc && (
          <div
            id={`panel-${currentDoc.id}`}
            role="tabpanel"
            aria-labelledby={`tab-${currentDoc.id}`}
            className="lg:col-span-2 rounded-xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-inner"
          >
            <div className="flex items-start justify-between gap-4 border-b border-zinc-800 pb-4">
              <div>
                <span className="rounded bg-zinc-800 px-2 py-0.5 text-[10px] font-mono text-zinc-300">
                  DRAFT SUBMISSION TEMPLATE
                </span>
                <h3 className="mt-2 text-lg font-bold text-white">{currentDoc.title}</h3>
                <p className="mt-1 text-xs text-zinc-400">{currentDoc.summary}</p>
              </div>
              <span className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs font-mono text-zinc-300 shrink-0">
                DATE: {currentDoc.generatedDate}
              </span>
            </div>

            {/* Document Sections */}
            <div className="mt-6 space-y-6">
              {currentDoc.sections.map((section, idx) => (
                <div key={idx} className="space-y-2">
                  <h4 className="font-mono text-xs font-bold text-amber-400 uppercase tracking-wide">
                    {section.heading}
                  </h4>
                  <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-4 font-mono text-xs leading-relaxed text-zinc-200 whitespace-pre-line shadow-inner">
                    {section.content}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actionable Submission Checklist (1 col) */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
            <div className="flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <h3 className="font-mono text-sm font-bold text-zinc-100 uppercase">
                Filing Checklist
              </h3>
            </div>
            <span className="text-xs font-mono text-zinc-300">
              {checklist.filter((c) => c.completed).length}/{checklist.length} Done
            </span>
          </div>

          <div className="mt-4 space-y-3" role="group" aria-label="Filing compliance checklist">
            {checklist.map((item) => (
              <button
                key={item.id}
                type="button"
                role="checkbox"
                aria-checked={item.completed}
                onClick={() => toggleChecklist(item.id)}
                className={`flex w-full cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                  item.completed
                    ? 'border-emerald-500/30 bg-emerald-950/15 text-zinc-400'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-200 hover:border-zinc-700'
                }`}
              >
                <div className="mt-0.5 shrink-0" aria-hidden="true">
                  {item.completed ? (
                    <CheckSquare className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Square className="h-4 w-4 text-zinc-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono text-amber-400 truncate">
                      {item.agency}
                    </span>
                    <span className="flex items-center gap-1 text-[10px] font-mono text-zinc-400 shrink-0">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      {item.dueDaysBeforeShoot} bus. days prior
                    </span>
                  </div>
                  <p
                    className={`mt-1 text-xs font-medium ${
                      item.completed ? 'line-through text-zinc-400' : 'text-zinc-200'
                    }`}
                  >
                    {item.task}
                  </p>
                </div>
              </button>
            ))}
          </div>

          <div className="mt-6 rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-300">
            <span className="font-semibold text-zinc-100">Compliance Tip:</span> Deliver insurance endorsements and police staffing requests before scheduling call times to avoid late intake penalties.
          </div>
        </div>
      </div>
    </div>
  );
};
