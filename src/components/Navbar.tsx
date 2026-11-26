import React, { useState, useEffect, useRef } from 'react';
import {
  Film,
  Clapperboard,
  FolderKanban,
  MessageSquare,
  Radio,
  LogIn,
  LogOut,
  Compass,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';

interface NavbarProps {
  onReset: () => void;
  isAnalyzing: boolean;
  hasResults: boolean;
  activeView: 'analysis' | 'maps' | 'chat' | 'voice';
  onChangeView: (view: 'analysis' | 'maps' | 'chat' | 'voice') => void;
  onOpenProjects: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onReset,
  isAnalyzing,
  hasResults,
  activeView,
  onChangeView,
  onOpenProjects,
}) => {
  const { user, signIn, signOut, savedProjects } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showUserMenu) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowUserMenu(false);
      }
    };

    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setShowUserMenu(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showUserMenu]);

  return (
    <header
      id="main-header"
      className="sticky top-0 z-40 w-full border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md"
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo (Semantic Button) */}
        <button
          id="brand-logo"
          type="button"
          onClick={() => {
            onChangeView('analysis');
            onReset();
          }}
          aria-label="PERMITTRON Home — Return to feasibility form"
          className="flex items-center gap-3 text-left transition-opacity hover:opacity-90 rounded-lg p-1"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-500/40 bg-gradient-to-br from-amber-500/20 to-zinc-900 text-amber-400 shadow-sm shadow-amber-500/10">
            <Clapperboard className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-lg font-bold tracking-wider text-zinc-100">
                PERMITTRON
              </span>
              <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-amber-400">
                Cinema Engine
              </span>
            </div>
            <p className="hidden text-xs text-zinc-400 md:block">
              Know if your location is actually shootable.
            </p>
          </div>
        </button>

        {/* Feature Navigation Switcher */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-1 rounded-2xl border border-zinc-800 bg-zinc-900/90 p-1"
        >
          <button
            type="button"
            onClick={() => onChangeView('analysis')}
            aria-current={activeView === 'analysis' ? 'page' : undefined}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-mono font-medium transition-all ${
              activeView === 'analysis'
                ? 'bg-amber-500 text-zinc-950 font-bold shadow-sm'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Film className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Feasibility</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeView('maps')}
            aria-current={activeView === 'maps' ? 'page' : undefined}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-mono font-medium transition-all ${
              activeView === 'maps'
                ? 'bg-blue-600 text-white font-bold shadow-sm'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Compass
              className={`h-3.5 w-3.5 ${activeView === 'maps' ? 'text-white' : 'text-blue-400'}`}
              aria-hidden="true"
            />
            <span>Maps Grounding</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeView('chat')}
            aria-current={activeView === 'chat' ? 'page' : undefined}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-mono font-medium transition-all ${
              activeView === 'chat'
                ? 'bg-purple-600 text-white font-bold shadow-sm'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <MessageSquare
              className={`h-3.5 w-3.5 ${activeView === 'chat' ? 'text-white' : 'text-purple-400'}`}
              aria-hidden="true"
            />
            <span>Gemini Chat</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeView('voice')}
            aria-current={activeView === 'voice' ? 'page' : undefined}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-mono font-medium transition-all ${
              activeView === 'voice'
                ? 'bg-emerald-600 text-white font-bold shadow-sm'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Radio
              className={`h-3.5 w-3.5 ${activeView === 'voice' ? 'text-white' : 'text-emerald-400'}`}
              aria-hidden="true"
            />
            <span>Live Voice</span>
          </button>
        </nav>

        {/* Integration Badges & Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Saved Projects Button */}
          <button
            type="button"
            onClick={onOpenProjects}
            aria-label={`Open saved projects drawer (${savedProjects.length} saved)`}
            className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 text-xs font-mono text-zinc-200 hover:border-amber-500/40 hover:text-white transition-all"
          >
            <FolderKanban className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span className="hidden sm:inline">Projects</span>
            {user && savedProjects.length > 0 && (
              <span className="rounded-full bg-amber-500/20 text-amber-300 px-1.5 py-0.2 text-[10px] font-bold">
                {savedProjects.length}
              </span>
            )}
          </button>

          {/* Firebase Authentication Button */}
          {!user ? (
            <button
              type="button"
              onClick={() => void signIn()}
              className="flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-mono font-semibold text-amber-300 hover:bg-amber-500 hover:text-zinc-950 transition-all shadow-sm"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Google Sign-In</span>
            </button>
          ) : (
            <div ref={menuContainerRef} className="relative">
              <button
                type="button"
                onClick={() => setShowUserMenu((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={showUserMenu}
                aria-label="Account menu"
                className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/90 p-1.5 text-xs text-zinc-200 hover:border-zinc-700 transition-all"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User profile avatar'}
                    className="h-6 w-6 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-zinc-950 font-bold text-xs"
                  >
                    {(user.displayName || user.email || 'U')[0].toUpperCase()}
                  </div>
                )}
                <span className="hidden md:inline max-w-[100px] truncate text-xs font-medium">
                  {user.displayName?.split(' ')[0] || user.email?.split('@')[0]}
                </span>
              </button>

              {showUserMenu && (
                <div
                  role="menu"
                  aria-label="Account options"
                  className="absolute right-0 top-full z-50 mt-2 w-56 rounded-2xl border border-zinc-800 bg-zinc-900 p-2 shadow-2xl"
                >
                  <div className="px-3 py-2 border-b border-zinc-800">
                    <p className="font-medium text-xs text-zinc-200 truncate">
                      {user.displayName || 'Filmmaker'}
                    </p>
                    <p className="text-[11px] text-zinc-400 truncate">{user.email}</p>
                    <span className="mt-1 inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-mono text-amber-400">
                      Firebase Firestore Synced
                    </span>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowUserMenu(false);
                      onOpenProjects();
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-800 hover:text-white"
                  >
                    <FolderKanban className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                    <span>My Saved Projects ({savedProjects.length})</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowUserMenu(false);
                      void signOut();
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-red-400 hover:bg-red-950/30"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {hasResults && (
            <button
              id="btn-new-analysis"
              type="button"
              onClick={() => {
                onChangeView('analysis');
                onReset();
              }}
              disabled={isAnalyzing}
              className="flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-700 hover:text-white disabled:opacity-50"
            >
              <Film className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">New Search</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="flex lg:hidden items-center justify-around border-t border-zinc-800 bg-zinc-950/90 px-2 py-1.5"
      >
        <button
          type="button"
          onClick={() => onChangeView('analysis')}
          aria-current={activeView === 'analysis' ? 'page' : undefined}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-mono ${
            activeView === 'analysis' ? 'text-amber-400 font-bold' : 'text-zinc-400'
          }`}
        >
          <Film className="h-4 w-4" aria-hidden="true" />
          <span>Feasibility</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeView('maps')}
          aria-current={activeView === 'maps' ? 'page' : undefined}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-mono ${
            activeView === 'maps' ? 'text-blue-400 font-bold' : 'text-zinc-400'
          }`}
        >
          <Compass className="h-4 w-4" aria-hidden="true" />
          <span>Maps</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeView('chat')}
          aria-current={activeView === 'chat' ? 'page' : undefined}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-mono ${
            activeView === 'chat' ? 'text-purple-400 font-bold' : 'text-zinc-400'
          }`}
        >
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          <span>Chat</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeView('voice')}
          aria-current={activeView === 'voice' ? 'page' : undefined}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-mono ${
            activeView === 'voice' ? 'text-emerald-400 font-bold' : 'text-zinc-400'
          }`}
        >
          <Radio className="h-4 w-4" aria-hidden="true" />
          <span>Live Voice</span>
        </button>
      </nav>
    </header>
  );
};
