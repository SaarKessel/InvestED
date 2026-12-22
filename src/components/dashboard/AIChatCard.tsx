import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { learningPrompt } from "@/lib/learningPrompt";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { isCareerLaunchRequest } from "@/lib/career/chatRoute";
import { CopilotMark } from "./CopilotMark";
import { Check, Clipboard, Mic, Square, RotateCcw, Volume2, VolumeX, ArrowUp, Paperclip, ChartNoAxesCombined } from "lucide-react";
import { useLanguage, LanguageOverride } from "@/context/languageContext";
import { ChatAssetCards } from "./ChatAssetCards";
import { ChatCalculationCard } from "./ChatCalculationCard";
import { ChatComparisonTable } from "./ChatComparisonTable";
import { ChatNewsList } from "./ChatNewsList";
import { ChatAuthGate } from "./ChatAuthGate";
import { GateShowcase } from "./GateShowcase";
import type { OrbLang } from "./VoiceOrb";
import { useAuth } from "@/context/useAuth";
import { deleteConversation, listConversations, loadMessages, type ChatConversation } from "@/lib/copilot/chatHistory";
import { ChatHistoryQueue } from "@/lib/copilot/chatHistoryQueue";
import { historySnapshot } from "@/lib/copilot/historySnapshot";
import { ChatSiteLaunch } from "./ChatSiteLaunch";
import { isOfficialNewsQuestion, formatRssNews } from "@/lib/news/newsAsk";
import type { RssNewsResult } from "@/lib/news/rssClient";
import { ToolResultCards } from "./resultCards";
import { runTool } from "@/lib/intelligence/tools";
import type { Provenance } from "@/lib/intelligence/envelope";
import { ChatChartCard } from "./ChatChartCard";
import { ChatCompareChart } from "./ChatCompareChart";
import { ChatToolPanel } from "./ChatToolPanel";
import { ChatToolMenu, type ChatToolMenuHandle } from "./ChatToolMenu";
import { toolForPath } from "./chatTools";
import { BOT_WORKSPACE_PATH, PAPER_REPLAY_ENABLED } from "@/lib/algo/botWorkspaceEntry";
import { openingLine } from "@/lib/copilot/toolKeywords";
import { ChatConceptPractice } from "./ChatConceptPractice";
import { isAdviceRefusal } from "@/lib/copilot/multiPart";
import { ChatRelated } from "./ChatRelated";
import { ChatAlsoAsked } from "./ChatAlsoAsked";
import { ChatTrace } from "./ChatTrace";
import { formatAgentResult, parseAgentRequest } from "@/lib/intelligence/superAgents";
import { formatRisk, knownTickers, parseRiskRequest, tickersIn, BENCHMARK, type RiskDeskResult } from "@/lib/risk/riskDesk";
import { runPlan, shouldOrchestrate, TASK_TIMEOUT_MS } from "@/lib/copilot/orchestrate";
import { planQuestion, type Plan } from "@/lib/copilot/planner";
import { calculateWithPrior, isArithmeticReference, verifiedScalar } from "@/lib/copilot/resultChaining";
import { parseHistoricalClose, type HistoricalClose } from "@/lib/copilot/historicalClose";
import { needsDatedCompanyPrice, needsSingleCompany, type CompanyNewsResult, type QuoteResult } from "@/lib/copilot/companyDesk";
import { symbolFromText } from "@/lib/copilot/dividendDesk";
import { unsupportedFxRequest } from "@/lib/copilot/fxDesk";
import { unsupportedWbRequest } from "@/lib/copilot/worldBankDesk";
import { mentionsExactSales, sourceGate } from "@/lib/copilot/exactSalesSource";
import pinnedSales from "@/lib/copilot/exactSalesPinnedFacts.json";
import { clarificationText, planExplicitRequest } from "@/lib/copilot/engineRelease";
import { isUnknownAnswer, notKnownText } from "@/lib/copilot/groundedAnswer";
import { allowsConceptEvidence, retrieve, type Passage } from "@/lib/search/retrieve";
import { critique, findConflicts } from "@/lib/intelligence/critique";
import { describePlan, decompose, splitParts } from "@/lib/copilot/decompose";
import { recordTrace } from "@/lib/intelligence/traceStore";
import { isDeepRequest, runDeepResearch, stepsForLevel, stripTrigger } from "@/lib/copilot/deepResearch";
import { describeRun } from "@/lib/copilot/plan";
import { checkClaims, dataCheckLine, OUTCOME_LINE, outcomeOf, unknownLinks } from "@/lib/intelligence/claims";
import { relevantNotes, recallLine } from "@/lib/memory/noteRecall";
import { defaultMemoryApi } from "@/lib/memory/memoryApi";
import { downloadText, printHtml, toCsv, toPrintHtml } from "@/lib/copilot/exportChat";
import { briefHeader, conceptOfTheDay, isDailyBrief } from "@/lib/copilot/dailyBrief";
import { askNext, gradeAnswer, isExamStart, newExamState, parseExamAnswer } from "@/lib/copilot/examDesk";
import { buildQuizBank } from "@/lib/quizBank";
import { parseMemoryCommand } from "@/lib/memory/memoryCommands";
import { runMemoryCommand } from "@/lib/memory/memoryChat";
import { ChatSidebar, type SidebarMode } from "./ChatSidebar";
import { isSaved, loadSaved, removeSaved, toggleSaved, type SavedAnswer } from "@/lib/copilot/savedAnswers";
import { ChatLinkedText } from "./ChatLinkedText";
import { HomeMarketStrip } from "./HomeMarketStrip";
import { type TraceStep } from "@/lib/copilot/planner";
import { routeRequest } from "@/lib/intelligence/router";
import { VoiceOrb } from "./VoiceOrb";
import { DotLive } from "./DotLive";
import { useTheme } from "@/hooks/useTheme";
import { checkFile, giveConsent, hasConsent } from "@/lib/copilot/fileAnalysis";
import { askAboutFile, prepareFile, type PreparedFile } from "@/lib/copilot/fileClient";
import { readLevel, saveLevel, setActiveLevel, type Level } from "@/lib/copilot/levels";
import { ChatSidePanel } from "./ChatSidePanel";
import { panelIndexFor, useWide } from "./chatPanelState";
import { resolveSiteIntent, SITE_CAPABILITIES, type SiteCapability } from "@/lib/copilot/siteCapabilities";
import { ChatDepth } from "./ChatDepth";
import { depthSections } from "@/lib/copilot/depth";
import { getAgent, readPickedAgent, routeAgent } from "@/lib/agents";
import { parseSymbolQuestion, type SymbolInfo } from "@/lib/copilot/symbolDesk";
import type { MarketEventResult } from "@/lib/simulator/marketEvents";
import { type ScenarioPart } from "@/lib/copilot/scenarioDesk";
import { type WbResult } from "@/lib/copilot/worldBankDesk";
import { type MacroResult } from "@/lib/copilot/macroDesk";
import { type EtfResult } from "@/lib/copilot/etfDesk";
import type { LedgerResult } from "@/lib/predictions/ledgerDesk";
import type { OosDeskResult } from "@/lib/copilot/oosDesk";
import type { CopyFundResult } from "@/lib/copilot/copyFundDesk";
import { type DividendResult } from "@/lib/copilot/dividendDesk";
import { type FilingsResult } from "@/lib/copilot/filingsDesk";
import { type EarningsAnswer } from "@/lib/copilot/earningsDesk";
import { SavedComparisonPanel } from "./ChatSecComparisonCard";
import { decodeSnapshot } from "@/lib/sec/compareSnapshot";
import { type CompareResult as SecCompareResult } from "@/lib/sec/compareDesk";
import { type FxResult } from "@/lib/copilot/fxDesk";
import { type MathDeskResult } from "@/lib/copilot/mathDesk";
import { ChatLearnPath } from "./ChatLearnPath";
import { ChatKnowledge, FeedbackButtons } from "./ChatKnowledge";
import { searchChatKnowledge } from "@/lib/knowledge/knowledgeClient";
import { wantsKnowledgeLookup, type KnowledgeItem } from "@/lib/knowledge/knowledge";
import { looksLikeLearningPathRequest } from "@/lib/copilot/learnDesk";
import { type CalcDeskResult } from "@/lib/copilot/calcDesk";
import { loadDataDesk, type DataDeskResult } from "@/lib/copilot/dataDesk";
import { ChatStrategyCard } from "./ChatStrategyCard";
import { ChatStrategyFitCard } from "./ChatStrategyFitCard";
import { speak, cleanForSpeech, stopSpeaking, unlockSpeech, getSynth, type SpeakResult } from "@/lib/copilot/speechOutput";
import { appendDictation, getSpeechRecognition, joinTranscript, speechLocale, voiceProblem, isIOS, type SpeechRecognitionLike, type VoiceProblem } from "@/lib/copilot/voiceInput";
import { useAnalysis } from "@/context/useAnalysis";
import type { CopilotResponse } from "@/lib/copilotResponse";
import { Loader } from "@/components/ui/easyui/Loader";

/** Minimum BM25 score for a retrieved passage to be shown; weaker matches are noise. */
const MIN_RETRIEVE_SCORE = 3;
interface Message { exactSales?: Extract<Awaited<ReturnType<typeof sourceGate>>, {kind:"exact"}>; ledger?: LedgerResult | null; dividends?: DividendResult | null; copyfund?: CopyFundResult | null; oos?: OosDeskResult | null; retrieved?: Passage[]; prov?: Provenance; agent?: { id: string | null; switchTo?: string }; deep?: { steps: number; reworded: boolean }; trace?: TraceStep[]; role: "user" | "copilot"; fileNote?: string; fromFile?: boolean; text: string; response?: CopilotResponse; careerLaunch?: boolean; siteCaps?: SiteCapability[]; desk?: DataDeskResult; calc?: CalcDeskResult; math?: MathDeskResult; fx?: FxResult | null; fxFailed?: boolean; symbol?: SymbolInfo; wb?: WbResult | null; filings?: FilingsResult | null; earnings?: EarningsAnswer | null; comparesec?: SecCompareResult | null; etf?: EtfResult | null; macro?: MacroResult | null; scenario?: ScenarioPart[]; marketsim?: MarketEventResult; historicalclose?: HistoricalClose | null; quote?: QuoteResult | null; companynews?: CompanyNewsResult | null; learnPath?: boolean; question?: string; knowledge?: KnowledgeItem[]; }

export function AIChatCard({ workstation = false, onHomeEngage, homeTint, suspended = false }: { workstation?: boolean; onHomeEngage?: () => void; homeTint?: string; suspended?: boolean } = {}) {
  const { t, language, setLanguage } = useLanguage();
  const { setTheme } = useTheme();
  const { askCopilot, isAnalyzing, reset } = useAnalysis();
  const botIdRef = useRef<string | undefined>(undefined);
  const historyRef = useRef<{ q: string; a: string }[]>([]);
  const navigate = useNavigate();
  const location = useLocation();
  const toolOpen = toolForPath(location.pathname) !== null;
  const { user, guest, loading: authLoading, signOut, exitGuest } = useAuth();
  const examRef = useRef(newExamState());
  const memoryApi = useMemo(() => (user ? defaultMemoryApi(user.id) : undefined), [user]);
  const historyQueue = useRef(new ChatHistoryQueue());
  const ownerEpoch = useRef(0);
  const ownerId = user?.id ?? null;
  const conversationOwner = useRef(ownerId);
  const savedCount = useRef(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [saved, setSaved] = useState<SavedAnswer[]>([]);
  useEffect(() => { setSaved(user ? loadSaved(user.id) : []); }, [user]);
  const [question, setQuestion] = useState("");
  const homeTyping = useRef(false);
  const [learnPrompt, setLearnPrompt] = useState<string | null>(null);
  const [hashSnapshot, setHashSnapshot] = useState<SecCompareResult | null>(() => {
    const match = location.hash.match(/#comparison=([A-Za-z0-9_-]+)/);
    return match ? decodeSnapshot(match[1]) : null;
  });
  useEffect(() => {
    const onHash = () => {
      const match = window.location.hash.match(/#comparison=([A-Za-z0-9_-]+)/);
      setHashSnapshot(match ? decodeSnapshot(match[1]) : null);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const [messages, setMessages] = useState<Message[]>([]);
  const [dismissedPanel, setDismissedPanel] = useState<number | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const SpeechCtor = getSpeechRecognition();
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<VoiceProblem>(null);
  const [voiceCode, setVoiceCode] = useState<string | null>(null);
  const [voiceTrace, setVoiceTrace] = useState<string[]>([]);
  const vtrace = (step: string) => setVoiceTrace((cur) => [...cur.slice(-5), step]);
  const voiceNote = !SpeechCtor ? t("voice_unsupported") : voiceError ? t(voiceError === "permission" ? "voice_error" : voiceError === "service" && isIOS() ? "voice_service_ios" : `voice_${voiceError}`) : null;
  const explicitBusy = useRef(false);
  const explicitTurn = useRef(0);
  const lastScalar = useRef<number | null>(null);
  const lastCompany = useRef<{ symbol: string; name?: string } | null>(null);
  const scalarEpoch = useRef(0);
  const [isExplicitBusy, setExplicitBusy] = useState(false);
  function cancelExplicitTurn() {
    explicitTurn.current++;
    lastScalar.current = null;
    lastCompany.current = null;
    scalarEpoch.current++;
    explicitBusy.current = false;
    setExplicitBusy(false);
  }
  const menuRef = useRef<ChatToolMenuHandle>(null);
  const [toolQuery, setToolQuery] = useState<string | null>(null);
  const slashQuery = question.startsWith("/") ? question.slice(1) : null;
  const closeTools = () => { setToolQuery(null); setQuestion((q) => q.startsWith("/") ? "" : q); };
  const composerRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (location.pathname !== "/chat" || !(user || guest)) return;
    const prompt = learningPrompt(location.state, language === "he" ? "he" : "en");
    if (!prompt) return;
    setLearnPrompt(prompt);
    navigate("/chat", { replace: true, state: null });
  }, [guest, language, location.pathname, location.state, navigate, user]);

  const fileInput = useRef<HTMLInputElement>(null);
  const [fileBusy, setFileBusy] = useState(false);
  const [pendingFile, setPendingFile] = useState<PreparedFile | null>(null);
  const [fileNote, setFileNote] = useState<string | null>(null);
  const [consentAsk, setConsentAsk] = useState(false);
  const [consented, setConsented] = useState(() => hasConsent());
  function openFilePicker() { if (!consented) { setConsentAsk(true); return; } fileInput.current?.click(); }
  async function onFileChosen(file: File | undefined) {
    if (!file) return;
    const problem = checkFile(file);
    if (problem) { setFileNote(t(problem === "type" ? "file_bad_type" : "file_too_big")); return; }
    const prepared = await prepareFile(file).catch(() => null);
    if (!prepared) { setFileNote(t("file_too_big")); return; }
    setFileNote(null); setPendingFile(prepared);
  }
  const [pickedAgent, setPickedAgent] = useState<string | null>(() => readPickedAgent(user?.id));
  useEffect(() => { setPickedAgent(readPickedAgent(user?.id)); }, [user?.id]);
  const [level, setLevel] = useState<Level>(() => readLevel(user?.id));
  useEffect(() => { setLevel(readLevel(user?.id)); }, [user?.id]);
  useEffect(() => { setActiveLevel(level); }, [level]);
  const changeLevel = (l: Level) => { if (saveLevel(user?.id, l)) setLevel(l); };
  const [talk, setTalk] = useState(false);
  const [dotOpen, setDotOpen] = useState(false);
  const [voiceLang, setVoiceLang] = useState<OrbLang | null>(null);
  const [heard, setHeard] = useState("");
  const orbLang: OrbLang = voiceLang ?? (language === "he" ? "he" : "en");
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [speechNote, setSpeechNote] = useState<SpeakResult | null>(null);
  const [dotNeedsSignIn, setDotNeedsSignIn] = useState(false);
  const talkRef = useRef(false); talkRef.current = talk;
  const canSpeak = !!getSynth();
  function speakMessage(text: string, index: number | null) {
    const r = speak(text, () => { setSpeakingIdx(null); if (talkRef.current && SpeechCtor) window.setTimeout(() => { if (talkRef.current) toggleVoiceRef.current?.(); }, 350); });
    setSpeechNote(r === "started" ? null : r); setSpeakingIdx(r === "started" ? index : null);
  }
  const toggleVoiceRef = useRef<(() => void) | null>(null);
  const sendRef = useRef<((raw: string) => Promise<void>) | null>(null);
  function changeVoiceLang(l: OrbLang) { setVoiceLang(l); voiceLangRef.current = l; fallbackLang.current = null; if (listening) { dictated.current = ""; recognitionRef.current?.stop(); window.setTimeout(() => { if (talkRef.current) toggleVoiceRef.current?.(); }, 400); } }
  function toggleTalk() { setHeard(""); if (talk) setDotNeedsSignIn(false); if (talk) { setTalk(false); stopSpeaking(); setSpeakingIdx(null); recognitionRef.current?.stop(); } else { unlockSpeech(); setTalk(true); if (SpeechCtor && !listening) toggleVoice(); } }
  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => () => recognitionRef.current?.stop(), []);
  const wantListening = useRef(false);
  const voiceLangRef = useRef<OrbLang | null>(null); voiceLangRef.current = voiceLang;
  const fallbackLang = useRef<string | null>(null);
  const dictated = useRef("");
  function startRecognition(base: string) {
    if (!SpeechCtor) return;
    vtrace("new recognizer");
    const rec = new SpeechCtor();
    rec.onstart = () => vtrace("onstart"); rec.onaudiostart = () => vtrace("audio on"); rec.onspeechstart = () => vtrace("speech heard"); rec.onnomatch = () => vtrace("no match");
    rec.lang = fallbackLang.current ?? speechLocale(voiceLangRef.current ?? language); rec.interimResults = true; rec.continuous = false;
    rec.onresult = (event) => {
      const said = appendDictation(base, joinTranscript(event.results));
      dictated.current = said; setHeard(joinTranscript(event.results));
      if (talkRef.current) return;
      setQuestion(said);
    };
    rec.onerror = (e) => {
      vtrace(`error: ${e?.error ?? "unknown"}`);
      // iOS can answer service-not-allowed for a language its recognizer lacks. Try English once so the cause is visible and English users are served.
      if ((e?.error === "service-not-allowed" || e?.error === "language-not-supported") && !fallbackLang.current && rec.lang.startsWith("he")) { fallbackLang.current = "en-US"; vtrace("retry en-US"); recognitionRef.current = null; window.setTimeout(() => { try { startRecognition(dictated.current || base); } catch { setVoiceError("service"); setVoiceCode("service-not-allowed"); wantListening.current = false; setListening(false); } }, 0); return; }
      setVoiceCode(e?.error ?? "unknown"); wantListening.current = false; setVoiceError(voiceProblem(e?.error)); setListening(false); };
    rec.onend = () => {
      if (recognitionRef.current !== rec) return; // replaced by the English retry
      vtrace("onend");
      // Browsers stop after a short pause; a long question keeps going until the user taps stop.
      if (wantListening.current && !talkRef.current) { try { startRecognition(dictated.current || base); return; } catch { /* fall through */ } }
      const said = dictated.current; wantListening.current = false; setListening(false);
      if (talkRef.current && said.trim()) { setQuestion(""); void sendRef.current?.(said); }
    };
    recognitionRef.current = rec;
    vtrace("calling start()");
    rec.start();
    vtrace("start() returned");
  }
  function toggleVoice() {
    vtrace(SpeechCtor ? "tap" : "tap: no SpeechRecognition in this browser");
    if (!SpeechCtor) return;
    if (listening) { wantListening.current = false; recognitionRef.current?.stop(); return; }
    setVoiceError(null); setVoiceCode(null); dictated.current = ""; wantListening.current = true;
    try { startRecognition(question); setListening(true); } catch (err) { wantListening.current = false; setVoiceError("permission"); setVoiceCode(`start() threw: ${err instanceof Error ? err.name + " " + err.message : String(err)}`.slice(0, 120)); vtrace("start() threw"); }
  }
  // Change the account boundary before queuing any pending render's messages.
  useEffect(() => {
    if (conversationOwner.current === ownerId) return;
    conversationOwner.current = ownerId;
    ownerEpoch.current++;
    cancelExplicitTurn();
    historyQueue.current = new ChatHistoryQueue();
    savedCount.current = messages.length;
    setHistoryOpen(false);
    setConversations([]);
  }, [ownerId, messages]);
  useEffect(() => {
    if (!ownerId || messages.length <= savedCount.current) return;
    const pending = messages.slice(savedCount.current);
    const epoch = ownerEpoch.current;
    savedCount.current = messages.length;
    void historyQueue.current.append(pending.map(historySnapshot), () => epoch === ownerEpoch.current).catch(() => { /* History is best-effort. */ });
  }, [messages, ownerId]);
  const modes: SidebarMode[] = [
    { id: "learn", label: t("mode_learn"), prompt: t("mode_learn_prompt") },
    { id: "calc", label: t("mode_calc"), prompt: t("mode_calc_prompt") },
    { id: "market", label: t("mode_market"), prompt: t("mode_market_prompt") },
    { id: "deep", label: t("mode_deep"), prompt: t("mode_deep_prompt") },
  ];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!suspended && !workstation && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setQuestion("/"); composerRef.current?.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [suspended, workstation]);
  async function toggleHistory() {
    const next = !historyOpen; setHistoryOpen(next);
    if (next) {
      const epoch = ownerEpoch.current;
      try {
        await historyQueue.current.flush();
        if (epoch !== ownerEpoch.current) return;
        const list = await listConversations();
        if (epoch === ownerEpoch.current) setConversations(list);
      } catch { if (epoch === ownerEpoch.current) setConversations([]); }
    }
  }
  async function openConversation(id: string) {
    const epoch = ownerEpoch.current;
    try {
      const stored = await loadMessages(id);
      if (epoch !== ownerEpoch.current) return;
      cancelExplicitTurn();
      historyQueue.current = new ChatHistoryQueue(id); savedCount.current = stored.length; reset();
      setMessages(stored.map((m) => ({ role: m.role, text: m.text }))); setHistoryOpen(false);
    } catch { /* ignore */ }
  }
  async function removeConversation(id: string) {
    const epoch = ownerEpoch.current;
    try {
      await historyQueue.current.flush();
      if (epoch !== ownerEpoch.current) return;
      await deleteConversation(id);
      if (epoch !== ownerEpoch.current) return;
      setConversations((c) => c.filter((x) => x.id !== id));
      if (historyQueue.current.id === id) clearConversation();
    } catch { /* ignore */ }
  }
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); }, [messages, isAnalyzing]);

  const exportable = () => messages.filter((m) => m.text).map((m) => ({ role: m.role, text: m.text }));
  function exportCsv() { downloadText("invested-chat.csv", "text/csv;charset=utf-8", toCsv(exportable(), language === "he" ? "he" : "en")); }
  function exportPdf() { const he = language === "he"; printHtml(toPrintHtml(exportable(), he ? "he" : "en", he ? "שיחה עם InvestED+" : "InvestED+ conversation", he ? "יוצא מהמסך. לא ייעוץ השקעות." : "Exported from the screen. Not investment advice.")); }
  function submit(event: FormEvent) { event.preventDefault(); if (slashQuery !== null) { menuRef.current?.keyDown("Enter"); return; } closeTools(); void send(question); }
  async function send(raw: string) {
    const text = raw.trim();
    if ((!text && !pendingFile) || isAnalyzing || explicitBusy.current) return;
    const epoch = ++scalarEpoch.current;
    const priorScalar = lastScalar.current;
    lastScalar.current = null;
    setQuestion("");
    // Recent exchanges (verbatim, user-visible) give the rephrase layer tone and reference context.
    { const pairs: { q: string; a: string }[] = [];
      for (let i = messages.length - 1; i > 0 && pairs.length < 3; i--) {
        const a = messages[i], q = messages[i - 1];
        if (a.role === "copilot" && q.role === "user" && a.text && q.text) pairs.unshift({ q: q.text.slice(0, 400), a: a.text.slice(0, 400) });
      }
      historyRef.current = pairs; }
    if (pendingFile) {
      const file = pendingFile; setPendingFile(null);
      setMessages((current) => [...current, { role: "user", text: text || file.name, fileNote: file.name }]);
      setFileBusy(true);
      const reply = await askAboutFile(file, text, language === "he" ? "he" : "en");
      setFileBusy(false);
      setMessages((current) => [...current, { role: "copilot", text: reply ?? t("file_failed"), fromFile: reply !== null }]);
      return;
    }
    { const r = routeAgent(text, pickedAgent); botIdRef.current = r.agentId ?? undefined; setMessages((current) => [...current, { role: "user", text, agent: { id: r.agentId, switchTo: r.suggestSwitchTo } }]); }
    if (isDailyBrief(text)) { const d = new Date(), lang3 = language === "he" ? "he" : "en"; setMessages((current) => [...current, { role: "copilot", text: briefHeader(d, lang3) }]); await send(conceptOfTheDay(d, lang3).ask); await send(lang3 === "he" ? "מובילי השוק" : "market movers"); const a = askNext(examRef.current, buildQuizBank(t), lang3); examRef.current = a.state; setMessages((current) => [...current, { role: "copilot", text: a.text }]); return; }
    { const ex = examRef.current; const pick = ex.current ? parseExamAnswer(text, ex.current.options.length) : null; const lang2 = language === "he" ? "he" : "en";
      if (ex.current && pick !== null) { const qid = ex.current.id, was = ex.missed.includes(qid); const g = gradeAnswer(ex, pick, lang2); examRef.current = g.state; setMessages((current) => [...current, { role: "copilot", text: g.text }]);
        const nowMissed = g.state.missed.includes(qid); if (nowMissed && !was) void memoryApi?.noteMissedQuiz(qid).catch(() => {}); if (!nowMissed && was) void memoryApi?.clearMissedQuiz(qid).catch(() => {}); return; }
      if (isExamStart(text)) { if (ex.asked === 0 && !ex.current && memoryApi) { const old = await memoryApi.missedQuiz().catch(() => [] as string[]); const known = new Set(buildQuizBank(t).map((b) => b.id)); examRef.current = { ...examRef.current, missed: old.filter((id) => known.has(id)) }; }
        const a = askNext(examRef.current, buildQuizBank(t), lang2); examRef.current = a.state; setMessages((current) => [...current, { role: "copilot", text: a.text }]); return; } }
    { const mc = parseMemoryCommand(text); if (mc) { const reply = await runMemoryCommand(mc, memoryApi, language === "he" ? "he" : "en"); setMessages((current) => [...current, { role: "copilot", text: reply }]); return; } }
    await dispatch(text, priorScalar, epoch);
  }
  function chainedReply(text: string, prior: number | null): { message: Message; scalar: number | null } {
    const he = /[א-ת]/.test(text);
    const math = calculateWithPrior(prior, text);
    if (!math) return { message: { role: "copilot", text: clarificationText("dependency", he ? "he" : "en") }, scalar: null };
    const source = { en: "Previous arithmetic result and fixed math parser", he: "תוצאת החישוב הקודם ומנתח חשבון קבוע" };
    return { message: { role: "copilot", text: math.ok ? (he ? "המשכתי מתוצאת החישוב הקודם:" : "I used the previous calculation result:") : (he ? "לא התקבלה תוצאה לחישוב הזה." : "This calculation has no result."), math, prov: math.ok ? { state: "calculated", source } : undefined }, scalar: math.ok ? math.value ?? null : null };
  }
  async function strictSalesReply(text: string): Promise<Message | null> {
    const sales = await sourceGate(text, async (ticker) => pinnedSales[ticker]);
    if (sales.kind === "pass") return null;
    const he = /[א-ת]/.test(text);
    if (sales.kind === "concept") {
      const definition = he
        ? "מכירות נטו הן מכירות לאחר ניכוי החזרות והנחות. לדוגמה, אם המכירות היו 100 דולר וההחזרות וההנחות היו 10 דולר, המכירות נטו הן 90 דולר. המונח מחזור מכירות לא תמיד מציין אם מדובר בברוטו או בנטו, לכן בודקים את הכותרת בדוח."
        : "Net sales are sales after returns and discounts. For example, $100 in gross sales minus $10 in returns and discounts leaves $90 in net sales.";
      const extra = sales.topic === "profit" ? (he ? " רווח נקי הוא מה שנותר אחרי ההוצאות והמסים, והוא יכול לכלול גם סעיפים שאינם מכירות." : " Net profit accounts for expenses, taxes and other income; it is not net sales.")
        : sales.topic === "total" ? (he ? " סך ההכנסות עשוי לכלול מקורות נוספים מעבר למכירות נטו. קוראים את השורה המדויקת בכל דוח." : " Total revenue can include sources beyond net sales. Use the exact line in the statement.") : "";
      return { role: "copilot", text: definition + extra };
    }
    if (sales.kind === "withhold") return { role: "copilot", text: he ? "אין לי נתון מכירות נטו מאומת לבקשה הזו. לא אציג נתון הכנסות במקומו." : "I don't have a verified net sales figure for that request. I won't substitute revenue." };
    const name = sales.ticker === "AAPL" ? (he ? "אפל" : "Apple") : (he ? "וולמארט" : "Walmart");
    const value = new Intl.NumberFormat("en-US").format(sales.value);
    return { role: "copilot", exactSales: sales, text: he ? `המכירות נטו של ${name} בשנת הכספים 2026: ${value} דולר, כפי שדווח בדוח השנתי.` : `${name} reported ${value} USD in net sales for fiscal year 2026.` };
  }
  /** Long questions with an engine part run as an ordered plan; everything else is answered as one question. */
  async function dispatch(text: string, priorScalar: number | null, epoch: number) {
    if (mentionsExactSales(text)) {
      // Preserve only a clearly independent, bounded calculation. Never use a sales figure
      // as an arithmetic input, and never send an unverified sales part to another route.
      const parts = !isDeepRequest(text) && text.length <= 1800 ? splitParts(text) : [];
      const salesPart = parts.length === 2 ? parts.findIndex(mentionsExactSales) : -1;
      if (salesPart !== -1 && !mentionsExactSales(parts[1 - salesPart])) {
        const mathText = parts[1 - salesPart];
        const mathPlan = planQuestion(mathText);
        if (mathPlan.route === "math" && mathPlan.math?.ok) {
          const sales = await strictSalesReply(parts[salesPart]);
          if (sales && scalarEpoch.current === epoch) {
            const calculated: Message[] = [];
            await answerOne(mathText, message => calculated.push(message), mathPlan);
            if (scalarEpoch.current === epoch) {
              setMessages(current => [...current, ...(salesPart === 0 ? [sales, ...calculated] : [...calculated, sales])]);
            }
          }
          return;
        }
      }
      const sales = await strictSalesReply(text);
      if (sales && scalarEpoch.current === epoch) setMessages(current => [...current, sales]);
      return;
    }
    if (!isDeepRequest(text)) {
      const explicit = planExplicitRequest(text, lastCompany.current?.symbol ?? null);
      if (explicit) {
        const turn = ++explicitTurn.current;
        const lang = /[א-ת]/.test(text) ? "he" : "en";
        const he = lang === "he";
        const push = (message: Message) => { if (explicitTurn.current === turn) setMessages((current) => [...current, message]); };
        let previous: number | null = null;
        explicitBusy.current = true;
        setExplicitBusy(true);
        try {
          for (const [i, step] of explicit.steps.entries()) {
            if (explicitTurn.current !== turn) return;
            const number = i + 1;
            push({ role: "copilot", text: `${he ? "חלק" : "Part"} ${number}/${explicit.steps.length}: ${step.text}` });
            if (step.clarification === "dependency") { const next = chainedReply(step.text, previous); previous = next.scalar; push(next.message); continue; }
            previous = null;
            if (step.clarification) { push({ role: "copilot", text: clarificationText(step.clarification, lang) }); continue; }
            const messages: Message[] = [];
            const outcome = await runPlan([{ index: 0, text: step.text, route: step.plan.route, tools: step.plan.tools }], async () => {
              await answerOne(step.text, (message) => { messages.push(message); }, step.plan);
            }, { timeoutMs: TASK_TIMEOUT_MS });
            if (outcome[0].status === "done") { messages.forEach(push); if (messages.length === 1) previous = verifiedScalar(step.text, messages[0].math, messages[0].prov); }
            else push({ role: "copilot", text: he ? "לא הצלחתי להשלים את החלק הזה. לא מוצגת תוצאה חלופית." : "I could not complete this part. No substitute result is shown." });
          }
          if (explicit.dropped) push({ role: "copilot", text: he ? `${explicit.dropped} חלקים נוספים לא עובדו. אפשר לשלוח אותם בנפרד.` : `${explicit.dropped} additional parts were not processed. You can ask them separately.` });
        } finally {
          if (explicitTurn.current === turn) { explicitBusy.current = false; setExplicitBusy(false); }
        }
        return;
      }
      if (needsDatedCompanyPrice(text, lastCompany.current?.symbol ?? null) && !parseHistoricalClose(text, lastCompany.current?.symbol ?? null)) {
        setMessages((current) => [...current, { role: "copilot", text: clarificationText("dated-price", /[א-ת]/.test(text) ? "he" : "en") }]);
        return;
      }
      if (isArithmeticReference(text)) {
        const next = chainedReply(text, priorScalar);
        lastScalar.current = next.scalar;
        setMessages((current) => [...current, next.message]);
        return;
      }
      { const ctxSym = lastCompany.current?.symbol ?? null;
        if (ctxSym && !symbolFromText(text) && !parseSymbolQuestion(text)) {
          const follow = planQuestion(text, ctxSym);
          if (follow.route === "historicalclose" || follow.route === "dividends" || follow.route === "quote" || follow.route === "companynews") {
            await answerOne(text, undefined, follow);
            await recallNotes(text);
            return;
          }
        } }
      const d = decompose(text);
      const unsupportedCountry = unsupportedWbRequest(text);
      if (unsupportedCountry || (unsupportedFxRequest(text) && !d.tasks.every((task) => task.route === "fx"))) {
        const he = /[א-ת]/.test(text);
        const guidance = unsupportedCountry
          ? clarificationText("wb-scope", he ? "he" : "en")
          : (he ? "כלי המטבעות ממיר סכום אחד בין שני מטבעות. לתאריך עבר, כתבו שנה-חודש-יום (YYYY-MM-DD). לא הצגתי שער חלופי לבקשה הזאת." : "The currency tool converts one amount between two currencies. For a past date, use YYYY-MM-DD. I haven't substituted a different rate for this request.");
        setMessages((current) => [...current, { role: "copilot", text: guidance }]);
        return;
      }
      if (shouldOrchestrate(text, d, planQuestion(text).route)) {
        const he = language === "he";
        if (d.tasks.some((task) => isDeepRequest(task.text))) {
          // Deep-research tasks update their own placeholder in place; run them one at a time.
          const outcomes = await runPlan(d.tasks, async (task) => {
            setMessages((current) => [...current, { role: "copilot", text: `${he ? "משימה" : "Task"} ${task.index + 1}/${d.tasks.length}: ${task.text}` }]);
            await answerOne(task.text);
          });
          const bad = outcomes.filter((o) => o.status !== "done");
          if (bad.length) setMessages((current) => [...current, { role: "copilot", text: he ? `לא הושלמו ${bad.length} משימות: ${bad.map((o) => o.task.index + 1).join(", ")}.` : `${bad.length} task(s) did not finish: ${bad.map((o) => o.task.index + 1).join(", ")}.` }]);
          return;
        }
        // Engine tasks answer independent sub-questions: run them in parallel, buffer each
        // task's messages, and flush whole tasks in order so the chat stays readable.
        const buffers: Message[][] = d.tasks.map(() => []);
        const settled: boolean[] = d.tasks.map(() => false);
        let flushed = 0;
        const flush = () => {
          while (flushed < d.tasks.length && settled[flushed]) {
            const buf = buffers[flushed];
            if (buf.length) setMessages((current) => [...current, ...buf]);
            flushed++;
          }
        };
        const outcomes = await runPlan(d.tasks, async (task) => {
          buffers[task.index].push({ role: "copilot", text: `${he ? "משימה" : "Task"} ${task.index + 1}/${d.tasks.length}: ${task.text}` });
          await answerOne(task.text, (m) => { buffers[task.index].push(m); });
        }, { concurrency: Math.min(4, d.tasks.length), onSettled: (o) => { settled[o.task.index] = true; flush(); } });
        flush();
        const bad = outcomes.filter((o) => o.status !== "done");
        if (bad.length) setMessages((current) => [...current, { role: "copilot", text: he ? `לא הושלמו ${bad.length} משימות: ${bad.map((o) => o.task.index + 1).join(", ")}.` : `${bad.length} task(s) did not finish: ${bad.map((o) => o.task.index + 1).join(", ")}.` }]);
        return;
      }
    }
    const turn = explicitTurn.current;
    const singlePlan = !isDeepRequest(text) ? planQuestion(text) : null;
    if (singlePlan?.route === "math") {
      await answerOne(text, (message) => {
        if (explicitTurn.current !== turn) return;
        if (scalarEpoch.current === epoch) lastScalar.current = verifiedScalar(text, message.math, message.prov);
        setMessages((current) => [...current, message]);
      }, singlePlan);
    } else await answerOne(text);
    await recallNotes(text);
  }
  /** Records route and timing for every answer (deep research records its own, with its self-check). Only a hash of the question is kept. */
  /** Consent-gated: shows saved notes that match the question, verbatim, after the answer. */
  async function recallNotes(text: string) {
    if (!memoryApi) return;
    try {
      const data = await memoryApi.exportMemory();
      if (!data.consent) return;
      const hit = relevantNotes(text, data.items.filter((i) => i.kind === "note").map((i) => String(i.value)));
      if (hit.length) setMessages((current) => [...current, { role: "copilot", text: recallLine(hit, language === "he" ? "he" : "en") }]);
    } catch { /* memory unavailable: say nothing */ }
  }
  async function answerOne(text: string, emit?: (m: Message) => void, planned?: Plan) {
    if (isDeepRequest(text)) return answerCore(text);
    const plan = planned ?? planQuestion(text);
    const started = Date.now();
    let ok = true;
    try { await answerCore(text, emit, planned); } catch (e) { ok = false; throw e; } finally {
      recordTrace({ at: Date.now(), route: plan.route, tools: plan.tools, ms: Date.now() - started, ok, failedChecks: ok ? [] : ["error"], live: "none", question: text });
    }
  }
  /** Official announcements from the allow-listed public RSS feeds, through the rssnews tool with a trace and data check. */
  async function answerNews(text: string, emit?: (m: Message) => void): Promise<boolean> {
    const push = emit ?? ((m: Message) => setMessages((current) => [...current, m]));
    if (!isOfficialNewsQuestion(text) || tickersIn(text).length > 0) return false;
    const out = await runTool<RssNewsResult>("rssnews", undefined, { agentId: pickedAgent });
    if (!out.ok && out.reason === "denied") return false;
    const lang = /[א-ת]/.test(text) ? "he" : "en";
    const trace: TraceStep[] = [
      { text: { en: "Recognized a question about official announcements.", he: "זיהיתי שאלה על הודעות רשמיות." } },
      { text: out.ok ? { en: "Read the public RSS feeds of the Federal Reserve, SEC, ECB and Bank of England through the site server. Only headlines, links, publishers and times are kept.", he: "קראתי את הזנות ה-RSS הציבוריות של הפדרל ריזרב, ה-SEC, הבנק המרכזי האירופי ובנק אנגליה דרך שרת האתר. נשמרים רק כותרות, קישורים, מפרסמים ושעות." } : { en: "The public RSS feeds did not answer, so no headlines are shown.", he: "הזנות ה-RSS הציבוריות לא ענו, ולכן לא מוצגות כותרות." } },
      { text: { en: "No model wrote or changed any headline.", he: "אף מודל לא כתב או שינה כותרת." } },
      ...(out.ok ? [{ text: dataCheckLine(out.result), trust: "ANALYSIS" as const }] : []),
    ];
    push( { role: "copilot", text: formatRssNews(out.ok ? out.result.value : null, lang), trace, question: text });
    return true;
  }
  /** Real risk numbers for named tickers. Returns false when nothing applies, so the normal path continues. */
  async function answerRisk(text: string, viaAgent: boolean, emit?: (m: Message) => void): Promise<boolean> {
    const push = emit ?? ((m: Message) => setMessages((current) => [...current, m]));
    const named = viaAgent ? tickersIn(text) : parseRiskRequest(text);
    if (!named || named.length === 0) return false;
    const tickers = await knownTickers(named);
    if (tickers.length === 0) return false;
    const lang = /[א-ת]/.test(text) ? "he" : "en";
    const out = await runTool<RiskDeskResult>("risk", tickers, { agentId: pickedAgent });
    if (!out.ok && out.reason === "denied") return false;
    const value: RiskDeskResult = out.ok ? out.result.value : { items: tickers.map((symbol) => ({ symbol, unavailable: true as const })), benchmark: BENCHMARK };
    const live = out.ok ? out.result.provenance.state : null;
    const trace: TraceStep[] = [
      { text: { en: `Recognized a risk question about ${tickers.join(", ")}.`, he: `זיהיתי שאלת סיכון על ${tickers.join(", ")}.` } },
      { text: out.ok ? { en: `Took about a year of daily closes from Yahoo Finance through the site server (${live === "live" ? "latest data" : "cached or older data"}) and ${BENCHMARK} as the benchmark for beta.`, he: `לקחתי כשנה של מחירי סגירה יומיים מ-Yahoo Finance דרך שרת האתר (${live === "live" ? "נתונים עדכניים" : "נתונים ממטמון או ישנים"}) ואת ${BENCHMARK} כמדד ייחוס לבטא.` } : { en: "No real price data came back, so nothing was calculated.", he: "לא חזרו נתוני מחיר אמיתיים, ולכן לא חושב דבר." }, trust: "DATA" },
      { text: { en: "Volatility, worst drop and beta were calculated by fixed code. No model wrote these numbers.", he: "תנודתיות, ירידה מקסימלית ובטא חושבו בקוד קבוע. אף מודל לא כתב את המספרים." }, trust: "CALCULATION" },
      ...(out.ok ? [{ text: dataCheckLine(out.result), trust: "ANALYSIS" as const }] : []),
    ];
    push( { role: "copilot", text: formatRisk(value, lang), trace, question: text });
    return true;
  }

  async function answerCore(text: string, emit?: (m: Message) => void, planned?: Plan) {
    const push = emit ?? ((m: Message) => setMessages((current) => [...current, m]));
    const agentReq = planned ? null : parseAgentRequest(text);
    if (agentReq && agentReq.agent.id === "risk" && await answerRisk(agentReq.question, true, emit)) return;
    if (!planned && !agentReq && await answerRisk(text, false, emit)) return;
    if (!planned && !agentReq && await answerNews(text, emit)) return;
    if (agentReq) {
      const lang = /[א-ת]/.test(agentReq.question) ? "he" : "en";
      const result = agentReq.agent.run(agentReq.question, lang);
      const trace: TraceStep[] = [
        { text: { en: `Handed the question to the ${agentReq.agent.title.en.toLowerCase()}.`, he: `העברתי את השאלה ל${agentReq.agent.title.he}.` } },
        { text: { en: "Took stored explanations and links between stored concepts. No web, no live data, no model.", he: "לקחתי הסברים שמורים וקשרים בין מושגים שמורים. בלי רשת, בלי נתונים חיים ובלי מודל." }, trust: "EDUCATIONAL" },
      ];
      push( { role: "copilot", text: formatAgentResult(result, lang), trace, question: agentReq.question });
      return;
    }
    if (isDeepRequest(text)) {
      const lang = /[א-ת]/.test(text) ? "he" : "en";
      const q = stripTrigger(text);
      const at = { i: -1 };
      setMessages((current) => { at.i = current.length; return [...current, { role: "copilot", text: t("deep_working") }]; });
      const started = Date.now();
      const result = await runDeepResearch(q, lang, (done, total, label) => setMessages((current) => current.map((m, i) => i === at.i ? { ...m, text: `${t("deep_working")} ${done}/${total}: ${label}` } : m)), undefined, level);
      const trace: TraceStep[] = [
        { text: { en: `Split the question into ${result.steps.length} known topics (max ${stepsForLevel(level)} on this level) and took the stored explanation for each, one after the other.`, he: `פיצלתי את השאלה ל-${result.steps.length} נושאים מוכרים (עד ${stepsForLevel(level)} ברמה הזו) ולקחתי לכל אחד את ההסבר השמור, בזה אחר זה.` }, trust: "EDUCATIONAL" },
        { text: result.reworded ? { en: "A free AI model reworded the joined text. The server rejected any new number or ticker.", he: "מודל AI חינמי ניסח מחדש את הטקסט המחובר. השרת פוסל כל מספר או סימול חדש." } : { en: "No AI rewording this time. The stored text is shown as written.", he: "בלי ניסוח מחדש הפעם. הטקסט השמור מוצג כפי שנכתב." }, trust: "ANALYSIS" },
        { text: { en: describePlan(decompose(q), "en"), he: describePlan(decompose(q), "he") }, trust: "EDUCATIONAL" },
        { text: describeRun(result.plan), trust: "EDUCATIONAL" },
      ];
      const review = result.text ? critique(result.text, { sources: result.steps.map((st) => ({ label: st.label, text: st.text })), lang, missingTopics: result.missing }) : null;
      if (result.text) {
        const srcTexts = result.steps.map((st) => st.text);
        const outcome = outcomeOf({ claims: checkClaims(result.text, srcTexts), conflicts: findConflicts(result.steps.map((st) => ({ label: st.label, text: st.text }))).length, badLinks: unknownLinks(result.text, srcTexts).length, audits: [], missing: result.missing.length });
        trace.push({ text: OUTCOME_LINE[outcome], trust: "ANALYSIS" });
      }
      if (review) trace.push({ text: review.ok ? { en: "Self-check passed: numbers match the sources, no advice or guarantee wording, language matches.", he: "בדיקה עצמית עברה: המספרים תואמים למקורות, אין ניסוח של ייעוץ או הבטחה, והשפה תואמת." } : { en: `Self-check flagged: ${review.failed.map((c) => c.note.en).join(" ")}`, he: `הבדיקה העצמית סימנה: ${review.failed.map((c) => c.note.he).join(" ")}` }, trust: "ANALYSIS" });
      recordTrace({ at: Date.now(), route: "deep", tools: [], ms: Date.now() - started, ok: review?.ok ?? false, failedChecks: review?.failed.map((c) => c.id) ?? ["empty"], live: "none", question: q });
      setMessages((current) => current.map((m, i) => i === at.i ? { role: "copilot", text: result.text ? result.text + (result.missing.length ? `\n\n${t("deep_missing")} ${result.missing.join(", ")}` : "") : t("deep_none"), trace: result.text ? trace : undefined, deep: result.text ? { steps: result.steps.length, reworded: result.reworded } : undefined, question: result.text ? q : undefined } : m));
      return;
    }
    const symQ = planned ? null : parseSymbolQuestion(text);
    if (symQ) {
      const symOut = await runTool<SymbolInfo>("symbol", symQ, { agentId: pickedAgent });
      const info = symOut.ok ? symOut.result.value : null;
      if (info && symOut.ok) {
        const trace: TraceStep[] = [
          { text: { en: "Recognized a question about a ticker.", he: "זיהיתי שאלה על סימול." } },
          { text: { en: "Looked it up in a static list built from FinanceDatabase. It holds names and types, not prices.", he: "חיפשתי ברשימה סטטית שנבנתה מ-FinanceDatabase. היא כוללת שמות וסוגים, בלי מחירים." }, trust: "KNOWLEDGE" },
          { text: { en: "No model wrote this.", he: "אף מודל לא כתב את זה." } }];
        lastCompany.current = { symbol: info.symbol, name: info.name };
        push( { role: "copilot", trace, text: /[א-ת]/.test(text) ? `${info.symbol} הוא ${info.kind === "equity" ? "סימול של מניה" : "סימול של קרן סל או קרן"}:` : `${info.symbol} is ${info.kind === "equity" ? "a stock" : "an ETF or fund"}:`, symbol: info, prov: symOut.result.provenance });
        return;
      }
    }
    if (needsSingleCompany(text)) {
      lastCompany.current = null;
      push({ role: "copilot", text: /[א-ת]/.test(text) ? "זיהיתי יותר מחברה אחת. על איזו חברה לשאול? אפשר לציין סימול." : "I found more than one company. Which one did you mean? You can give me a ticker." });
      return;
    }
    const plan = planned ?? routeRequest(text).plan;
    const trace = plan.trace;
    const keywordPath = plan.toolPath ?? null;
    const keywordTool = keywordPath ? toolForPath(keywordPath) : null;
    if (keywordPath && keywordTool) {
      push( { role: "copilot", trace, text: openingLine(text, keywordTool.tool?.labelKey) });
      navigate(keywordPath);
      return;
    }
    if (isCareerLaunchRequest(text)) {
      push( { role: "copilot", trace, text: t("career_chat_launch"), careerLaunch: true });
      return;
    }
    if (looksLikeLearningPathRequest(text)) {
      push( { role: "copilot", trace, text: t("learnpath_lead"), learnPath: true });
      return;
    }
    const site = resolveSiteIntent(text);
    if (site) {
      push( site.kind === "overview"
        ? { role: "copilot", trace, text: t("cap_overview"), siteCaps: SITE_CAPABILITIES }
        : { role: "copilot", trace, text: t("cap_open_lead"), siteCaps: site.matches });
      return;
    }
    const calcOut = plan.calc ? await runTool<CalcDeskResult>(plan.tools[0], text, { agentId: pickedAgent }) : null;
    const calc = calcOut && calcOut.ok ? calcOut.result.value : (plan.calc ?? null);
    if (calc) {
      push( { role: "copilot", trace, text: /[א-ת]/.test(text) ? "הנה התחזית מהמשפט שלך." : "Here is the projection from your sentence.", calc, prov: calcOut && calcOut.ok ? calcOut.result.provenance : undefined });
      return;
    }
    if (plan.scenario) {
      const scOut = await runTool(plan.tools[0], text, { agentId: pickedAgent });
      push( { role: "copilot", trace, text: /[א-ת]/.test(text) ? "חילקתי את השאלה לחלקים והנה כל חישוב:" : "I split your question into parts. Here is each calculation:", scenario: plan.scenario, prov: scOut.ok ? scOut.result.provenance : undefined });
      return;
    }
    if (plan.marketsim) {
      const simOut = await runTool<MarketEventResult>(plan.tools[0], plan.marketsim, { agentId: pickedAgent });
      const sim = simOut.ok ? simOut.result.value : null;
      push( { role: "copilot", trace, text: sim ? (/[א-ת]/.test(text) ? "תרחיש לימודי, לא נתונים אמיתיים. זו הדמיה של אירוע שוק מומצא על מדד דמיוני:" : "Educational scenario, not real data. This is a simulation of an invented market event on a fictional index:") : (/[א-ת]/.test(text) ? "לא הצלחתי להריץ את התרחיש המומצא." : "I could not run the invented scenario."), marketsim: sim ?? undefined, prov: simOut.ok ? simOut.result.provenance : undefined });
      return;
    }
    if (plan.ledger) {
      const ldOut = await runTool<LedgerResult>(plan.tools[0], plan.ledger, { agentId: pickedAgent });
      const ledger = ldOut.ok ? ldOut.result.value : null;
      const he = /[א-ת]/.test(text);
      push( { role: "copilot", trace, text: ledger ? (he ? "רשומת התחזיות שלכם. סימולציה לימודית, לא ייעוץ:" : "Your prediction ledger. Educational simulation, not advice:") : (he ? "לא הצלחתי לפתוח את רשומת התחזיות עכשיו. נסו שוב בעוד רגע." : "I could not open the prediction ledger right now. Try again in a moment."), ledger, prov: ldOut.ok ? ldOut.result.provenance : undefined });
      return;
    }
    if (plan.wb) {
      const wbOut = await runTool<WbResult>(plan.tools[0], plan.wb, { agentId: pickedAgent });
      const wb = wbOut.ok ? wbOut.result.value : null;
      push( { role: "copilot", trace, text: wb ? (/[א-ת]/.test(text) ? "הנה הנתון:" : "Here is the statistic:") : (/[א-ת]/.test(text) ? "לא הצלחתי לאמת נתון מהבנק העולמי לבקשה הזאת. לא החלפתי את השנה או המדינה שביקשתם." : "I could not verify World Bank data for this request. I have not substituted a different year or country."), wb, prov: wbOut.ok ? wbOut.result.provenance : undefined });
      return;
    }
    if (plan.filings) {
      const flOut = await runTool<FilingsResult>(plan.tools[0], plan.filings, { agentId: pickedAgent });
      const filings = flOut.ok ? flOut.result.value : null;
      const he = /[א-ת]/.test(text);
      push( { role: "copilot", trace: flOut.ok ? [...trace, { text: dataCheckLine(flOut.result), trust: "ANALYSIS" as const }] : trace, text: filings ? (he ? "הנה ההחזקות כפי שדווחו ל-SEC:" : "Here are the holdings as reported to the SEC:") : (he ? "לא הצלחתי לטעון עכשיו את הדוח מ-SEC, ולכן לא מציגה כלום. נסו שוב בעוד רגע." : "I could not load that filing from the SEC right now, so I am not showing anything. Try again in a moment."), filings, prov: flOut.ok ? flOut.result.provenance : undefined });
      return;
    }
    if (plan.comparesec) {
      const cOut = await runTool<SecCompareResult>(plan.tools[0], plan.comparesec, { agentId: pickedAgent });
      const comparesec = cOut.ok ? cOut.result.value : null;
      const he = /[א-ת]/.test(text);
      push({ role: "copilot", trace: cOut.ok && comparesec ? [...trace, { text: dataCheckLine(cOut.result), trust: "ANALYSIS" as const }] : trace.slice(0, 1),
        text: comparesec ? (he ? "הנה ההשוואה לפי הדוחות הרשמיים:" : "Here is the comparison from official filings:") : (he ? "לא הצלחתי לטעון את נתוני הדוחות מ-SEC עכשיו. נסו שוב בעוד רגע." : "I could not load the SEC filing data right now. Try again in a moment."),
        comparesec, prov: cOut.ok && comparesec ? cOut.result.provenance : undefined });
      return;
    }
    if (plan.earnings) {
      const eOut = await runTool<EarningsAnswer>(plan.tools[0], plan.earnings, { agentId: pickedAgent });
      const earnings = eOut.ok ? eOut.result.value : null;
      const he = /[א-ת]/.test(text);
      if (earnings?.company.ticker) lastCompany.current = { symbol: earnings.company.ticker, name: earnings.company.name.en };
      const computed = earnings?.margin || earnings?.compare;
      const verified = eOut.ok && earnings?.status === "ok";
      const lead = verified
        ? computed ? (he ? "הנה החישוב לפי הנתונים בדוח:" : "Here is the calculation using reported figures:")
          : (he ? "הנה הנתון כפי שדווח ל-SEC:" : "Here is the figure as reported to the SEC:")
        : earnings ? (he ? "אין נתון מאומת שאפשר להציג לבקשה הזו:" : "I cannot show a verified figure for this request:")
          : (he ? "לא הצלחתי לטעון את נתוני הדוחות מ-SEC עכשיו. נסו שוב בעוד רגע." : "I could not load the SEC filing data right now. Try again in a moment.");
      push({ role: "copilot", trace: verified ? [...trace, { text: dataCheckLine(eOut.result), trust: "ANALYSIS" as const }] : trace.slice(0, 1), text: lead, earnings, prov: verified ? eOut.result.provenance : undefined });
      return;
    }
    if (plan.oos) {
      const oosOut = await runTool<OosDeskResult>(plan.tools[0], plan.oos, { agentId: pickedAgent });
      const oos = oosOut.ok ? oosOut.result.value : null;
      const he = /[א-ת]/.test(text);
      push( { role: "copilot", trace, text: oos ? (he ? "סימולציה לימודית, לא ייעוץ. כך נראית הבדיקה מחוץ למדגם:" : "Educational simulation, not advice. Here is the out-of-sample check:") : (he ? "לא הצלחתי להריץ את הבדיקה עכשיו. נסו שוב בעוד רגע." : "I could not run the check right now. Try again in a moment."), oos, prov: oosOut.ok ? oosOut.result.provenance : undefined });
      return;
    }
    if (plan.copyfund) {
      const cfOut = await runTool<CopyFundResult>(plan.tools[0], plan.copyfund, { agentId: pickedAgent });
      const copyfund = cfOut.ok ? cfOut.result.value : null;
      const he = /[א-ת]/.test(text);
      push( { role: "copilot", trace, text: copyfund ? (he ? "סימולציה לימודית, לא ייעוץ. כך היה נראה ההעתקה של ה-13F:" : "Educational simulation, not advice. Here is how copying the 13F would have looked:") : (he ? "לא הצלחתי לטעון עכשיו את הדוח או את המחירים, ולכן לא מציגה כלום. נסו שוב בעוד רגע." : "I could not load the filing or the prices right now, so I am not showing anything. Try again in a moment."), copyfund, prov: cfOut.ok ? cfOut.result.provenance : undefined });
      return;
    }
    if (plan.macro) {
      const macroOut = await runTool<MacroResult>(plan.tools[0], plan.macro, { agentId: pickedAgent });
      const macro = macroOut.ok ? macroOut.result.value : null;
      const he = /[א-ת]/.test(text);
      push( { role: "copilot", trace: macroOut.ok ? [...trace, { text: dataCheckLine(macroOut.result), trust: "ANALYSIS" as const }] : trace, text: macro ? (he ? "הנה הנתון מהמקור הרשמי:" : "Here is the figure from the official source:") : (he ? "לא הצלחתי לטעון עכשיו את הנתון מהמקור הרשמי, ולכן לא מציגה כלום. נסו שוב בעוד רגע." : "I could not load that figure from the official source right now, so I am not showing anything. Try again in a moment."), macro, prov: macroOut.ok ? macroOut.result.provenance : undefined });
      return;
    }
    if (plan.historicalclose) {
      const he = /[א-ת]/.test(text);
      const out = await runTool<HistoricalClose>(plan.tools[0],plan.historicalclose,{agentId:pickedAgent});
      const historicalclose = out.ok ? out.result.value : null;
      lastCompany.current = {symbol:plan.historicalclose.symbol};
      const date = `\u2066${plan.historicalclose.date}\u2069`;
      push({role:"copilot", trace, text: historicalclose ? (he ? "מצאתי מחיר סגירה יומי לתאריך שביקשת:" : "I found the daily closing price for the date you asked for:") : (he ? `לא נמצא מחיר סגירה מאומת ל־${date}. לא אציג מחיר מיום אחר במקום.` : `No verified closing price was found for ${date}. I won't substitute a price from another date.`), historicalclose, prov:out.ok ? out.result.provenance : undefined});
      return;
    }
    if (plan.quote) {
      const he = /[א-ת]/.test(text);
      lastCompany.current = { symbol: plan.quote.symbol };
      const quoteOut = await runTool<QuoteResult>(plan.tools[0], plan.quote.symbol, { agentId: pickedAgent });
      const quote = quoteOut.ok ? quoteOut.result.value : null;
      if (quote) lastCompany.current = { symbol: quote.symbol, name: quote.name };
      push({ role: "copilot", trace, text: quote ? (he ? "הנה המחיר האחרון מהמקור, עם זמן הנתון:" : "Here is the latest provider figure, with its own timestamp:") : (he ? "לא הצלחתי לטעון עכשיו מחיר מאומת לסימול הזה, ולכן לא מציגה מספר. בדקו את הסימול ונסו שוב." : "I could not load a verified price for that symbol right now, so I am not showing a number. Check the ticker and try again."), quote, prov: quoteOut.ok ? quoteOut.result.provenance : undefined });
      return;
    }
    if (plan.companynews) {
      const he = /[א-ת]/.test(text);
      lastCompany.current = { symbol: plan.companynews.symbol };
      const newsOut = await runTool<CompanyNewsResult>(plan.tools[0], plan.companynews.symbol, { agentId: pickedAgent });
      const news = newsOut.ok ? newsOut.result.value : null;
      push({ role: "copilot", trace, text: news ? (he ? "תקציר הכותרות האחרונות. נקראו כותרות, תאריכים ומקורות בלבד, לא המאמרים המלאים:" : "A digest of the latest headlines. Only headlines, dates and sources were read, not the full articles:") : (he ? "לא מצאתי עכשיו כותרות מאומתות על החברה הזו, ולכן לא מציגה תקציר. נסו שוב בעוד זמן מה." : "I found no verified headlines for this company right now, so I am not showing a digest. Try again later."), companynews: news, prov: newsOut.ok ? newsOut.result.provenance : undefined });
      return;
    }
    if (plan.dividends) {
      const divOut = await runTool<DividendResult>(plan.tools[0], plan.dividends, { agentId: pickedAgent });
      const dividends = divOut.ok ? divOut.result.value : null;
      lastCompany.current = { symbol: plan.dividends.symbol, name: dividends?.name };
      const he = /[א-ת]/.test(text);
      push( { role: "copilot", trace: divOut.ok ? [...trace, { text: dataCheckLine(divOut.result), trust: "ANALYSIS" as const }] : trace, text: dividends ? (he ? "הנה הדיבידנדים ששולמו בפועל, ובנפרד הערכה למה שצפוי:" : "Here are the dividends actually paid, and separately an estimate of what to expect:") : (he ? "לא הצלחתי לטעון עכשיו נתוני דיבידנד לסימול הזה, ולכן לא מציגה כלום. בדקו את הסימול ונסו שוב." : "I could not load dividend data for that symbol right now, so I am not showing anything. Check the ticker and try again."), dividends, prov: divOut.ok ? divOut.result.provenance : undefined });
      return;
    }
    if (plan.etf) {
      const etfOut = await runTool<EtfResult>(plan.tools[0], plan.etf, { agentId: pickedAgent });
      const etf = etfOut.ok ? etfOut.result.value : null;
      const he = /[א-ת]/.test(text);
      push( { role: "copilot", trace: etfOut.ok ? [...trace, { text: dataCheckLine(etfOut.result), trust: "ANALYSIS" as const }] : trace, text: etf ? (he ? "הנה ההחזקות כפי שהקרן דיווחה ל-SEC:" : "Here are the holdings as the fund reported them to the SEC:") : (he ? "לא מצאתי דוח החזקות של SEC עבור הקרן הזו, או שהוא לא נטען עכשיו, ולכן לא מציגה כלום. קרנות מסוימות, כמו SPY, לא מגישות דוח כזה." : "I could not find or load an SEC holdings report for that fund, so I am not showing anything. Some funds, such as SPY, file no such report."), etf, prov: etfOut.ok ? etfOut.result.provenance : undefined });
      return;
    }
    if (plan.fx) {
      const fxOut = await runTool<FxResult>(plan.tools[0], plan.fx, { agentId: pickedAgent });
      const fx = fxOut.ok ? fxOut.result.value : null;
      push( { role: "copilot", trace: fxOut.ok ? [...trace, { text: dataCheckLine(fxOut.result), trust: "ANALYSIS" as const }] : trace, text: fx ? (/[א-ת]/.test(text) ? "הנה ההמרה:" : "Here is the conversion:") : (/[א-ת]/.test(text) ? "לא הצלחתי לטעון עכשיו את שער היחס, ולכן לא המרתי. נסו שוב בעוד רגע." : "I could not load the reference rate right now, so I did not convert anything. Try again in a moment."), fx, prov: fxOut.ok ? fxOut.result.provenance : undefined });
      return;
    }
    if (plan.math) {
      const mOut = plan.math.ok ? await runTool(plan.tools[0], text, { agentId: pickedAgent }) : null;
      const he = /[א-ת]/.test(text);
      push({ role: "copilot", trace, text: plan.math.ok ? (he ? "הנה החישוב:" : "Here is the calculation:") : (he ? "לא התקבלה תוצאה לחישוב הזה." : "This calculation has no result."), math: plan.math, prov: mOut?.ok ? mOut.result.provenance : undefined });
      return;
    }
    const deskKind = plan.desk ?? null;
    if (deskKind) {
      try {
        const desk = await loadDataDesk(deskKind);
        push( { role: "copilot", trace, text: t(`desk_${deskKind}_lead`), desk });
      } catch {
        push( { role: "copilot", text: t("desk_unavailable") });
      }
      return;
    }
    try {
      const turn = await askCopilot(text, botIdRef.current, historyRef.current);
      let knowledge: KnowledgeItem[] = [];
      if (user && wantsKnowledgeLookup(turn.response.intent) && allowsConceptEvidence(text)) {
        knowledge = await searchChatKnowledge(text);
      }
      const asked = /[א-ת]/.test(text) ? "he" : "en";
      // Nothing grounded the answer (no engine, no stored note, no concept): say so plainly instead of the vague fallback.
      if (isUnknownAnswer(turn.response.text) && !knowledge.length && wantsKnowledgeLookup(turn.response.intent)) turn.response = { ...turn.response, text: notKnownText(asked) };
      const mainText = turn.response.text;
      const retrieved = wantsKnowledgeLookup(turn.response.intent) && !knowledge.length ? retrieve(text, asked, 3).filter((r) => r.score >= MIN_RETRIEVE_SCORE && !mainText.includes(r.text.slice(0, 30))).slice(0, 2) : [];
      if (turn.response.assets?.length === 1) lastCompany.current = { symbol: turn.response.assets[0].symbol };
      push( { role: "copilot", trace, text: turn.response.text, response: turn.response, question: text, knowledge, retrieved });
    } catch {
      push( { role: "copilot", text: t("copilot_error") });
    }
  }

  sendRef.current = send; toggleVoiceRef.current = toggleVoice;
  useEffect(() => { const last = messages[messages.length - 1]; if (talk && last?.role === "copilot" && last.text) speakMessage(last.text, messages.length - 1); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length]);
  function clearConversation() { homeTyping.current = false; cancelExplicitTurn(); examRef.current = newExamState(); reset(); setMessages([]); setQuestion(""); setLearnPrompt(null); historyQueue.current = new ChatHistoryQueue(); savedCount.current = 0; }
  async function copyMessage(text: string, index: number) { await navigator.clipboard.writeText(text); setCopied(index); window.setTimeout(() => setCopied(null), 1500); }

  const wideViewport = useWide();
  const wide = wideViewport && !workstation;
  const panelIndex = wide ? panelIndexFor(messages) : -1;
  const panelOpen = panelIndex >= 0 && dismissedPanel !== panelIndex;
  const inPanel = (index: number) => panelOpen && index === panelIndex;
  /** Language of the question that produced this answer (Hebrew letters = Hebrew). */
  const questionLang = (message: Message): "he" | "en" => {
    for (let i = messages.indexOf(message) - 1; i >= 0; i--) if (messages[i].role === "user") return /[א-ת]/.test(messages[i].text) ? "he" : "en";
    return language === "he" ? "he" : "en";
  };
  const visuals = (message: Message) => {
    const response = message.response;
    const assets = response?.assets ?? [];
    return (<>
            {!wide && assets.length > 0 && <div className="mt-3 space-y-3">{assets.length >= 2 && <ChatCompareChart symbols={[assets[0].symbol, assets[1].symbol]} />}{assets.slice(0, 2).map((a) => <ChatChartCard key={a.symbol} symbol={a.symbol} />)}</div>}
            <LanguageOverride language={questionLang(message)}>
            <ToolResultCards message={message} onAsk={(q) => void send(q)} />
            </LanguageOverride>
            {message.retrieved && message.retrieved.length > 0 && (
              <div className="mt-2 rounded-xl border border-border/70 bg-muted/30 p-3 text-xs leading-6" data-testid="retrieved-passages">
                <p className="font-semibold">{t("retrieved_lead")}</p>
                {message.retrieved.map((r) => <p key={r.id}><span className="font-medium">{r.label}: </span>{r.text}</p>)}
              </div>
            )}
            {message.knowledge && message.knowledge.length > 0 && <ChatKnowledge items={message.knowledge} />}
            {message.learnPath && <ChatLearnPath />}
            {response?.toolResult && <div className="mt-3 rounded-lg border border-border/70 bg-background/70 p-2.5 text-xs"><p className="font-semibold">{t("copilot_verified_calculation")}</p>{response.toolResult.formula && <p className="mt-1 font-mono" dir="ltr">{response.toolResult.formula}</p>}{response.toolResult.assumptions.length > 0 && <p className="mt-1 text-muted-foreground">{t("copilot_assumptions")}: {response.toolResult.assumptions.join(" · ")}</p>}</div>}
            {response?.calculation && <ChatCalculationCard projection={response.calculation} />}
            {assets.length > 0 && <ChatNewsList symbols={assets.map((asset) => asset.symbol)} />}
            {response?.strategyExplanation && <ChatStrategyCard explanation={response.strategyExplanation} />}
            {response?.strategyFit && <ChatStrategyFitCard fit={response.strategyFit} />}
            {response?.comparison && response.comparison.length >= 2
              ? <ChatComparisonTable assets={response.comparison} />
              : <ChatAssetCards assets={assets} />}
    </>);
  };
  const home = location.pathname === "/";
  const started = messages.length > 0 || (!workstation && toolOpen);
  const centralOrb = home && !started;
  const orbVisual = <span className="orb-core orb-idle" aria-hidden="true"><i className="orb-blob b1" /><i className="orb-blob b2" /><i className="orb-blob b3" /></span>;
  const openDot = () => {
    if (home) onHomeEngage?.();
    setDotOpen(true);
  };
  function changeQuestion(value: string) {
    setQuestion(value);
    if (!home) return;
    if (!value.trim()) homeTyping.current = false;
    else if (!homeTyping.current && !value.startsWith("/")) {
      homeTyping.current = true;
      onHomeEngage?.();
    }
  }
  const panelSymbols = panelOpen ? (messages[panelIndex].response?.assets ?? []).map((a) => a.symbol) : [];
  return (
    <div data-workstation={workstation || undefined} dir="ltr" className={panelOpen ? "mx-auto grid w-full max-w-6xl items-start gap-6 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]" : "contents"}>
    {panelOpen && <ChatSidePanel symbols={panelSymbols} onClose={() => setDismissedPanel(panelIndex)}>{visuals(messages[panelIndex])}</ChatSidePanel>}
    <div data-conversation={messages.length > 0 && !toolOpen ? "active" : undefined} data-orbit-chat={toolOpen ? "tool" : started ? "active" : "idle"} dir={language === "he" ? "rtl" : "ltr"} className={`mx-auto flex w-full ${toolOpen ? "max-w-5xl" : "max-w-3xl"} flex-col ${started ? "min-h-[calc(100vh-9rem)]" : "min-h-[calc(100vh-14rem)]"}`}>
      {hashSnapshot && <SavedComparisonPanel snapshot={hashSnapshot} onClose={() => { setHashSnapshot(null); history.replaceState(null, "", location.pathname + location.search); window.dispatchEvent(new HashChangeEvent("hashchange")); }} />}
      {!started && (
        <div className="orbit-welcome-mark">
          {centralOrb ? (user || guest
            ? <button type="button" onClick={openDot} aria-label={t("orb_open")} title={t("orb_open")} data-testid="chat-dot" className="chat-dot orbit-central-dot">{orbVisual}</button>
            : <span className="chat-dot orbit-central-dot" aria-hidden="true">{orbVisual}</span>)
            : <CopilotMark />}
          <h1 className="sr-only">{language === "he" ? "עוזר המחקר שלכם" : "Your research copilot"}</h1>
        </div>
      )}
      {centralOrb && <HomeMarketStrip he={language === "he"} />}
      {user && <ChatSidebar open={historyOpen} onClose={() => setHistoryOpen(false)} onNew={clearConversation}
        conversations={conversations} onOpenConversation={(id) => void openConversation(id)} onDeleteConversation={(id) => void removeConversation(id)}
        saved={saved} onAskSaved={(q) => void send(q)} onRemoveSaved={(id) => setSaved(removeSaved(user.id, id))}
        modes={modes} onMode={(prompt) => setQuestion(prompt)} memoryApi={memoryApi} onExportCsv={messages.length ? exportCsv : undefined} onExportPdf={messages.length ? exportPdf : undefined} />}
      {started && (
        <div className={messages.length && !toolOpen ? "orbit-thread-heading mb-5 flex items-center justify-between gap-3" : "mb-2 flex justify-end"}>
          {!!messages.length && !toolOpen && <h1 className="orbit-thread-title text-sm font-bold">{language === "he" ? "שיחה" : "Conversation"}</h1>}
          <button type="button" onClick={clearConversation} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"><RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /><span>{t("copilot_clear")}</span></button>
        </div>
      )}
      {started && (!messages.length || toolOpen) && <h1 className="sr-only">{t("chat_page_title")}</h1>}
      <div ref={scrollRef} data-orbit-thread aria-live="polite" aria-busy={isAnalyzing || isExplicitBusy} className={started ? "flex-1 space-y-6 pb-6" : ""}>
        {messages.map((message, index) => {
          return <div key={index} data-orbit-message={message.role} className={message.role === "user" ? "ms-auto w-fit max-w-[85%] rounded-3xl bg-[hsl(221_83%_44%)] px-4 py-2.5 text-sm leading-6 text-white [&_p]:text-white" : "group flex gap-3 text-sm leading-7"}>
            {message.role === "copilot" && <CopilotMark compact />}
            <div className="orbit-turn-content min-w-0 flex-1">
            {message.role === "copilot" && <p className="orbit-turn-label" aria-hidden="true">InvestED</p>}
            {message.exactSales ? <p dir={/[א-ת]/.test(message.text) ? "rtl" : "ltr"} className="break-words">{message.text.split(new Intl.NumberFormat("en-US").format(message.exactSales.value))[0]}<bdi dir="ltr">{new Intl.NumberFormat("en-US").format(message.exactSales.value)}</bdi>{message.text.split(new Intl.NumberFormat("en-US").format(message.exactSales.value))[1]}</p> : message.role === "copilot" && message.response ? <ChatLinkedText text={message.text} onAsk={(q) => void send(q)} /> : <p dir={/[א-ת]/.test(message.text) ? "rtl" : "ltr"} className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{message.text}</p>}
            {message.exactSales && <a data-exact-sales-filing={message.exactSales.ticker} href={message.exactSales.statement} target="_blank" rel="noreferrer" className="text-primary underline">{/[א-ת]/.test(message.text) ? "דוח רווח והפסד ב־SEC" : "SEC income statement"} · <bdi dir="ltr">{message.exactSales.period.end}</bdi></a>}
            {message.siteCaps && <ChatSiteLaunch capabilities={message.siteCaps} />}
            {message.careerLaunch && <Link to="/career-lab" className="mt-3 inline-block rounded-lg border border-primary px-3 py-2 text-xs font-bold text-primary">{t("career_chat_open")}</Link>}
            {!inPanel(index) && visuals(message)}
            {message.role === "copilot" && <div className="orbit-turn-actions"><button type="button" onClick={() => copyMessage(message.text, index)} className="orbit-turn-action" aria-label={t("copilot_copy")}>{copied === index ? <Check className="h-3 w-3" /> : <Clipboard className="h-3 w-3" />}{copied === index ? t("copilot_copied") : t("copilot_copy")}</button>{canSpeak && <button type="button" onClick={() => speakingIdx === index ? (stopSpeaking(), setSpeakingIdx(null)) : speakMessage(message.text, index)} className="orbit-turn-action" aria-label={t(speakingIdx === index ? "speak_stop" : "speak_play")}>{speakingIdx === index ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}{t(speakingIdx === index ? "speak_stop" : "speak_play")}</button>}</div>}
            {message.deep && <p className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-[#B8862B] dark:text-[#E0B253]">{t("deep_label").replace("{n}", String(message.deep.steps))}</p>}
            {message.role === "copilot" && level !== "basic" && <ChatDepth sections={depthSections(level, { calc: message.calc, desk: message.desk, assets: message.response?.assets, question: message.question, math: message.math, fx: message.fx, wb: message.wb, symbol: message.symbol, scenario: message.scenario })} />}
            {message.role === "copilot" && message.trace && <LanguageOverride language={questionLang(message)}><ChatTrace steps={message.trace} /></LanguageOverride>}
            {message.role === "copilot" && message.question && user && <button type="button" onClick={() => setSaved(toggleSaved(user.id, message.question!, message.text))} aria-pressed={isSaved(saved, message.question, message.text)} className="mt-2 ms-3 inline-flex items-center gap-1 text-[11px] text-muted-foreground opacity-70 hover:opacity-100">{isSaved(saved, message.question, message.text) ? t("saved_done") : t("saved_do")}</button>}
            {message.fromFile && <p className="mt-2 text-[11px] text-muted-foreground">{t("file_label")}</p>}
            {message.role === "copilot" && message.question && <ChatAlsoAsked question={message.question} answer={message.text} />}
            {message.role === "copilot" && message.question && (message.response?.intent === "educational_question" || message.response?.intent === "strategy_question") && !isUnknownAnswer(message.response.text) && message.response.text !== notKnownText(questionLang(message)) && !isAdviceRefusal(message.response.text) && <ChatConceptPractice key={message.question} question={message.question} />}
            {message.role === "copilot" && message.question && <ChatRelated question={message.question} onAsk={(q) => void send(q)} />}
            {user && message.role === "copilot" && message.question && <FeedbackButtons knowledgeIds={(message.knowledge ?? []).map((k) => k.id)} lang={questionLang(message)} />}
            </div>
          </div>;
        })}
        {toolOpen && !workstation && <ChatToolPanel />}
        {(isAnalyzing || fileBusy || isExplicitBusy) && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader variant="arc" size={16} label={null} className="shrink-0" />{t("copilot_working")}</div>}
        <div ref={endRef} className="scroll-mb-48" aria-hidden="true" />
      </div>
      {talk && <VoiceOrb homeTint={homeTint} accent={(() => { const last = [...messages].reverse().find((m) => m.role === "user"); return getAgent(last?.agent?.id ?? pickedAgent)?.color ?? null; })()} state={speakingIdx !== null ? "speaking" : isAnalyzing ? "thinking" : listening ? "listening" : (voiceError || speechNote || !SpeechCtor) ? "error" : "idle"} onClose={toggleTalk} onTapOrb={() => { if (speakingIdx !== null) { stopSpeaking(); setSpeakingIdx(null); } else toggleVoice(); }} onStopSpeech={() => { stopSpeaking(); setSpeakingIdx(null); }} speechLang={orbLang} onLang={changeVoiceLang} heard={heard} reply={(() => { const last = [...messages].reverse().find((m) => m.role === "copilot"); return last ? cleanForSpeech(last.text).slice(0, 280) : ""; })()} note={dotNeedsSignIn ? t("dot_signin_note") : speechNote === "no_voice" ? t("speak_no_voice") : speechNote === "unsupported" ? t("speak_unsupported") : voiceNote} code={voiceError ? voiceCode : null} trace={voiceError ? voiceTrace : undefined} />}
      {(user || guest) && dotOpen && <DotLive homeTint={homeTint} ctx={{ navigate, setLanguage: (l) => setLanguage(l), setTheme: (th) => setTheme(th), askCopilot: async (q) => (await askCopilot(q)).response.text }} onClose={() => setDotOpen(false)} onFallback={(reason) => { setDotOpen(false); setDotNeedsSignIn(reason === "sign_in_required"); if ((canSpeak || SpeechCtor) && !talkRef.current) toggleTalk(); }} />}
      {!user && !guest && !authLoading && <><ChatAuthGate />{!home && <GateShowcase />}</>}
      {(user || guest) && <div className={started && !toolOpen ? "orbit-dock sticky bottom-0 bg-background/90 pb-3 pt-2 backdrop-blur" : "orbit-dock"}>
        {consentAsk && !consented && (
          <div role="alertdialog" aria-label={t("file_consent_title")} className="mb-2 rounded-2xl border border-border bg-muted/50 p-3 text-xs leading-5" data-testid="file-consent">
            <p className="font-semibold">{t("file_consent_title")}</p>
            <p className="mt-1 text-muted-foreground">{t("file_consent_body")}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => { giveConsent(); setConsented(true); setConsentAsk(false); window.setTimeout(() => fileInput.current?.click(), 0); }} className="rounded-full bg-primary px-3 py-1.5 font-medium text-primary-foreground">{t("file_consent_yes")}</button>
              <button type="button" onClick={() => setConsentAsk(false)} className="rounded-full border border-border px-3 py-1.5 text-muted-foreground">{t("file_consent_no")}</button>
            </div>
          </div>
        )}
        {(pendingFile || fileNote) && <p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">{pendingFile ? <><Paperclip className="h-3.5 w-3.5" />{pendingFile.name}<button type="button" onClick={() => setPendingFile(null)} className="underline">{t("file_remove")}</button></> : fileNote}</p>}
        {learnPrompt && <div className="mb-2 rounded-xl border border-primary/25 bg-card p-3 text-sm" data-testid="learning-chat-prompt">
          <p className="font-semibold">{t("learn_chat_suggestion")}</p>
          <p className="mt-1">{learnPrompt}</p>
          <div className="mt-2 flex flex-wrap gap-3">
            <button type="button" className="min-h-9 font-semibold text-primary" onClick={() => { setQuestion((draft) => draft.trim() ? `${draft.trimEnd()}\n\n${learnPrompt}` : learnPrompt); setLearnPrompt(null); composerRef.current?.focus(); }}>{t(question.trim() ? "learn_chat_add" : "learn_chat_use")}</button>
            <button type="button" className="min-h-9 text-muted-foreground" onClick={() => setLearnPrompt(null)}>{t("learn_chat_dismiss")}</button>
          </div>
        </div>}
        <form onSubmit={submit} className="welcome-composer relative flex flex-wrap items-end gap-1 sm:flex-nowrap rounded-[1.75rem] border border-border/60 bg-muted/50 p-2 shadow-[0_8px_30px_-12px_hsl(var(--primary)/0.25)] transition-[border-color,box-shadow] duration-200 focus-within:border-primary/40 focus-within:shadow-[0_0_0_3px_hsl(var(--primary)/0.12),0_8px_30px_-12px_hsl(var(--primary)/0.35)]">
          <ChatToolMenu ref={menuRef} query={slashQuery ?? toolQuery} onQuery={slashQuery === null ? setToolQuery : (q) => setQuestion("/" + q)} hasAccount={!!user} onPlus={() => { if (slashQuery !== null || toolQuery !== null) closeTools(); else setToolQuery(""); }} onPick={closeTools} onAttach={openFilePicker} level={level} onLevel={changeLevel} onAction={(id) => { if (id === "signout") { ownerEpoch.current++; clearConversation(); setHistoryOpen(false); setConversations([]); void signOut(); } else { void toggleHistory(); } }} />
          {PAPER_REPLAY_ENABLED && !workstation && <Link to={BOT_WORKSPACE_PATH} state={{ botReturnTo: location.pathname + location.search + location.hash }} data-algo-composer-entry aria-label={language === "he" ? "פתיחת מרחב האלגוטרייד" : "Open the algotrading workspace"} title={language === "he" ? "אלגוטרייד" : "Algotrading"} onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            setToolQuery(null);
            setDotOpen(false);
            talkRef.current = false;
            setTalk(false);
            wantListening.current = false;
            if (recognitionRef.current) {
              recognitionRef.current.onresult = null;
              recognitionRef.current.stop();
              recognitionRef.current = null;
              setListening(false);
            }
            if (speakingIdx !== null) { stopSpeaking(); setSpeakingIdx(null); }
          }} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary hover:bg-primary/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><ChartNoAxesCombined size={19} aria-hidden="true"/></Link>}
          <textarea ref={composerRef} rows={1} style={{ scrollbarWidth: "none" }} aria-label={home && !started ? (language === "he" ? "שאלו את הבוט" : "Ask the copilot") : t("copilot_input")} value={question} onChange={(event) => changeQuestion(event.target.value)} onKeyDown={(event) => { if (event.nativeEvent.isComposing) return; if (slashQuery !== null && !(event.key === "Enter" && event.shiftKey) && menuRef.current?.keyDown(event.key)) { event.preventDefault(); return; } if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder={home && !started ? (language === "he" ? "מה תרצו לחקור?" : "What would you like to explore?") : t("copilot_placeholder")} className="order-first max-h-40 min-h-11 w-full min-w-0 basis-full resize-none sm:order-none sm:w-auto sm:flex-1 sm:basis-0 bg-transparent px-2 py-2.5 text-[15px] leading-5 outline-none placeholder:text-muted-foreground/70" />
          <input ref={fileInput} type="file" accept="image/*,application/pdf" className="hidden" tabIndex={-1} aria-hidden="true" onChange={(e) => { void onFileChosen(e.target.files?.[0]); e.target.value = ""; }} />
          {canSpeak && SpeechCtor && <button type="button" onClick={toggleTalk} aria-pressed={talk} aria-label={t(talk ? "talk_stop" : "talk_start")} title={t(talk ? "talk_stop" : "talk_start")} className={`ms-auto sm:ms-0 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ${talk ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}><Volume2 className="h-[18px] w-[18px]" strokeWidth={1.75} /></button>}
          {SpeechCtor && <button type="button" onClick={toggleVoice} aria-pressed={listening} aria-label={t(listening ? "voice_stop" : "voice_start")} title={t(listening ? "voice_stop" : "voice_start")} className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ${listening ? "animate-pulse bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}>{listening ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-[18px] w-[18px]" strokeWidth={1.75} />}</button>}
          {!centralOrb && <button type="button" onClick={openDot} aria-label={t("orb_open")} title={t("orb_open")} data-testid="chat-dot" className="chat-dot">{orbVisual}</button>}
          <button type="submit" disabled={(!question.trim() && !pendingFile) || isAnalyzing || fileBusy || isExplicitBusy} aria-label={t("copilot_send")} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-all duration-150 hover:brightness-110 active:scale-95 disabled:bg-muted-foreground/20 disabled:text-muted-foreground disabled:shadow-none">{isAnalyzing ? <Loader variant="arc" size={16} label={null} className="shrink-0" /> : <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.25} />}</button>
        </form>
        {guest && !user && (
          <p className="text-center text-[11px] text-muted-foreground mt-2" data-testid="guest-banner">
            {t("auth_guest_active")}{" "}
            <button type="button" onClick={exitGuest} className="font-semibold text-primary hover:underline">{t("auth_guest_signin")}</button>
          </p>
        )}
        <p className="mt-3 truncate text-center text-[11px] text-muted-foreground" aria-live="polite">{speechNote === "no_voice" ? t("speak_no_voice") : speechNote === "unsupported" ? t("speak_unsupported") : voiceError ? voiceNote : listening ? t("voice_listening") : t("disclaimer_one_line")}</p>
        <p className="mt-1 truncate text-center text-[10px] leading-4 text-muted-foreground/80">{t("legal_line_credit")}</p>
      </div>}
    </div>
    </div>
  );
}
