import React, { useEffect } from 'react';
import {
  FolderKanban,
  X,
  Trash2,
  ExternalLink,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { SavedProjectRecord } from '../lib/firebase.js';

interface SavedProjectsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectProject: (project: SavedProjectRecord) => void;
}

export const SavedProjectsDrawer: React.FC<SavedProjectsDrawerProps> = ({
  isOpen,
  onClose,
  onSelectProject,
}) => {
  const { user, savedProjects, deleteProject, signIn } = useAuth();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="saved-projects-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm transition-opacity"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-zinc-800 bg-zinc-950 p-6 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2">
            <FolderKanban className="h-5 w-5 text-amber-400" aria-hidden="true" />
            <h2 id="saved-projects-title" className="font-mono text-base font-bold text-zinc-100">
              My Saved Film Projects
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved projects drawer"
            className="rounded-lg p-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto py-4 space-y-3">
          {!user ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 p-8 text-center">
              <FolderKanban className="h-10 w-10 text-zinc-600 mb-3" aria-hidden="true" />
              <h3 className="font-mono text-sm font-semibold text-zinc-200">
                Sign in to sync your projects
              </h3>
              <p className="mt-1 text-xs text-zinc-400 max-w-xs">
                Log in with Google to persist your film permit analyses, documents, and budget estimates to Firestore.
              </p>
              <button
                type="button"
                onClick={() => void signIn()}
                className="mt-4 rounded-xl bg-amber-500 px-4 py-2 font-mono text-xs font-bold text-zinc-950 shadow hover:bg-amber-400 transition-colors"
              >
                Sign in with Google
              </button>
            </div>
          ) : savedProjects.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 p-8 text-center text-zinc-400">
              <FolderKanban className="h-8 w-8 text-zinc-600 mb-2" aria-hidden="true" />
              <p className="text-xs">No saved projects yet in your Firestore database.</p>
              <p className="mt-1 text-[11px] text-zinc-400">
                Run an analysis and click "Save Project" to store it here.
              </p>
            </div>
          ) : (
            savedProjects.map((proj) => {
              const status = proj.analysisData?.feasibility?.status || 'FEASIBLE';
              const score = proj.analysisData?.feasibility?.feasibility_score ?? 85;
              const StatusIcon =
                status === 'FEASIBLE'
                  ? CheckCircle2
                  : status === 'AT_RISK'
                  ? AlertTriangle
                  : XCircle;

              return (
                <div
                  key={proj.id}
                  className="group relative flex flex-col rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4 transition-all hover:border-amber-500/40 hover:bg-zinc-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-mono text-xs font-bold text-zinc-100 group-hover:text-amber-300 transition-colors">
                        {proj.title}
                      </h3>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-400">
                        <MapPin className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                        <span className="truncate max-w-[220px]">{proj.location}</span>
                      </div>
                    </div>

                    {/* Status badge (Icon + Text + Score) */}
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        status === 'FEASIBLE'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : status === 'AT_RISK'
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                          : 'bg-red-500/15 text-red-300 border border-red-500/30'
                      }`}
                    >
                      <StatusIcon className="h-3 w-3" aria-hidden="true" />
                      <span>{score}%</span>
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-zinc-800/80 pt-2.5 text-[10px] text-zinc-400 font-mono">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      <span>{new Date(proj.updatedAt).toLocaleDateString()}</span>
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void deleteProject(proj.id)}
                        aria-label={`Delete saved project ${proj.title}`}
                        className="text-zinc-400 hover:text-red-400 transition-colors p-1"
                        title="Delete project"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSelectProject(proj);
                          onClose();
                        }}
                        aria-label={`Load saved project ${proj.title}`}
                        className="flex items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-amber-500 hover:text-zinc-950 transition-colors"
                      >
                        <span>Load</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {user && (
          <div className="border-t border-zinc-800 pt-4 text-center">
            <span className="font-mono text-[11px] text-zinc-400">
              Authenticated as {user.email} • Firestore Synced
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
