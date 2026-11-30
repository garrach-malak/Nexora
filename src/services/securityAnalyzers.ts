export interface PasswordAnalysis {
  score: number; // 0-100
  level: 'Very Weak' | 'Weak' | 'Moderate' | 'Strong' | 'Resilient';
  entropyBits: number;
  checks: {
    minLength12: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasDigit: boolean;
    hasSymbol: boolean;
    noCommonPattern: boolean;
  };
  suggestions: string[];
}

const COMMON_WEAK_TOKENS = [
  'password',
  '123456',
  '12345678',
  'qwerty',
  'admin',
  'letmein',
  'welcome',
  'student',
  'university',
  'nexora',
  'abc123',
  'iloveyou',
  'passw0rd',
];

export function analyzePasswordStrength(password: string): PasswordAnalysis {
  if (!password) {
    return {
      score: 0,
      level: 'Very Weak',
      entropyBits: 0,
      checks: {
        minLength12: false,
        hasUpper: false,
        hasLower: false,
        hasDigit: false,
        hasSymbol: false,
        noCommonPattern: true,
      },
      suggestions: ['Enter a password or passphrase above to inspect its strength locally.'],
    };
  }

  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  const minLength12 = password.length >= 12;

  const lower = password.toLowerCase();
  const hasCommonToken = COMMON_WEAK_TOKENS.some((tok) => lower.includes(tok));
  const hasRepeated = /(.)\1{2,}/.test(password);
  const hasSequential =
    /(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|asdf|zxcv)/i.test(password);
  const noCommonPattern = !hasCommonToken && !hasRepeated && !hasSequential;

  let charsetSize = 0;
  if (hasLower) charsetSize += 26;
  if (hasUpper) charsetSize += 26;
  if (hasDigit) charsetSize += 10;
  if (hasSymbol) charsetSize += 32;
  if (charsetSize === 0) charsetSize = 1;

  const rawEntropy = Math.round(password.length * Math.log2(charsetSize));
  const entropyBits = noCommonPattern ? rawEntropy : Math.max(8, Math.round(rawEntropy * 0.55));

  let score = 0;
  score += Math.min(40, password.length * 2.5);
  if (hasUpper) score += 12;
  if (hasLower) score += 10;
  if (hasDigit) score += 12;
  if (hasSymbol) score += 16;
  if (password.length >= 16) score += 10;
  if (!noCommonPattern) score -= 30;

  score = Math.max(5, Math.min(100, Math.round(score)));

  let level: PasswordAnalysis['level'] = 'Very Weak';
  if (score >= 85) level = 'Resilient';
  else if (score >= 68) level = 'Strong';
  else if (score >= 48) level = 'Moderate';
  else if (score >= 28) level = 'Weak';

  const suggestions: string[] = [];
  if (password.length < 12) suggestions.push('Use at least 12 characters (16+ for passphrases).');
  if (!hasUpper || !hasLower) suggestions.push('Mix uppercase and lowercase letters.');
  if (!hasDigit) suggestions.push('Include numbers that are not birth years or sequences.');
  if (!hasSymbol) suggestions.push('Add punctuation or special symbols.');
  if (hasCommonToken) suggestions.push('Avoid dictionary words like "password", "admin", or "student".');
  if (hasRepeated || hasSequential)
    suggestions.push('Remove repeated characters ("aaa") or keyboard sequences ("1234", "qwerty").');
  if (suggestions.length === 0) {
    suggestions.push('Strong structure. Store it uniquely in a reputable password manager and pair with MFA.');
  }

  return {
    score,
    level,
    entropyBits,
    checks: {
      minLength12,
      hasUpper,
      hasLower,
      hasDigit,
      hasSymbol,
      noCommonPattern,
    },
    suggestions,
  };
}

export interface PhishingSignal {
  category: string;
  severity: 'low' | 'medium' | 'high';
  detail: string;
}

export interface PhishingAnalysis {
  riskScore: number; // 0-100
  riskLevel: 'Low Risk' | 'Elevated Caution' | 'High Phishing Risk';
  signals: PhishingSignal[];
  summary: string;
}

export function analyzePhishingMessage(message: string): PhishingAnalysis {
  const text = message.trim();
  if (!text) {
    return {
      riskScore: 0,
      riskLevel: 'Low Risk',
      signals: [],
      summary: 'Paste an email, SMS, or direct message to scan for common phishing patterns.',
    };
  }

  const signals: PhishingSignal[] = [];
  const lower = text.toLowerCase();

  // 1. Urgency & pressure
  if (
    /(urgent|immediately|within 24 hours|within 2 hours|account suspended|will be terminated|final warning|act now|expires today)/i.test(
      text
    )
  ) {
    signals.push({
      category: 'Artificial Urgency',
      severity: 'high',
      detail: 'Uses countdown pressure or threat of account suspension to rush your judgment.',
    });
  }

  // 2. Credential / OTP / financial requests
  if (
    /(verify your password|confirm your credentials|enter your pin|one-time code|otp|credit card|bank details|wire transfer|gift card|ssn|social security)/i.test(
      text
    )
  ) {
    signals.push({
      category: 'Sensitive Data Request',
      severity: 'high',
      detail: 'Requests passwords, one-time codes, banking info, or identity numbers.',
    });
  }

  // 3. Suspicious links / IP URLs / shorteners
  const urls = text.match(/https?:\/\/[^\s)]+/gi) || [];
  for (const u of urls) {
    if (/^https?:\/\/\d{1,3}(\.\d{1,3}){3}/i.test(u)) {
      signals.push({
        category: 'Raw IP Link',
        severity: 'high',
        detail: `Contains a numeric IP URL (${u.slice(0, 48)}) instead of an institutional domain.`,
      });
    } else if (/^http:\/\//i.test(u)) {
      signals.push({
        category: 'Unencrypted HTTP Link',
        severity: 'medium',
        detail: `Link uses unencrypted http:// (${u.slice(0, 48)}).`,
      });
    } else if (/(bit\.ly|tinyurl\.com|t\.co|rb\.gy|cutt\.ly)/i.test(u)) {
      signals.push({
        category: 'Shortened URL',
        severity: 'medium',
        detail: `Uses a URL shortener (${u}) that obscures the real destination.`,
      });
    } else if (/@/.test(u) || /xn--/i.test(u)) {
      signals.push({
        category: 'Deceptive URL Syntax',
        severity: 'high',
        detail: `Link contains "@" credential masking or Punycode ("xn--") characters.`,
      });
    }
  }

  // 4. Generic greeting / impersonation
  if (/(dear customer|dear user|dear valued member|dear account holder)/i.test(lower)) {
    signals.push({
      category: 'Generic Salutation',
      severity: 'low',
      detail: 'Addresses you generically rather than by your real registered name.',
    });
  }

  // 5. Lookalike / mismatched domain mentions
  if (/(paypa1|micr0soft|g00gle|secure-login|verify-account|update-portal|campus-it-helpdesk\.(xyz|top|tk|info))/i.test(lower)) {
    signals.push({
      category: 'Lookalike Domain Pattern',
      severity: 'high',
      detail: 'References a typosquatted brand name or high-risk verification subdomain.',
    });
  }

  // 6. Unexpected attachment cues
  if (/(\.exe|\.scr|\.zip|\.html\b|attached invoice|open the attachment)/i.test(lower)) {
    signals.push({
      category: 'Risky Attachment Prompt',
      severity: 'medium',
      detail: 'Encourages opening an unexpected attachment or executable archive.',
    });
  }

  let riskScore = 0;
  for (const s of signals) {
    riskScore += s.severity === 'high' ? 32 : s.severity === 'medium' ? 18 : 10;
  }
  riskScore = Math.min(100, riskScore);

  let riskLevel: PhishingAnalysis['riskLevel'] = 'Low Risk';
  if (riskScore >= 55) riskLevel = 'High Phishing Risk';
  else if (riskScore >= 20) riskLevel = 'Elevated Caution';

  const summary =
    signals.length === 0
      ? 'No common heuristic phishing indicators detected. Still verify the sender domain independently before sharing any sensitive information.'
      : `Detected ${signals.length} social-engineering or link warning indicator${signals.length === 1 ? '' : 's'}. Verify through an official bookmark rather than replying or clicking links.`;

  return { riskScore, riskLevel, signals, summary };
}

export interface UrlRiskFinding {
  check: string;
  status: 'pass' | 'warn' | 'risk';
  detail: string;
}

export interface UrlAnalysisResult {
  valid: boolean;
  normalizedUrl: string;
  hostname: string;
  protocol: string;
  riskLevel: 'Nominal Structure' | 'Caution Advised' | 'High Risk Pattern';
  findings: UrlRiskFinding[];
}

export function analyzeUrlSafety(rawInput: string): UrlAnalysisResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: '',
      hostname: '',
      protocol: '',
      riskLevel: 'Nominal Structure',
      findings: [],
    };
  }

  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      valid: false,
      normalizedUrl: trimmed,
      hostname: '',
      protocol: '',
      riskLevel: 'High Risk Pattern',
      findings: [
        {
          check: 'URL Syntax',
          status: 'risk',
          detail: 'Input could not be parsed as a valid web URL.',
        },
      ],
    };
  }

  const findings: UrlRiskFinding[] = [];
  let riskPoints = 0;

  if (parsed.protocol === 'https:') {
    findings.push({
      check: 'Transport Protocol',
      status: 'pass',
      detail: 'Uses HTTPS encryption (note: encryption alone does not verify site legitimacy).',
    });
  } else {
    riskPoints += 25;
    findings.push({
      check: 'Transport Protocol',
      status: 'risk',
      detail: `Uses "${parsed.protocol}" instead of HTTPS; traffic is not protected by TLS.`,
    });
  }

  const isIpHost =
    /^\d{1,3}(\.\d{1,3}){3}$/.test(parsed.hostname) || parsed.hostname.startsWith('[');
  if (isIpHost) {
    riskPoints += 40;
    findings.push({
      check: 'Host Structure',
      status: 'risk',
      detail: `Points directly to a raw IP address (${parsed.hostname}) rather than an accountable domain name.`,
    });
  } else {
    findings.push({
      check: 'Host Structure',
      status: 'pass',
      detail: `Resolves to named host "${parsed.hostname}".`,
    });
  }

  if (parsed.username || parsed.password || trimmed.includes('@')) {
    riskPoints += 45;
    findings.push({
      check: 'Credential Masking (@)',
      status: 'risk',
      detail:
        'Contains an "@" symbol in the authority section, a classic trick to disguise the real destination domain.',
    });
  }

  if (parsed.hostname.includes('xn--')) {
    riskPoints += 35;
    findings.push({
      check: 'IDN / Punycode',
      status: 'risk',
      detail:
        'Hostname contains Punycode ("xn--"), which can be used in homograph attacks to mimic trusted brands.',
    });
  }

  const labels = parsed.hostname.split('.').filter(Boolean);
  if (labels.length >= 4) {
    riskPoints += 20;
    findings.push({
      check: 'Subdomain Depth',
      status: 'warn',
      detail: `Has ${labels.length} domain segments; attackers often bury the real domain behind familiar-looking subdomains.`,
    });
  }

  const riskyTlds = ['.xyz', '.top', '.tk', '.ml', '.ga', '.cf', '.gq', '.zip', '.mov'];
  if (riskyTlds.some((tld) => parsed.hostname.endsWith(tld))) {
    riskPoints += 15;
    findings.push({
      check: 'Top-Level Domain',
      status: 'warn',
      detail: 'Uses a TLD frequently abused in disposable phishing campaigns—verify carefully.',
    });
  }

  if (/(bit\.ly|tinyurl\.com|t\.co|rb\.gy|ow\.ly)/i.test(parsed.hostname)) {
    riskPoints += 20;
    findings.push({
      check: 'Link Shortener',
      status: 'warn',
      detail: 'Shortened link hides the final destination URL until visited.',
    });
  }

  if (parsed.port && !['80', '443'].includes(parsed.port)) {
    riskPoints += 20;
    findings.push({
      check: 'Non-Standard Port',
      status: 'warn',
      detail: `Targets non-standard port :${parsed.port}.`,
    });
  }

  if (/(redirect=|next=|token=|login=|verify=)/i.test(parsed.search)) {
    riskPoints += 15;
    findings.push({
      check: 'Query Parameters',
      status: 'warn',
      detail: 'Contains redirect or authentication parameters that warrant careful domain verification.',
    });
  }

  let riskLevel: UrlAnalysisResult['riskLevel'] = 'Nominal Structure';
  if (riskPoints >= 40) riskLevel = 'High Risk Pattern';
  else if (riskPoints >= 15) riskLevel = 'Caution Advised';

  return {
    valid: true,
    normalizedUrl: parsed.href,
    hostname: parsed.hostname,
    protocol: parsed.protocol.replace(':', '').toUpperCase(),
    riskLevel,
    findings,
  };
}
