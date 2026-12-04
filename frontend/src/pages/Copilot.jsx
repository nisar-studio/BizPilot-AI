import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  HelpCircle,
  Loader2,
  Mic,
  MicOff,
  PackageCheck,
  RefreshCcw,
  Send,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from 'lucide-react';

const formatINR = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));

const DEMO_SCENARIOS = [
  {
    label: 'Shortage · 20 Blue M',
    customerName: 'Ramesh Shetty',
    message: 'I need 20 blue shirts, size M, by Friday.',
  },
  {
    label: 'Kanglish · 10 Neeli M',
    customerName: 'Ramesh Shetty',
    message: 'Anna 10 neeli shirt size M nale beku',
  },
  {
    label: 'Duplicate Check',
    customerName: 'Priya Nair',
    message: 'Need 2 blue shirts size M',
  },
  {
    label: 'Missing Qty',
    customerName: 'Ramesh Shetty',
    message: 'Looking for white formal shirts in size L',
  },
];

function getSpeechRecognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export default function Copilot({ onSubmitIntake, onGoToApprovals, aiMode: initialAiMode }) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState(null);
  const recognitionRef = useRef(null);
  const submittingRef = useRef(false);
  const customerNameRef = useRef(customerName);
  const customerPhoneRef = useRef(customerPhone);
  const speechSupported = Boolean(getSpeechRecognitionConstructor());

  useEffect(() => {
    customerNameRef.current = customerName;
  }, [customerName]);

  useEffect(() => {
    customerPhoneRef.current = customerPhone;
  }, [customerPhone]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore cleanup errors if speech recognition is already stopped
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const activeAiMode = result?.ai_mode || initialAiMode || 'MOCK_DEMO';
  const isGroqLive = activeAiMode === 'GROQ_LIVE';

  const handleQuickFill = (scenario) => {
    setCustomerName(scenario.customerName);
    setMessage(scenario.message);
    setError(null);
    setVoiceError(null);
  };

  const submitIntake = async (customerVal, messageVal) => {
    const cleanMessage = String(messageVal || '').trim();
    if (!cleanMessage) {
      setError('Please enter a customer order message.');
      return;
    }
    if (submittingRef.current) {
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors before submission
      }
    }
    setIsListening(false);

    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const response = await onSubmitIntake({
        customer_name: String(customerVal || '').trim() || null,
        customer_phone: customerPhoneRef.current.trim() || null,
        message: cleanMessage,
      });
      setResult(response);
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          err?.message ||
          'Failed to process customer message. Ensure the backend server is running.'
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleToggleVoice = () => {
    setVoiceError(null);
    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor || submittingRef.current) return;

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      recognition.continuous = false;

      recognition.onresult = (event) => {
        const finalTranscript = Array.from(event.results || [])
          .map((res) => res?.[0]?.transcript || '')
          .join(' ')
          .trim();

        if (!finalTranscript) return;

        setMessage(finalTranscript);
        setError(null);

        const existingName = String(customerNameRef.current || '').trim();
        const resolvedCustomerName = existingName || 'Ramesh Shetty';
        if (!existingName) {
          setCustomerName(resolvedCustomerName);
          customerNameRef.current = resolvedCustomerName;
        }

        if (!submittingRef.current) {
          submitIntake(resolvedCustomerName, finalTranscript);
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        recognitionRef.current = null;
        if (event?.error && event.error !== 'aborted') {
          setVoiceError(`Voice input could not capture audio (${event.error}).`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
      setVoiceError('Unable to start browser speech recognition.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await submitIntake(customerName, message);
  };

  const extracted = result?.extracted_order;
  const stock = result?.stock_findings;
  const duplicate = result?.duplicate_warning;
  const delivery = result?.delivery_estimate;
  const quotation = result?.quotation_preview;
  const proposed = result?.proposed_solutions;
  const alternatives = result?.alternatives || [];

  const parsedSummaryParts = [
    extracted?.quantity ? `${extracted.quantity}×` : null,
    extracted?.colour || null,
    extracted?.product_name || extracted?.product_category || null,
    extracted?.size ? `Size ${extracted.size}` : null,
  ].filter(Boolean);

  const traceSteps = result
    ? [
        {
          step: '01',
          title: 'Intent Extraction',
          status: extracted?.missing_fields?.length > 0 ? 'warn' : 'ok',
          badge: isGroqLive
            ? 'Groq GPT-OSS 120B · Strict JSON'
            : 'Demo Mode · Mock Parser',
          detail:
            parsedSummaryParts.length > 0
              ? parsedSummaryParts.join(' · ')
              : 'Product / quantity incomplete',
        },
        {
          step: '02',
          title: 'Catalog & Stock Check',
          status:
            stock && stock.found !== false
              ? stock.shortfall > 0
                ? 'warn'
                : 'ok'
              : stock?.status === 'SIZE_UNAVAILABLE' ||
                stock?.status === 'PRODUCT_NOT_FOUND'
              ? 'warn'
              : 'muted',
          badge:
            stock && stock.found !== false
              ? stock.sku
              : stock?.status
              ? stock.status.replace(/_/g, ' ')
              : 'Awaiting Input',
          detail:
            stock && stock.found !== false
              ? `${stock.available_quantity} avail vs. ${stock.requested_quantity} req`
              : stock?.status === 'SIZE_UNAVAILABLE' ||
                stock?.status === 'PRODUCT_NOT_FOUND'
              ? `${alternatives.length} catalog alternatives suggested`
              : 'Clarification needed before stock check',
        },
        {
          step: '03',
          title: 'Risk & Delivery Guard',
          status:
            duplicate?.is_duplicate
              ? 'danger'
              : delivery?.meets_requested_date === false
              ? 'warn'
              : delivery
              ? 'ok'
              : 'muted',
          badge: duplicate?.is_duplicate ? 'Duplicate Flagged' : 'Clear',
          detail: delivery
            ? `${delivery.estimated_delivery_date} · Estimate Only · Not Guaranteed`
            : 'Delivery check awaiting product/qty',
        },
        {
          step: '04',
          title: 'Deterministic Pricing & Human Gate',
          status: quotation ? 'info' : 'muted',
          badge: quotation
            ? result.approval_request
              ? `Queued in Approval Centre (#${result.approval_request.id})`
              : 'Draft Ready'
            : 'Awaiting Clarification',
          detail: quotation
            ? `${formatINR(quotation.total)} incl. GST · Zero stock deducted`
            : 'No draft quotation or stock lock created',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            AI Operations Copilot
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Parse English, Kannada, Hindi, or mixed-language WhatsApp/walk-in inquiries into verified quotes & approval drafts.
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-2 self-start rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
            isGroqLive
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-400'
              : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/12 dark:text-amber-300'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isGroqLive ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          {isGroqLive ? 'Groq Live (GPT-OSS 120B)' : 'Demo Mode (Mock AI)'}
        </div>
      </div>

      {/* Warning banner when MOCK_DEMO is active */}
      {result?.ai_warning && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/12 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <span className="font-semibold">Demo Parser Notice: </span>
            {result.ai_warning}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Intake Form */}
        <div className="xl:col-span-5">
          <div className="rounded-xl border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
            <div className="flex items-center gap-2 border-b border-neutral-100 pb-3.5 dark:border-white/[0.08]">
              <div className="rounded-lg bg-blue-50 p-2 text-blue-600 dark:bg-blue-500/12 dark:text-blue-400">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold tracking-tight text-neutral-950 dark:text-white">
                  Customer Message Intake
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Deterministic inventory & GST checks run automatically
                </p>
              </div>
            </div>

            {/* 1-Click Scenario Chips */}
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Quick Demo Scenarios
              </p>
              <div className="flex flex-wrap gap-2">
                {DEMO_SCENARIOS.map((scenario) => (
                  <button
                    key={scenario.label}
                    type="button"
                    onClick={() => handleQuickFill(scenario)}
                    className="rounded-full border border-neutral-200/90 bg-neutral-50 px-3 py-1 text-xs font-medium text-neutral-700 transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 active:scale-95 dark:border-white/[0.1] dark:bg-[#151518] dark:text-neutral-200 dark:hover:border-white/[0.18] dark:hover:bg-white/[0.06] dark:hover:text-white"
                  >
                    {scenario.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="copilot-customer-name"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
                  >
                    Customer Name
                  </label>
                  <input
                    id="copilot-customer-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g., Ramesh Shetty"
                    className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-white/[0.1] dark:bg-[#0A0A0C] dark:text-white dark:placeholder:text-neutral-500 dark:focus:border-blue-500/60 dark:focus:ring-blue-500/25"
                  />
                </div>
                <div>
                  <label
                    htmlFor="copilot-customer-phone"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
                  >
                    Phone (Optional)
                  </label>
                  <input
                    id="copilot-customer-phone"
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98450 11223"
                    className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-white/[0.1] dark:bg-[#0A0A0C] dark:text-white dark:placeholder:text-neutral-500 dark:focus:border-blue-500/60 dark:focus:ring-blue-500/25"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="copilot-message"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
                  >
                    Customer Message (English / ಕನ್ನಡ / हिन्दी / Mixed)
                  </label>

                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    disabled={!speechSupported || (submitting && !isListening)}
                    aria-label="Speak order to run AI Copilot hands-free"
                    title={
                      speechSupported
                        ? 'Speak order to run AI Copilot hands-free'
                        : 'Voice input is not supported in this browser'
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all duration-150 ${
                      !speechSupported || (submitting && !isListening)
                        ? 'cursor-not-allowed border-neutral-200 bg-neutral-100 text-neutral-400 dark:border-white/[0.08] dark:bg-[#151518] dark:text-neutral-500'
                        : isListening
                        ? 'border-rose-200 bg-rose-50 text-rose-700 active:scale-95 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-400'
                        : 'border-neutral-200/90 bg-white text-neutral-600 hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 active:scale-95 dark:border-white/[0.1] dark:bg-[#151518] dark:text-neutral-200 dark:hover:border-white/[0.18] dark:hover:bg-white/[0.06] dark:hover:text-white'
                    }`}
                  >
                    {isListening ? (
                      <>
                        <span className="relative flex h-2 w-2">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
                        </span>
                        <MicOff className="h-3 w-3" />
                        Listening... speak order
                      </>
                    ) : (
                      <>
                        <Mic className="h-3 w-3" />
                        Voice Input
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  id="copilot-message"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Paste WhatsApp message or click Voice Input, e.g., I need 20 blue shirts, size M, by Friday."
                  className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-white/[0.1] dark:bg-[#0A0A0C] dark:text-white dark:placeholder:text-neutral-500 dark:focus:border-blue-500/60 dark:focus:ring-blue-500/25"
                />
                {voiceError && (
                  <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">{voiceError}</p>
                )}
              </div>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/12 dark:text-rose-300">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(37,99,235,0.3),inset_0_1px_0_rgba(255,255,255,0.18)] transition hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analysing Intent & Checking Stock...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Analyse & Draft Quotation
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Right: Structured Agent Output */}
        <div className="space-y-4 xl:col-span-7">
          {!result && !submitting && (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-16 text-center shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors duration-200 dark:border-white/[0.12] dark:bg-[#0E0E10]">
              <div className="rounded-full bg-neutral-100 p-3 text-neutral-500 dark:bg-[#151518] dark:text-neutral-400">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-base font-semibold tracking-tight text-neutral-950 dark:text-white">
                Ready to assist Kaveri Vastra Retail
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-neutral-500 dark:text-neutral-400">
                Select a quick demo scenario or enter a customer message to extract intent, check live stock, detect 72h duplicates, estimate delivery, and stage an approval-ready quote.
              </p>
            </div>
          )}

          {submitting && (
            <div className="animate-fade-up rounded-xl border border-blue-200/80 bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] dark:border-blue-500/25 dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600 dark:text-blue-400" />
                  <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                    Bounded Orchestrator Running...
                  </h3>
                </div>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-500/12 dark:text-blue-400">
                  Deterministic Tools Active
                </span>
              </div>

              <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-white/[0.08]">
                <div className="h-full w-full animate-shimmer-bar rounded-full" />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {[
                  'Groq JSON Extraction',
                  'Live Stock Check',
                  'Duplicate & GST Guard',
                  'Approval Queue',
                ].map((stepLabel, stepIdx) => (
                  <span
                    key={stepLabel}
                    style={{ animationDelay: `${stepIdx * 160}ms` }}
                    className="inline-flex animate-pulse items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-medium text-neutral-700 dark:border-white/[0.08] dark:bg-[#151518] dark:text-neutral-200"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                    {stepLabel}
                  </span>
                ))}
              </div>
            </div>
          )}

          {result && !submitting && (
            <>
              {/* Agent Execution Trace — Bounded Orchestrator */}
              <div className="rounded-xl border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-2.5 dark:border-white/[0.08]">
                  <div className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <h3 className="text-sm font-semibold tracking-tight text-neutral-950 dark:text-white">
                      Agent Execution Trace — Bounded Orchestrator
                    </h3>
                  </div>
                  <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                    Zero LLM SQL · Zero LLM Pricing
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {traceSteps.map((trace, idx) => {
                    const toneMap = {
                      ok: {
                        card: 'border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-500/25 dark:bg-emerald-500/10',
                        pill: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-400',
                        icon: CheckCircle2,
                        iconClass: 'text-emerald-600 dark:text-emerald-400',
                      },
                      warn: {
                        card: 'border-amber-200/80 bg-amber-50/40 dark:border-amber-500/25 dark:bg-amber-500/10',
                        pill: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
                        icon: AlertTriangle,
                        iconClass: 'text-amber-600 dark:text-amber-400',
                      },
                      danger: {
                        card: 'border-rose-200/80 bg-rose-50/40 dark:border-rose-500/25 dark:bg-rose-500/10',
                        pill: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-400',
                        icon: ShieldAlert,
                        iconClass: 'text-rose-600 dark:text-rose-400',
                      },
                      info: {
                        card: 'border-blue-200/80 bg-blue-50/40 dark:border-blue-500/25 dark:bg-blue-500/10',
                        pill: 'bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-400',
                        icon: CheckCircle2,
                        iconClass: 'text-blue-600 dark:text-blue-400',
                      },
                      muted: {
                        card: 'border-neutral-200/80 bg-neutral-50/70 dark:border-white/[0.08] dark:bg-[#151518]',
                        pill: 'bg-neutral-200/80 text-neutral-700 dark:bg-white/[0.08] dark:text-neutral-300',
                        icon: Clock,
                        iconClass: 'text-neutral-500 dark:text-neutral-400',
                      },
                    };
                    const tone = toneMap[trace.status] || toneMap.muted;
                    const TraceIcon = tone.icon;

                    return (
                      <div
                        key={trace.step}
                        style={{ animationDelay: `${idx * 90}ms` }}
                        className={`animate-fade-up rounded-lg border px-3 py-2.5 text-xs ${tone.card}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-950 dark:text-white">
                            <TraceIcon className={`h-3.5 w-3.5 shrink-0 ${tone.iconClass}`} />
                            <span>
                              {trace.step}. {trace.title}
                            </span>
                          </span>
                        </div>
                        <div className="mt-1.5">
                          <span
                            className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${tone.pill}`}
                          >
                            {trace.badge}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-neutral-600 tabular-nums dark:text-neutral-300">
                          {trace.detail}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Understood Intent & Explanation */}
              <div className="rounded-xl border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                      <Sparkles className="h-3.5 w-3.5" />
                      Understood Intent
                    </span>
                    <p className="text-base font-semibold text-neutral-950 dark:text-white">
                      {result.understood_intent}
                    </p>
                  </div>
                  {result.approval_request && (
                    <button
                      type="button"
                      onClick={onGoToApprovals}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-blue-600 to-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-[0_1px_2px_rgba(37,99,235,0.3),inset_0_1px_0_rgba(255,255,255,0.18)] transition hover:from-blue-500 hover:to-indigo-500"
                    >
                      Open Approval Centre
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
                  {result.explanation}
                </p>
              </div>

              {/* Clarifying Question (when missing product or quantity) */}
              {result.clarifying_question && (
                <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 dark:border-blue-500/25 dark:bg-blue-500/12 dark:text-blue-300">
                  <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
                  <div>
                    <p className="font-semibold">Clarification Needed Before Drafting Quote</p>
                    <p className="mt-1">{result.clarifying_question}</p>
                  </div>
                </div>
              )}

              {/* Duplicate Warning */}
              {duplicate?.is_duplicate && (
                <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-500/25 dark:bg-rose-500/12 dark:text-rose-300">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                  <div>
                    <p className="font-semibold">72-Hour Duplicate Order Warning</p>
                    <p className="mt-1">{duplicate.warning}</p>
                  </div>
                </div>
              )}

              {/* Extracted Details + Stock Findings */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Extracted Details Card */}
                <div className="rounded-xl border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
                  <div className="flex items-center gap-2 border-b border-neutral-100 pb-2.5 dark:border-white/[0.08]">
                    <UserCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <h3 className="text-sm font-semibold tracking-tight text-neutral-950 dark:text-white">
                      Extracted Order Details
                    </h3>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-y-2 text-xs">
                    <dt className="text-neutral-500 dark:text-neutral-400">Customer</dt>
                    <dd className="font-medium text-neutral-950 dark:text-neutral-100">
                      {result.customer_context?.name || extracted?.customer_name || '—'}
                    </dd>
                    <dt className="text-neutral-500 dark:text-neutral-400">Product / Category</dt>
                    <dd className="font-medium text-neutral-950 dark:text-neutral-100">
                      {extracted?.product_name || extracted?.product_category || '—'}
                    </dd>
                    <dt className="text-neutral-500 dark:text-neutral-400">Colour & Size</dt>
                    <dd className="font-medium text-neutral-950 dark:text-neutral-100">
                      {[extracted?.colour, extracted?.size].filter(Boolean).join(' · ') || '—'}
                    </dd>
                    <dt className="text-neutral-500 dark:text-neutral-400">Quantity</dt>
                    <dd className="font-medium text-neutral-950 tabular-nums dark:text-white">
                      {extracted?.quantity ?? '—'}
                    </dd>
                    <dt className="text-neutral-500 dark:text-neutral-400">Language</dt>
                    <dd className="font-medium uppercase text-neutral-950 dark:text-neutral-100">
                      {extracted?.language || 'en'}
                    </dd>
                    <dt className="text-neutral-500 dark:text-neutral-400">Requested Date</dt>
                    <dd className="font-medium text-neutral-950 dark:text-neutral-100">
                      {extracted?.requested_delivery_date || 'Not specified'}
                    </dd>
                  </dl>
                </div>

                {/* Stock Findings Card */}
                <div className="rounded-xl border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
                  <div className="flex items-center justify-between border-b border-neutral-100 pb-2.5 dark:border-white/[0.08]">
                    <div className="flex items-center gap-2">
                      <PackageCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      <h3 className="text-sm font-semibold tracking-tight text-neutral-950 dark:text-white">
                        Stock Findings
                      </h3>
                    </div>
                    {stock?.status && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          stock.status === 'IN_STOCK'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/12 dark:text-emerald-400'
                            : stock.status === 'PARTIAL_STOCK'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/12 dark:text-amber-300'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-500/12 dark:text-rose-400'
                        }`}
                      >
                        {stock.status.replace(/_/g, ' ')}
                      </span>
                    )}
                  </div>
                  {stock && stock.found !== false ? (
                    <dl className="mt-3 grid grid-cols-2 gap-y-2 text-xs">
                      <dt className="text-neutral-500 dark:text-neutral-400">Matched SKU</dt>
                      <dd className="font-medium text-neutral-950 dark:text-neutral-100">{stock.sku}</dd>
                      <dt className="text-neutral-500 dark:text-neutral-400">Product</dt>
                      <dd className="font-medium text-neutral-950 dark:text-neutral-100">
                        {stock.product_name}
                      </dd>
                      <dt className="text-neutral-500 dark:text-neutral-400">Available / On Hand</dt>
                      <dd className="font-medium text-neutral-950 tabular-nums dark:text-white">
                        {stock.available_quantity} / {stock.stock_on_hand} units
                      </dd>
                      <dt className="text-neutral-500 dark:text-neutral-400">Requested</dt>
                      <dd className="font-medium text-neutral-950 tabular-nums dark:text-white">
                        {stock.requested_quantity} units
                      </dd>
                      <dt className="text-neutral-500 dark:text-neutral-400">Shortfall</dt>
                      <dd
                        className={`font-semibold tabular-nums ${
                          stock.shortfall > 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {stock.shortfall} units
                      </dd>
                    </dl>
                  ) : (
                    <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-400">
                      No exact catalog inventory matched yet.
                    </p>
                  )}
                </div>
              </div>

              {/* Partial Fulfilment + Replenishment Draft */}
              {proposed && (proposed.partial_fulfilment || proposed.supplier_replenishment_draft) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs dark:border-amber-500/25 dark:bg-amber-500/10">
                  <div className="flex items-center gap-2 text-sm font-semibold text-neutral-950 dark:text-amber-200">
                    <RefreshCcw className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    Proposed Solution: Partial Fulfilment + Draft Supplier Replenishment
                  </div>
                  <p className="mt-1.5 text-xs text-neutral-700 dark:text-neutral-300">
                    {proposed.summary}
                  </p>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {proposed.partial_fulfilment && (
                      <div className="rounded-lg border border-amber-200/80 bg-white p-3 text-xs dark:border-white/[0.08] dark:bg-[#0E0E10]">
                        <p className="font-semibold text-neutral-950 dark:text-white">
                          Partial Fulfilment Option
                        </p>
                        <p className="mt-1 text-neutral-600 dark:text-neutral-300">
                          Ship immediately:{' '}
                          <span className="font-semibold text-neutral-950 tabular-nums dark:text-white">
                            {proposed.partial_fulfilment.immediate_dispatch_quantity} units
                          </span>
                          {' · '}Backorder:{' '}
                          <span className="font-semibold text-rose-700 tabular-nums dark:text-rose-400">
                            {proposed.partial_fulfilment.backorder_quantity} units
                          </span>
                        </p>
                        <p className="mt-1 text-neutral-500 dark:text-neutral-400">
                          {proposed.partial_fulfilment.note}
                        </p>
                      </div>
                    )}
                    {proposed.supplier_replenishment_draft && (
                      <div className="rounded-lg border border-amber-200/80 bg-white p-3 text-xs dark:border-white/[0.08] dark:bg-[#0E0E10]">
                        <p className="font-semibold text-neutral-950 dark:text-white">
                          Draft Supplier Replenishment
                        </p>
                        <p className="mt-1 text-neutral-600 dark:text-neutral-300">
                          Suggested reorder:{' '}
                          <span className="font-semibold text-neutral-950 tabular-nums dark:text-white">
                            {proposed.supplier_replenishment_draft.suggested_reorder_quantity} units
                          </span>{' '}
                          (Lead ~{proposed.supplier_replenishment_draft.supplier_lead_days} days)
                        </p>
                        <p className="mt-1 text-neutral-500 dark:text-neutral-400">
                          {proposed.supplier_replenishment_draft.note}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* In-Stock Alternatives */}
              {alternatives.length > 0 && (
                <div className="rounded-xl border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
                  <h3 className="text-sm font-semibold tracking-tight text-neutral-950 dark:text-white">
                    In-Stock Alternative Products
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {alternatives.map((alt) => (
                      <div
                        key={alt.id}
                        className="flex items-center justify-between rounded-lg border border-neutral-200/80 bg-neutral-50/70 px-3 py-2.5 text-xs dark:border-white/[0.08] dark:bg-[#151518]"
                      >
                        <div>
                          <p className="font-semibold text-neutral-950 dark:text-white">
                            {alt.name}
                          </p>
                          <p className="text-neutral-500 dark:text-neutral-400">
                            {alt.sku} · {alt.colour} · Size {alt.size}
                          </p>
                          <p className="mt-0.5 text-[11px] text-blue-700 dark:text-blue-400">
                            {alt.match_reason}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-neutral-950 tabular-nums dark:text-white">
                            {formatINR(alt.unit_price)}
                          </p>
                          <p className="text-[11px] font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                            {alt.available_quantity} avail
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Delivery Estimate + Quotation Preview */}
              {(delivery || quotation) && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {/* Delivery Estimate (clearly labelled estimate) */}
                  {delivery && (
                    <div className="rounded-xl border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
                      <div className="flex items-center justify-between border-b border-neutral-100 pb-2.5 dark:border-white/[0.08]">
                        <div className="flex items-center gap-2">
                          <CalendarClock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                          <h3 className="text-sm font-semibold tracking-tight text-neutral-950 dark:text-white">
                            Delivery Estimate
                          </h3>
                        </div>
                        <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700 dark:bg-[#151518] dark:text-neutral-300">
                          Estimate Only · Not Guaranteed
                        </span>
                      </div>
                      <div className="mt-3 space-y-2 text-xs">
                        <div className="flex justify-between">
                          <span className="text-neutral-500 dark:text-neutral-400">
                            Estimated Delivery
                          </span>
                          <span className="font-semibold text-neutral-950 tabular-nums dark:text-white">
                            {delivery.estimated_delivery_date}
                          </span>
                        </div>
                        {delivery.requested_delivery_date && (
                          <div className="flex justify-between">
                            <span className="text-neutral-500 dark:text-neutral-400">
                              Customer Requested
                            </span>
                            <span
                              className={`font-semibold tabular-nums ${
                                delivery.meets_requested_date === false
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                              }`}
                            >
                              {delivery.requested_delivery_date}{' '}
                              {delivery.meets_requested_date === false ? '(Tight)' : '(On Track)'}
                            </span>
                          </div>
                        )}
                        <p className="pt-1 leading-relaxed text-neutral-600 dark:text-neutral-300">
                          {delivery.reason}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Quotation Preview */}
                  {quotation && (
                    <div className="rounded-xl border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
                      <div className="flex items-center justify-between border-b border-neutral-100 pb-2.5 dark:border-white/[0.08]">
                        <div className="flex items-center gap-2">
                          <FileSpreadsheet className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                          <h3 className="text-sm font-semibold tracking-tight text-neutral-950 dark:text-white">
                            Quotation Preview
                          </h3>
                        </div>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/12 dark:text-amber-300">
                          {quotation.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="mt-3 space-y-1.5 text-xs">
                        <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                          <span>Quotation #</span>
                          <span className="font-medium text-neutral-950 tabular-nums dark:text-white">
                            {quotation.quotation_number}
                          </span>
                        </div>
                        <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                          <span className="tabular-nums">
                            {quotation.quantity} × {formatINR(quotation.unit_price)}
                          </span>
                          <span className="tabular-nums text-neutral-950 dark:text-neutral-100">
                            {formatINR(quotation.subtotal)}
                          </span>
                        </div>
                        <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                          <span>
                            Bulk Discount{' '}
                            {quotation.bulk_discount_applied
                              ? `(${Math.round(quotation.bulk_discount_rate * 100)}%)`
                              : ''}
                          </span>
                          <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                            -{formatINR(quotation.discount)}
                          </span>
                        </div>
                        <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                          <span>GST ({Math.round((quotation.tax_rate || 0.05) * 100)}%)</span>
                          <span className="tabular-nums text-neutral-950 dark:text-neutral-100">
                            {formatINR(quotation.tax)}
                          </span>
                        </div>
                        <div className="flex justify-between border-t border-neutral-200/80 pt-2 text-sm font-semibold text-neutral-950 dark:border-white/[0.08] dark:text-white">
                          <span>Total Quote</span>
                          <span className="tabular-nums">{formatINR(quotation.total)}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Approval CTA Footer */}
              {result.approval_request && (
                <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-5 py-4 sm:flex-row sm:items-center dark:border-blue-500/25 dark:bg-blue-500/12">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
                    <div className="text-xs">
                      <p className="font-semibold text-neutral-950 dark:text-white">
                        Approval #{result.approval_request.id} queued (No stock deducted yet)
                      </p>
                      <p className="text-neutral-600 dark:text-neutral-300">
                        Review quantities, delivery date, or discount in the Approval Centre.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onGoToApprovals}
                    className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-gradient-to-b from-blue-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(37,99,235,0.3),inset_0_1px_0_rgba(255,255,255,0.18)] transition hover:from-blue-500 hover:to-indigo-500"
                  >
                    Go to Approval Centre
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
