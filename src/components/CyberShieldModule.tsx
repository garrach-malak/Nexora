import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Link2,
  Lock,
  MailWarning,
  ShieldCheck,
} from 'lucide-react';
import {
  analyzePasswordStrength,
  analyzePhishingMessage,
  analyzeUrlSafety,
} from '../services/securityAnalyzers';
import type { SecurityActivityCompletion } from '../types/nexora';

interface CyberShieldModuleProps {
  progress: SecurityActivityCompletion[];
  onCompleteActivity: (activityKey: string) => Promise<void>;
}

const PHISHING_SAMPLES = [
  {
    label: 'Campus IT Credential Trap',
    text: 'URGENT: Your university email account will be suspended within 2 hours due to an unverified login. Click http://198.51.100.42/campus-verify to verify your password and enter your one-time code immediately.',
  },
  {
    label: 'Lookalike Billing Alert',
    text: 'Dear Customer, final warning: your Micr0soft 365 student license expires today. Confirm your credentials and credit card at https://micr0soft-support.xyz/login?redirect=verify',
  },
  {
    label: 'Legitimate Lab Notice',
    text: 'Hi Maya, please remember to upload your Computer Networks lab report to the official university learning portal before Friday at 17:00. Office hours remain in Room 304.',
  },
];

const SECURITY_LABS = [
  {
    key: 'password_lab',
    title: 'Password Entropy & Strength Lab',
    points: 25,
    summary: 'Craft a 12+ character passphrase scoring Strong or Resilient in the local analyzer.',
  },
  {
    key: 'phishing_lab',
    title: 'Phishing Signal Inspection Drill',
    points: 30,
    summary: 'Analyze a suspicious message and review urgency, link, and credential warning signs.',
  },
  {
    key: 'url_lab',
    title: 'URL Structure & Spoof Audit',
    points: 30,
    summary: 'Inspect a URL for IP hosts, "@" credential masking, or Punycode homograph tricks.',
  },
  {
    key: 'mfa_checklist',
    title: 'Account Hardening & MFA Checklist',
    points: 25,
    summary: 'Verify authenticator-based MFA, recovery codes, and unique password-manager storage.',
  },
  {
    key: 'social_engineering',
    title: 'Social Engineering Defense Guide',
    points: 25,
    summary: 'Review verification-out-of-band rules before sharing sensitive student or financial data.',
  },
];

export function CyberShieldModule({ progress, onCompleteActivity }: CyberShieldModuleProps) {
  const [activeTool, setActiveTool] = useState<'password' | 'phishing' | 'url' | 'awareness'>(
    'password'
  );

  // Password state (strictly local, never transmitted or persisted)
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Phishing state
  const [messageInput, setMessageInput] = useState('');

  // URL state
  const [urlInput, setUrlInput] = useState('');

  const [completingKey, setCompletingKey] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const completedKeys = useMemo(
    () => new Set(progress.map((p) => p.activityKey)),
    [progress]
  );

  const passwordAnalysis = useMemo(
    () => analyzePasswordStrength(passwordInput),
    [passwordInput]
  );
  const phishingAnalysis = useMemo(
    () => analyzePhishingMessage(messageInput),
    [messageInput]
  );
  const urlAnalysis = useMemo(() => analyzeUrlSafety(urlInput), [urlInput]);

  const handleMarkLab = async (key: string) => {
    if (completedKeys.has(key) || completingKey) return;
    setCompletingKey(key);
    setStatusNote(null);
    try {
      await onCompleteActivity(key);
      setStatusNote('Security lab recorded and points added to your Digital Intelligence Score.');
    } finally {
      setCompletingKey(null);
    }
  };

  const awarenessPercent = Math.round((progress.length / SECURITY_LABS.length) * 100);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-mono text-[#766C79] dark:text-[#ABA0B2]">
            Module 01 · Digital Security Center
          </div>
          <h1 className="font-display text-2xl font-bold text-[#28212C] dark:text-[#F2ECF3]">
            CyberShield Security Lab
          </h1>
          <p className="text-sm text-[#766C79] dark:text-[#ABA0B2] max-w-2xl">
            Practice defensive digital hygiene with local password analysis, heuristic phishing
            inspection, and safe URL structure auditing.
          </p>
        </div>

        <div className="p-4 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm shrink-0 min-w-[210px]">
          <div className="flex items-center justify-between text-xs text-[#766C79] dark:text-[#ABA0B2]">
            <span>Awareness Score</span>
            <span className="font-mono font-semibold text-[#72516F] dark:text-[#D99AB5]">
              {awarenessPercent}%
            </span>
          </div>
          <div className="font-mono text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3] mt-1">
            {progress.length} / {SECURITY_LABS.length} Labs
          </div>
          <div className="h-1.5 w-full bg-[#DCD2DC] dark:bg-[#3B3245] mt-2 rounded-sm overflow-hidden">
            <div
              className="h-full bg-[#72516F] dark:bg-[#D99AB5] transition-all duration-200"
              style={{ width: `${awarenessPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Segmented Tool Switcher */}
      <div className="flex flex-wrap gap-2 bg-[#EFE9EF] dark:bg-[#1F1A26] p-1.5 border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm">
        {[
          { id: 'password' as const, label: 'Password Checker', icon: Lock },
          { id: 'phishing' as const, label: 'Phishing Detector', icon: MailWarning },
          { id: 'url' as const, label: 'URL Analyzer', icon: Link2 },
          { id: 'awareness' as const, label: 'Awareness & Labs', icon: ShieldCheck },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTool === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTool(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#72516F] text-white'
                  : 'text-[#28212C] dark:text-[#E9DDE8] hover:bg-white/60 dark:hover:bg-[#28212F]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {statusNote && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-600/40 rounded-sm text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusNote}</span>
        </div>
      )}

      {/* TOOL A: PASSWORD STRENGTH CHECKER */}
      {activeTool === 'password' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                Password Strength Checker
              </h2>
              <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                Privacy guarantee: passwords entered here are evaluated strictly in browser memory
                and are never stored, logged, or transmitted over the network.
              </p>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="nexora-password-input"
                className="block text-xs font-medium text-[#28212C] dark:text-[#E9DDE8]"
              >
                Test a Password or Passphrase
              </label>
              <div className="flex items-center border border-[#DCD2DC] dark:border-[#3B3245] bg-[#F8F5F8] dark:bg-[#17141D] rounded-sm focus-within:border-[#72516F] dark:focus-within:border-[#D99AB5]">
                <input
                  id="nexora-password-input"
                  type={showPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Try a 4-word passphrase with symbols..."
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-transparent text-[#28212C] dark:text-[#F2ECF3] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="px-3 py-2 text-[#766C79] hover:text-[#28212C] dark:text-[#ABA0B2] dark:hover:text-[#F2ECF3]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* 5-segment strength bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                  Rating: {passwordAnalysis.level}
                </span>
                <span className="font-mono text-[#766C79] dark:text-[#ABA0B2]">
                  Score {passwordAnalysis.score}/100 · ~{passwordAnalysis.entropyBits} bits entropy
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[20, 40, 60, 80, 95].map((threshold, idx) => {
                  const filled = passwordInput.length > 0 && passwordAnalysis.score >= threshold - 15;
                  const barColor =
                    passwordAnalysis.score >= 68
                      ? 'bg-emerald-600 dark:bg-emerald-400'
                      : passwordAnalysis.score >= 48
                      ? 'bg-amber-600 dark:bg-amber-400'
                      : 'bg-red-600 dark:bg-red-400';
                  return (
                    <div
                      key={idx}
                      className={`h-2 rounded-sm transition-colors ${
                        filled ? barColor : 'bg-[#EFE9EF] dark:bg-[#17141D]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Character Criteria Matrix */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2">
              {[
                { label: '12+ Characters', ok: passwordAnalysis.checks.minLength12 },
                { label: 'Uppercase (A-Z)', ok: passwordAnalysis.checks.hasUpper },
                { label: 'Lowercase (a-z)', ok: passwordAnalysis.checks.hasLower },
                { label: 'Numeric (0-9)', ok: passwordAnalysis.checks.hasDigit },
                { label: 'Special Symbol', ok: passwordAnalysis.checks.hasSymbol },
                { label: 'No Common Pattern', ok: passwordAnalysis.checks.noCommonPattern },
              ].map((item) => (
                <div
                  key={item.label}
                  className="p-2.5 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm flex items-center gap-2 text-xs"
                >
                  <span
                    className={`font-mono font-bold ${
                      item.ok
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-[#766C79] dark:text-[#ABA0B2]'
                    }`}
                  >
                    {item.ok ? '[OK]' : '[--]'}
                  </span>
                  <span className="text-[#28212C] dark:text-[#E9DDE8] truncate">{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <h3 className="font-display text-base font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                Actionable Recommendations
              </h3>
              <ul className="space-y-2">
                {passwordAnalysis.suggestions.map((tip, idx) => (
                  <li
                    key={idx}
                    className="p-3 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-xs text-[#28212C] dark:text-[#E9DDE8] leading-relaxed"
                  >
                    {tip}
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-[#DCD2DC] dark:border-[#3B3245] flex items-center justify-between gap-3">
              <div className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                {completedKeys.has('password_lab')
                  ? 'Password Lab completed (+25 pts)'
                  : 'Reach Strong or Resilient to claim lab credit'}
              </div>
              <button
                type="button"
                disabled={
                  completedKeys.has('password_lab') ||
                  passwordAnalysis.score < 68 ||
                  completingKey === 'password_lab'
                }
                onClick={() => handleMarkLab('password_lab')}
                className="px-3.5 py-2 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm transition-colors disabled:opacity-45 whitespace-nowrap"
              >
                {completedKeys.has('password_lab') ? 'Completed' : 'Claim +25 pts'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOOL B: PHISHING DETECTOR */}
      {activeTool === 'phishing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                Phishing Signal Detector
              </h2>
              <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                Educational heuristic analyzer — highlights common social-engineering patterns, not
                a guaranteed security filter.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {PHISHING_SAMPLES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => setMessageInput(sample.text)}
                  className="px-3 py-1.5 text-xs border border-[#DCD2DC] dark:border-[#3B3245] bg-[#F8F5F8] dark:bg-[#17141D] hover:border-[#72516F] text-[#28212C] dark:text-[#E9DDE8] rounded-sm transition-colors whitespace-nowrap"
                >
                  Sample: {sample.label}
                </button>
              ))}
            </div>

            <textarea
              rows={7}
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              placeholder="Paste a suspicious email, SMS, or direct message here to inspect warning signs..."
              className="w-full p-3.5 text-sm bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-[#28212C] dark:text-[#F2ECF3] focus:outline-none focus:border-[#72516F] dark:focus:border-[#D99AB5]"
            />

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setMessageInput('')}
                className="px-3 py-1.5 text-xs border border-[#DCD2DC] dark:border-[#3B3245] text-[#766C79] dark:text-[#ABA0B2] hover:text-[#28212C] dark:hover:text-[#F2ECF3] rounded-sm"
              >
                Clear Text
              </button>
              <button
                type="button"
                disabled={
                  completedKeys.has('phishing_lab') ||
                  messageInput.trim().length < 20 ||
                  completingKey === 'phishing_lab'
                }
                onClick={() => handleMarkLab('phishing_lab')}
                className="px-3.5 py-2 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm transition-colors disabled:opacity-45 whitespace-nowrap"
              >
                {completedKeys.has('phishing_lab') ? 'Phishing Lab Completed' : 'Record Inspection (+30 pts)'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#DCD2DC] dark:border-[#3B3245]">
              <div>
                <div className="text-xs text-[#766C79] dark:text-[#ABA0B2]">Heuristic Assessment</div>
                <div className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                  {phishingAnalysis.riskLevel}
                </div>
              </div>
              <span className="font-mono text-base font-semibold text-[#72516F] dark:text-[#D99AB5]">
                Risk {phishingAnalysis.riskScore}/100
              </span>
            </div>

            <p className="text-xs text-[#28212C] dark:text-[#E9DDE8] leading-relaxed">
              {phishingAnalysis.summary}
            </p>

            {phishingAnalysis.signals.length > 0 && (
              <div className="space-y-2.5">
                {phishingAnalysis.signals.map((sig, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="flex items-center gap-1.5 text-[#28212C] dark:text-[#F2ECF3]">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        {sig.category}
                      </span>
                      <span className="font-mono uppercase text-[11px] text-[#766C79] dark:text-[#ABA0B2]">
                        {sig.severity}
                      </span>
                    </div>
                    <p className="text-xs text-[#766C79] dark:text-[#ABA0B2] leading-relaxed">
                      {sig.detail}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL C: URL ANALYZER */}
      {activeTool === 'url' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                Safe URL Structure Analyzer
              </h2>
              <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                Inspects domains, IP addresses, "@" masking, Punycode, and redirect parameters
                offline. Suspicious links are never opened or fetched automatically.
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#28212C] dark:text-[#E9DDE8]">
                Paste URL to Inspect
              </label>
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="e.g. https://portal.university.edu@203.0.113.45/login"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-[#28212C] dark:text-[#F2ECF3] focus:outline-none focus:border-[#72516F]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                'https://portal.university.edu@203.0.113.45/login',
                'http://192.0.2.15:8080/update?redirect=auth',
                'https://xn--pple-43d.com/verify',
                'https://docs.python.org/3/library/',
              ].map((sampleUrl) => (
                <button
                  key={sampleUrl}
                  type="button"
                  onClick={() => setUrlInput(sampleUrl)}
                  className="px-2.5 py-1 text-[11px] font-mono border border-[#DCD2DC] dark:border-[#3B3245] bg-[#F8F5F8] dark:bg-[#17141D] hover:border-[#72516F] text-[#28212C] dark:text-[#E9DDE8] rounded-sm truncate max-w-xs"
                >
                  {sampleUrl}
                </button>
              ))}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={
                  completedKeys.has('url_lab') ||
                  !urlInput.trim() ||
                  completingKey === 'url_lab'
                }
                onClick={() => handleMarkLab('url_lab')}
                className="px-3.5 py-2 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm transition-colors disabled:opacity-45 whitespace-nowrap"
              >
                {completedKeys.has('url_lab') ? 'URL Lab Completed' : 'Record URL Audit (+30 pts)'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-4">
            <div className="pb-3 border-b border-[#DCD2DC] dark:border-[#3B3245] flex items-center justify-between">
              <div>
                <div className="text-xs text-[#766C79] dark:text-[#ABA0B2]">Structural Verdict</div>
                <div className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                  {urlInput.trim() ? urlAnalysis.riskLevel : 'Awaiting URL'}
                </div>
              </div>
              {urlAnalysis.valid && (
                <span className="font-mono text-xs text-[#72516F] dark:text-[#D99AB5]">
                  {urlAnalysis.protocol}
                </span>
              )}
            </div>

            {urlAnalysis.valid && (
              <div className="p-3 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-xs space-y-1">
                <div className="text-[#766C79] dark:text-[#ABA0B2]">Resolved Host</div>
                <div className="font-mono font-semibold text-[#28212C] dark:text-[#F2ECF3] break-all">
                  {urlAnalysis.hostname}
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              {urlAnalysis.findings.length === 0 ? (
                <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                  Enter or select a sample URL to inspect its parsed protocol, host, and risk
                  markers.
                </p>
              ) : (
                urlAnalysis.findings.map((f, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-[#28212C] dark:text-[#F2ECF3]">{f.check}</span>
                      <span
                        className={`font-mono uppercase text-[11px] ${
                          f.status === 'pass'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : f.status === 'warn'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {f.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#766C79] dark:text-[#ABA0B2] leading-relaxed">
                      {f.detail}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TOOL D: SECURITY AWARENESS SCORE & LABS */}
      {activeTool === 'awareness' && (
        <div className="bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                Security Awareness Checklist & Learning Labs
              </h2>
              <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                Complete practical security habits to earn CyberShield progress and unlock badges.
              </p>
            </div>
            <span className="font-mono text-xs text-[#72516F] dark:text-[#D99AB5]">
              {progress.reduce((sum, p) => sum + p.pointsEarned, 0)} pts earned
            </span>
          </div>

          <div className="divide-y divide-[#DCD2DC] dark:divide-[#3B3245] border-y border-[#DCD2DC] dark:border-[#3B3245]">
            {SECURITY_LABS.map((lab) => {
              const done = completedKeys.has(lab.key);
              return (
                <div
                  key={lab.key}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                        {lab.title}
                      </span>
                      <span className="font-mono text-xs text-[#72516F] dark:text-[#D99AB5]">
                        +{lab.points} pts
                      </span>
                    </div>
                    <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">{lab.summary}</p>
                  </div>
                  <button
                    type="button"
                    disabled={done || completingKey === lab.key}
                    onClick={() => handleMarkLab(lab.key)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                      done
                        ? 'bg-[#EFE9EF] dark:bg-[#17141D] text-emerald-700 dark:text-emerald-400 border border-[#DCD2DC] dark:border-[#3B3245]'
                        : 'bg-[#72516F] hover:bg-[#5E415B] text-white'
                    }`}
                  >
                    {done ? 'Completed' : completingKey === lab.key ? 'Saving...' : 'Mark Complete'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
