import React, { useState, useRef, useEffect } from 'react';
import { Navbar } from './components/Navbar.js';
import { HeroSection } from './components/HeroSection.js';
import { AnalysisForm } from './components/AnalysisForm.js';
import { ResearchProgress } from './components/ResearchProgress.js';
import { FeasibilityDashboard } from './components/FeasibilityDashboard.js';
import { PermitTable } from './components/PermitTable.js';
import { TimelineGantt } from './components/TimelineGantt.js';
import { RegulationsAndInsurance } from './components/RegulationsAndInsurance.js';
import { AlternativeLocations } from './components/AlternativeLocations.js';
import { SourceTransparency } from './components/SourceTransparency.js';
import { InteractiveMapView } from './components/InteractiveMapView.js';
import { FeeEstimatorView } from './components/FeeEstimatorView.js';
import { PermitDocumentsView } from './components/PermitDocumentsView.js';
import { MapsGroundingView } from './components/MapsGroundingView.js';
import { GeminiChatbotView } from './components/GeminiChatbotView.js';
import { LiveVoiceView } from './components/LiveVoiceView.js';
import { SavedProjectsDrawer } from './components/SavedProjectsDrawer.js';
import { ProductionInput, AnalysisResponse } from './types.js';
import { useAuth } from './context/AuthContext.js';
import { authorizedFetch, SavedProjectRecord } from './lib/firebase.js';
import {
  AlertCircle,
  AlertTriangle,
  Sparkles,
  Globe2,
  Clapperboard,
  MessageSquare,
  LogIn,
} from 'lucide-react';

const STEP_INDEX_MAP: Record<string, number> = {
  detecting_jurisdictions: 0,
  location_agent: 1,
  searching_parallel: 2,
  permit_agent: 2,
  regulation_agent: 3,
  insurance_agent: 4,
  timeline_engine: 5,
  feasibility_engine: 6,
  alternative_agent: 7,
  logistics_and_budget: 7,
  completed: 8,
};

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  if (typeof err === 'string' && err.trim()) {
    return err;
  }
  return fallback;
}

export default function App() {
  const { user, signIn, ensureSignedIn, saveCurrentProject } = useAuth();
  const [productionInput, setProductionInput] = useState<ProductionInput | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [requiresAuthError, setRequiresAuthError] = useState(false);

  // Active view: 'analysis' | 'maps' | 'chat' | 'voice'
  const [activeView, setActiveView] = useState<'analysis' | 'maps' | 'chat' | 'voice'>('analysis');
  const [isProjectsDrawerOpen, setIsProjectsDrawerOpen] = useState(false);

  // Live stream state
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [activeQueries, setActiveQueries] = useState<string[]>([]);
  const [discoveredSources, setDiscoveredSources] = useState<
    Array<{ title: string; url: string; source: string }>
  >([]);
  const [activeDetail, setActiveDetail] = useState<string>('');
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');

  const formSectionRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const scrollToForm = () => {
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSaveCurrentProject = async () => {
    if (!analysisResult) return;
    await saveCurrentProject(analysisResult);
  };

  const handleSelectSavedProject = (proj: SavedProjectRecord) => {
    if (proj.analysisData) {
      if (proj.analysisData.input) setProductionInput(proj.analysisData.input);
      setAnalysisResult(proj.analysisData);
      setActiveView('analysis');
      setLiveAnnouncement(`Loaded saved project ${proj.title}`);
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 200);
    }
  };

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const runAnalysis = async (input: ProductionInput) => {
    // Prevent duplicate concurrent requests by aborting any prior in-flight analysis
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setProductionInput(input);
    setError(null);
    setRequiresAuthError(false);

    try {
      await ensureSignedIn();
    } catch {
      setRequiresAuthError(true);
      setError('Please sign in with Google to run live feasibility analysis.');
      setLiveAnnouncement('Authentication required to run location analysis.');
      return;
    }

    setIsAnalyzing(true);
    setAnalysisResult(null);
    setCurrentStepIndex(0);
    setActiveQueries([]);
    setDiscoveredSources([]);
    setActiveDetail('Initializing PERMITTRON agent pipeline...');
    setLiveAnnouncement(`Starting feasibility analysis for ${input.location}`);

    try {
      const response = await authorizedFetch('/api/analyze/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const errBody = await response.json().catch(() => ({} as { error?: string }));
        if (response.status === 401) {
          setRequiresAuthError(true);
          const authErr = new Error(
            errBody.error || 'Your session token is invalid or expired. Please sign in again.'
          ) as Error & { isAuthError?: boolean };
          authErr.isAuthError = true;
          throw authErr;
        }
        throw new Error(
          errBody.error || `HTTP ${response.status}: Failed to establish live analysis stream.`
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamCompleted = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() || '';

        for (const block of blocks) {
          if (!block.trim()) continue;
          const eventMatch = block.match(/event:\s*([^\n]+)/);
          const dataMatch = block.match(/data:\s*([^\n]+)/);

          if (eventMatch && dataMatch) {
            const eventType = eventMatch[1].trim();
            const dataStr = dataMatch[1].trim();

            let parsed: Record<string, unknown>;
            try {
              parsed = JSON.parse(dataStr) as Record<string, unknown>;
            } catch (jsonErr) {
              console.warn('Failed to parse SSE event data block:', jsonErr);
              continue;
            }

            if (eventType === 'step') {
              const step = typeof parsed.step === 'string' ? parsed.step : '';
              if (step && typeof STEP_INDEX_MAP[step] === 'number') {
                setCurrentStepIndex(STEP_INDEX_MAP[step]);
              }
              if (typeof parsed.detail === 'string') {
                setActiveDetail(parsed.detail);
              }
            } else if (eventType === 'query_dispatched' && typeof parsed.query === 'string') {
              const queryText = parsed.query;
              setActiveQueries((prev) => [...prev, queryText]);
            } else if (eventType === 'source_found') {
              const src = parsed as { title?: string; url?: string; source?: string };
              if (src.title && src.url) {
                setDiscoveredSources((prev) => [
                  ...prev,
                  {
                    title: src.title || 'Source',
                    url: src.url || '',
                    source: src.source || 'Source',
                  },
                ]);
              }
            } else if (eventType === 'complete') {
              streamCompleted = true;
              const resultData = parsed as unknown as AnalysisResponse;
              setAnalysisResult(resultData);
              setIsAnalyzing(false);
              setLiveAnnouncement(
                `Feasibility analysis complete: ${resultData.feasibility.feasibility_score}% (${resultData.feasibility.status})`
              );
              setTimeout(() => {
                resultsRef.current?.scrollIntoView({ behavior: 'smooth' });
              }, 300);
            } else if (eventType === 'error') {
              const msg =
                typeof parsed.message === 'string'
                  ? parsed.message
                  : 'Stream reported analysis error';
              throw new Error(msg);
            }
          }
        }
      }

      if (!streamCompleted && !controller.signal.aborted) {
        throw new Error('Analysis stream closed before completion.');
      }
    } catch (streamErr: unknown) {
      if (controller.signal.aborted) {
        return;
      }

      const streamMsg = getErrorMessage(streamErr, '');
      const isAuthFailure =
        streamMsg === 'AUTH_REQUIRED' ||
        Boolean((streamErr as { isAuthError?: boolean } | null)?.isAuthError);
      if (isAuthFailure) {
        setRequiresAuthError(true);
        setError(
          streamMsg === 'AUTH_REQUIRED'
            ? 'Please sign in with Google to run live feasibility analysis.'
            : streamMsg
        );
        setLiveAnnouncement('Authentication error. Please sign in again.');
        setIsAnalyzing(false);
        return;
      }

      console.warn('SSE stream notice, attempting standard JSON request:', streamMsg);

      try {
        const fallbackRes = await authorizedFetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
          signal: controller.signal,
        });

        if (!fallbackRes.ok) {
          if (fallbackRes.status === 401) {
            setRequiresAuthError(true);
          }
          const errData = await fallbackRes.json().catch(() => ({} as { error?: string }));
          throw new Error(errData.error || `Server responded with status ${fallbackRes.status}`);
        }

        const data: AnalysisResponse = (await fallbackRes.json()) as AnalysisResponse;
        setAnalysisResult(data);
        setIsAnalyzing(false);
        setLiveAnnouncement(
          `Feasibility analysis complete: ${data.feasibility.feasibility_score}% (${data.feasibility.status})`
        );
        setTimeout(() => {
          resultsRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 300);
      } catch (fallbackErr: unknown) {
        if (controller.signal.aborted) {
          return;
        }
        const msg = getErrorMessage(
          fallbackErr,
          'Failed to complete production feasibility analysis.'
        );
        if (msg === 'AUTH_REQUIRED') {
          setRequiresAuthError(true);
          setError('Please sign in with Google to run live feasibility analysis.');
        } else {
          setError(msg);
        }
        setLiveAnnouncement(`Analysis error: ${msg}`);
        setIsAnalyzing(false);
      }
    }
  };

  const handleReset = () => {
    abortControllerRef.current?.abort();
    setIsAnalyzing(false);
    setAnalysisResult(null);
    setError(null);
    setRequiresAuthError(false);
    scrollToForm();
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 selection:bg-amber-500 selection:text-zinc-950">
      {/* Skip Link for Keyboard & Screen Reader Users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-amber-500 focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-bold focus:text-zinc-950 focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Screen-Reader Live Region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Navigation */}
      <Navbar
        onReset={handleReset}
        isAnalyzing={isAnalyzing}
        hasResults={Boolean(analysisResult)}
        activeView={activeView}
        onChangeView={setActiveView}
        onOpenProjects={() => setIsProjectsDrawerOpen(true)}
      />

      {/* Saved Projects Drawer */}
      <SavedProjectsDrawer
        isOpen={isProjectsDrawerOpen}
        onClose={() => setIsProjectsDrawerOpen(false)}
        onSelectProject={handleSelectSavedProject}
      />

      <main id="main-content" tabIndex={-1} className="relative pb-24 focus:outline-none">
        {/* Maps Grounding View */}
        {activeView === 'maps' && (
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <MapsGroundingView
              initialLocation={
                analysisResult?.location?.formatted_name ||
                productionInput?.location ||
                'Central Park, New York, NY'
              }
              coordinates={analysisResult?.location?.coordinates}
            />
          </div>
        )}

        {/* Gemini Chatbot View */}
        {activeView === 'chat' && (
          <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
            <GeminiChatbotView productionContext={analysisResult || productionInput} />
          </div>
        )}

        {/* Live Voice API View */}
        {activeView === 'voice' && (
          <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
            <LiveVoiceView />
          </div>
        )}

        {/* Primary Feasibility Analysis View */}
        {activeView === 'analysis' && (
          <>
            {!analysisResult && <HeroSection onScrollToForm={scrollToForm} />}

            {/* Input Form Section */}
            <div ref={formSectionRef} className="py-8">
              <AnalysisForm
                onSubmit={runAnalysis}
                isAnalyzing={isAnalyzing}
                initialValues={productionInput || undefined}
              />
            </div>

            {/* Error Alert */}
            {error && (
              <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6 lg:px-8">
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-2xl border border-red-500/50 bg-red-950/40 p-4 text-red-200"
                >
                  <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="flex-1">
                    <h2 className="font-mono text-sm font-bold text-red-300">Analysis Notice</h2>
                    <p className="text-xs text-red-200/90 mt-1">{error}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      {(requiresAuthError || !user) && (
                        <button
                          type="button"
                          onClick={async () => {
                            await signIn();
                            setRequiresAuthError(false);
                            setError(null);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 font-mono text-xs font-bold text-zinc-950 hover:bg-amber-400"
                        >
                          <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sign In with Google</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setRequiresAuthError(false);
                        }}
                        className="text-xs font-mono font-semibold underline hover:text-white"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Live Research Progress Indicator */}
            {isAnalyzing && (
              <ResearchProgress
                currentStepIndex={currentStepIndex}
                activeQueries={activeQueries}
                discoveredSources={discoveredSources}
                activeDetail={activeDetail}
              />
            )}

            {/* Full Analysis Results Dashboard */}
            {analysisResult && (
              <div ref={resultsRef} className="space-y-12">
                {/* Partial-Service Warning Banner */}
                {analysisResult.warnings && analysisResult.warnings.length > 0 && (
                  <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div
                      role="status"
                      className="rounded-2xl border border-amber-500/40 bg-amber-950/30 p-4 text-amber-200"
                    >
                      <div className="flex items-start gap-3">
                        <AlertTriangle
                          className="h-5 w-5 text-amber-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div>
                          <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-amber-300">
                            Verification &amp; Research Advisories
                          </h2>
                          <ul className="mt-1.5 list-disc pl-4 space-y-1 text-xs text-amber-200/90">
                            {analysisResult.warnings.map((w, idx) => (
                              <li key={idx}>{w}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 1. Feasibility Score & Killer Alert */}
                <FeasibilityDashboard
                  data={analysisResult}
                  onScrollToSection={scrollToSection}
                  onSaveToCloud={handleSaveCurrentProject}
                  onOpenMapsGrounding={() => {
                    setActiveView('maps');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />

                {/* 2. Interactive GIS Logistics & Airspace Map */}
                {analysisResult.mapping_data && (
                  <section
                    id="gis-map-section"
                    aria-label="Interactive GIS Logistics and Airspace Map"
                    className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
                  >
                    <InteractiveMapView
                      mappingData={analysisResult.mapping_data}
                      locationName={
                        analysisResult.location.formatted_name || analysisResult.input.location
                      }
                      shootType={analysisResult.input.shootType}
                      hasDrone={Boolean(analysisResult.input.requirements.drone)}
                      hasRoadUsage={Boolean(analysisResult.input.requirements.roadUsage)}
                    />
                  </section>
                )}

                {/* 3. Itemized Municipal Fee & Production Budget Estimator */}
                {analysisResult.fee_estimate && (
                  <section
                    id="fee-estimator-section"
                    aria-label="Estimated Municipal Fee and Budget Calculator"
                    className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
                  >
                    <FeeEstimatorView
                      feeEstimate={analysisResult.fee_estimate}
                      locationName={
                        analysisResult.location.formatted_name || analysisResult.input.location
                      }
                      shootDurationDays={analysisResult.input.shootDurationDays}
                      crewSize={analysisResult.input.crewSize}
                    />
                  </section>
                )}

                {/* 4. Official Permit Paperwork, COI Spec & Checklist Package */}
                {analysisResult.document_package && (
                  <section
                    id="permit-documents-section"
                    aria-label="Permit Application Drafts and Filing Checklist"
                    className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
                  >
                    <PermitDocumentsView
                      documentPackage={analysisResult.document_package}
                      locationName={
                        analysisResult.location.formatted_name || analysisResult.input.location
                      }
                      shootDate={analysisResult.input.shootDate}
                    />
                  </section>
                )}

                {/* 5. Official Permit Table & Modal */}
                <PermitTable permits={analysisResult.permits} />

                {/* 6. Deterministic Business-Day Gantt Lead-Time Timeline */}
                <TimelineGantt
                  timeline={analysisResult.timeline}
                  shootDate={analysisResult.input.shootDate}
                />

                {/* 7. Regulations & Insurance Matrix */}
                <RegulationsAndInsurance
                  regulations={analysisResult.regulations}
                  insurance={analysisResult.insurance_requirements}
                />

                {/* 8. Recommended Alternative Locations & Head-to-Head Comparison */}
                <AlternativeLocations
                  alternatives={analysisResult.alternatives}
                  originalData={analysisResult}
                  onSelectAlternative={(altName) => {
                    if (productionInput) {
                      void runAnalysis({ ...productionInput, location: altName });
                    }
                  }}
                />

                {/* 9. Parallel Web Search Audit Trail & Sources */}
                <SourceTransparency sources={analysisResult.sources} />
              </div>
            )}
          </>
        )}
      </main>

      {/* Cinematic Footer */}
      <footer className="border-t border-zinc-800 bg-zinc-950/80 py-12 text-center">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="flex items-center gap-2">
              <Clapperboard className="h-5 w-5 text-amber-400" aria-hidden="true" />
              <span className="font-mono text-sm font-bold tracking-wider text-zinc-200">
                PERMITTRON
              </span>
              <span className="text-zinc-600" aria-hidden="true">•</span>
              <span className="text-xs text-zinc-400">
                Autonomous Location Feasibility for Filmmakers
              </span>
            </div>

            <div className="flex items-center gap-4 text-xs text-zinc-400">
              <span className="flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
                Gemini 4 Hydrogen Engine
              </span>
              <span className="text-zinc-700" aria-hidden="true">|</span>
              <span className="flex items-center gap-1">
                <Globe2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                Parallel Web Search API
              </span>
            </div>
          </div>
          <p className="mt-6 text-xs text-zinc-400">
            PERMITTRON distinguishes verified municipal web sources from AI syntheses and modeled estimates. Always confirm final applications directly with official film offices before dispatching crew.
          </p>
        </div>
      </footer>

      {/* Floating Gemini Chatbot Quick Trigger */}
      {activeView !== 'chat' && (
        <button
          type="button"
          onClick={() => {
            setActiveView('chat');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          aria-label="Open Gemini AI Permitting Chatbot"
          className="fixed bottom-6 right-6 z-40 flex items-center gap-2 rounded-full border border-purple-500/40 bg-purple-600 px-4 py-3 font-mono text-xs font-bold text-white shadow-xl shadow-purple-950/50 hover:bg-purple-500 hover:scale-105 transition-all"
        >
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          <span>Ask Gemini AI</span>
        </button>
      )}
    </div>
  );
}
