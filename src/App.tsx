import React, { useState, useRef } from 'react';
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
import { SavedProjectRecord } from './lib/firebase.js';
import { AlertCircle, Film, Sparkles, Globe2, Clapperboard, MessageSquare } from 'lucide-react';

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

export default function App() {
  const { user, saveProject } = useAuth();
  const [productionInput, setProductionInput] = useState<ProductionInput | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Active view: 'analysis' | 'maps' | 'chat' | 'voice'
  const [activeView, setActiveView] = useState<'analysis' | 'maps' | 'chat' | 'voice'>('analysis');
  const [isProjectsDrawerOpen, setIsProjectsDrawerOpen] = useState(false);

  // Live stream state
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [activeQueries, setActiveQueries] = useState<string[]>([]);
  const [discoveredSources, setDiscoveredSources] = useState<Array<{ title: string; url: string; source: string }>>([]);
  const [activeDetail, setActiveDetail] = useState<string>('');

  const formSectionRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const scrollToForm = () => {
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSaveCurrentProject = async () => {
    if (!analysisResult) return;
    const projectRecord: SavedProjectRecord = {
      id: analysisResult.id || `proj-${Date.now()}`,
      userId: user?.uid || 'guest',
      title: `${analysisResult.location.formatted_name || analysisResult.input.location} Shoot`,
      location: analysisResult.location.formatted_name || analysisResult.input.location,
      jurisdiction: analysisResult.jurisdictions?.[0]?.name || 'Municipal Film Bureau',
      analysisData: analysisResult,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await saveProject(projectRecord);
  };

  const handleSelectSavedProject = (proj: SavedProjectRecord) => {
    if (proj.analysisData) {
      if (proj.analysisData.input) setProductionInput(proj.analysisData.input);
      setAnalysisResult(proj.analysisData);
      setActiveView('analysis');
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
    setProductionInput(input);
    setIsAnalyzing(true);
    setError(null);
    setAnalysisResult(null);
    setCurrentStepIndex(0);
    setActiveQueries([]);
    setDiscoveredSources([]);
    setActiveDetail('Initializing PERMITTRON agent pipeline...');

    // Attempt streaming SSE first
    try {
      const response = await fetch('/api/analyze/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });

      if (!response.ok || !response.body) {
        throw new Error(`HTTP ${response.status}: Failed to establish live analysis stream.`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const block of lines) {
          if (!block.trim()) continue;
          const eventMatch = block.match(/event:\s*([^\n]+)/);
          const dataMatch = block.match(/data:\s*([^\n]+)/);

          if (eventMatch && dataMatch) {
            const eventType = eventMatch[1].trim();
            const dataStr = dataMatch[1].trim();

            try {
              const data = JSON.parse(dataStr);

              if (eventType === 'step') {
                if (data.step && typeof STEP_INDEX_MAP[data.step] === 'number') {
                  setCurrentStepIndex(STEP_INDEX_MAP[data.step]);
                }
                if (data.detail) {
                  setActiveDetail(data.detail);
                }
              } else if (eventType === 'query_dispatched') {
                setActiveQueries((prev) => [...prev, data.query]);
              } else if (eventType === 'source_found') {
                setDiscoveredSources((prev) => [...prev, data]);
              } else if (eventType === 'complete') {
                setAnalysisResult(data);
                setIsAnalyzing(false);
                setTimeout(() => {
                  resultsRef.current?.scrollIntoView({ behavior: 'smooth' });
                }, 300);
              } else if (eventType === 'error') {
                throw new Error(data.message || 'Stream reported analysis error');
              }
            } catch (jsonErr) {
              console.warn('Failed to parse SSE event data block:', jsonErr, block);
            }
          }
        }
      }
    } catch (streamErr: any) {
      console.warn('SSE stream failed or completed with fallback, attempting standard JSON request:', streamErr);

      // Fallback to standard POST /api/analyze
      try {
        const fallbackRes = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });

        if (!fallbackRes.ok) {
          const errData = await fallbackRes.json().catch(() => ({}));
          throw new Error(errData.error || `Server responded with status ${fallbackRes.status}`);
        }

        const data: AnalysisResponse = await fallbackRes.json();
        setAnalysisResult(data);
        setIsAnalyzing(false);
        setTimeout(() => {
          resultsRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 300);
      } catch (fallbackErr: any) {
        console.warn('Analysis fallback notice:', fallbackErr);
        setError(fallbackErr.message || 'Failed to complete production feasibility analysis.');
        setIsAnalyzing(false);
      }
    }
  };

  const handleReset = () => {
    setAnalysisResult(null);
    setError(null);
    scrollToForm();
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 selection:bg-amber-500 selection:text-zinc-950">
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

      <main className="relative pb-24">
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
            {/* Hero Section */}
            {!analysisResult && (
              <HeroSection
                onScrollToForm={scrollToForm}
              />
            )}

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
                <div className="flex items-start gap-3 rounded-2xl border border-red-500/50 bg-red-950/40 p-4 text-red-200">
                  <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-mono text-sm font-bold text-red-300">Analysis Error</h4>
                    <p className="text-xs text-red-200/90 mt-1">{error}</p>
                    <button
                      type="button"
                      onClick={() => setError(null)}
                      className="mt-2 text-xs font-mono font-semibold underline hover:text-white"
                    >
                      Dismiss
                    </button>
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
              <section id="gis-map-section" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <InteractiveMapView
                  mappingData={analysisResult.mapping_data}
                  locationName={analysisResult.location.formatted_name || analysisResult.input.location}
                  shootType={analysisResult.input.shootType}
                  hasDrone={Boolean(analysisResult.input.requirements.drone)}
                  hasRoadUsage={Boolean(analysisResult.input.requirements.roadUsage)}
                />
              </section>
            )}

            {/* 3. Itemized Municipal Fee & Production Budget Estimator */}
            {analysisResult.fee_estimate && (
              <section id="fee-estimator-section" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <FeeEstimatorView
                  feeEstimate={analysisResult.fee_estimate}
                  locationName={analysisResult.location.formatted_name || analysisResult.input.location}
                  shootDurationDays={analysisResult.input.shootDurationDays}
                  crewSize={analysisResult.input.crewSize}
                />
              </section>
            )}

            {/* 4. Official Permit Paperwork, COI Spec & Checklist Package */}
            {analysisResult.document_package && (
              <section id="permit-documents-section" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <PermitDocumentsView
                  documentPackage={analysisResult.document_package}
                  locationName={analysisResult.location.formatted_name || analysisResult.input.location}
                  shootDate={analysisResult.input.shootDate}
                />
              </section>
            )}

            {/* 5. Official Permit Table & Modal */}
            <PermitTable permits={analysisResult.permits} />

            {/* 3. Deterministic Gantt Lead-Time Timeline */}
            <TimelineGantt
              timeline={analysisResult.timeline}
              shootDate={analysisResult.input.shootDate}
            />

            {/* 4. Regulations & Insurance Matrix */}
            <RegulationsAndInsurance
              regulations={analysisResult.regulations}
              insurance={analysisResult.insurance_requirements}
            />

            {/* 5. Recommended Alternative Locations & Head-to-Head Comparison */}
            <AlternativeLocations
              alternatives={analysisResult.alternatives}
              originalData={analysisResult}
              onSelectAlternative={(altName) => {
                if (productionInput) {
                  runAnalysis({ ...productionInput, location: altName });
                }
              }}
            />

            {/* 6. Parallel Web Search Audit Trail & Sources */}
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
              <Clapperboard className="h-5 w-5 text-amber-400" />
              <span className="font-mono text-sm font-bold tracking-wider text-zinc-200">
                PERMITTRON
              </span>
              <span className="text-zinc-600">•</span>
              <span className="text-xs text-zinc-400">
                Autonomous Location Feasibility for Filmmakers
              </span>
            </div>

            <div className="flex items-center gap-4 text-xs text-zinc-400">
              <span className="flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-blue-400" />
                Google Cloud AI Hackathon
              </span>
              <span className="text-zinc-700">|</span>
              <span className="flex items-center gap-1">
                <Globe2 className="h-3.5 w-3.5 text-emerald-400" />
                Parallel Web Search API
              </span>
            </div>
          </div>
          <p className="mt-6 text-[11px] text-zinc-600">
            PERMITTRON gathers municipal data using autonomous agents. Always confirm final applications directly with official film offices before dispatching crew.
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
          className="fixed bottom-6 right-6 z-40 flex items-center gap-2 rounded-full border border-purple-500/40 bg-purple-600 px-4 py-3 font-mono text-xs font-bold text-white shadow-xl shadow-purple-950/50 hover:bg-purple-500 hover:scale-105 transition-all"
          title="Open Gemini Permitting Chatbot"
        >
          <MessageSquare className="h-4 w-4" />
          <span>Ask Gemini AI</span>
        </button>
      )}
    </div>
  );
}
