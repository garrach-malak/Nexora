import type { ArenaCategory, ArenaDifficulty, ArenaQuestion } from '../types/nexora.ts';

export const ARENA_QUESTIONS: ArenaQuestion[] = [
  // ==================== CYBERSECURITY ====================
  {
    id: 'sec-f-1',
    category: 'Cybersecurity',
    difficulty: 'Foundations',
    prompt: 'What is the primary security benefit of enabling Multi-Factor Authentication (MFA) on a student account?',
    options: [
      'It encrypts all emails sent from the account automatically',
      'It requires an additional verification factor even if your password is compromised',
      'It allows you to reuse the same password safely across multiple websites',
      'It blocks all spam messages from reaching your inbox',
    ],
    correctIndex: 1,
    explanation:
      'MFA adds a second independent barrier (such as an authenticator code or security key) so stolen credentials alone cannot grant access.',
  },
  {
    id: 'sec-f-2',
    category: 'Cybersecurity',
    difficulty: 'Foundations',
    prompt: 'Which password practice produces the strongest resistance against brute-force guessing?',
    options: [
      'Replacing the letter "a" with "@" in a common 8-letter word',
      'Using your university student ID followed by your birth year',
      'A unique 16+ character passphrase combining unrelated words and symbols',
      'Changing a short 6-character password every 30 days',
    ],
    correctIndex: 2,
    explanation:
      'Length and unpredictability drive password entropy. Long, unique passphrases exponentially increase cracking time compared to short character substitutions.',
  },
  {
    id: 'sec-f-3',
    category: 'Cybersecurity',
    difficulty: 'Foundations',
    prompt: 'You receive an urgent message claiming your campus email will be deleted in 2 hours unless you verify your password via a link. What is this tactic called?',
    options: [
      'Load balancing',
      'Phishing with artificial urgency',
      'Certificate pinning',
      'Port forwarding',
    ],
    correctIndex: 1,
    explanation:
      'Phishing attacks frequently manufacture false deadlines and fear to push targets into clicking deceptive links without verifying the sender.',
  },
  {
    id: 'sec-i-1',
    category: 'Cybersecurity',
    difficulty: 'Intermediate',
    prompt: 'What does a link formatted like "https://portal.university.edu@203.0.113.45/login" actually point to in modern browsers?',
    options: [
      'The university portal subdomain on port 443',
      'The IP address 203.0.113.45 using "portal.university.edu" as the userinfo field',
      'A secure federated single sign-on redirect',
      'An encrypted local loopback service',
    ],
    correctIndex: 1,
    explanation:
      'In URL syntax (user:pass@host), text before the "@" symbol is treated as user credentials, while the actual destination host comes after "@".',
  },
  {
    id: 'sec-i-2',
    category: 'Cybersecurity',
    difficulty: 'Intermediate',
    prompt: 'Why should security-sensitive session tokens NOT be stored in browser localStorage when building web applications?',
    options: [
      'localStorage is cleared every time a user opens a new tab',
      'Any JavaScript running on the page (including XSS payloads) can read localStorage',
      'localStorage only accepts numeric values',
      'localStorage automatically transmits tokens to third-party domains',
    ],
    correctIndex: 1,
    explanation:
      'Unlike HttpOnly cookies or isolated in-memory variables, localStorage is readable by any script executing in the origin, making it vulnerable to Cross-Site Scripting (XSS).',
  },
  {
    id: 'sec-i-3',
    category: 'Cybersecurity',
    difficulty: 'Intermediate',
    prompt: 'What is the purpose of parameterized SQL queries (prepared statements)?',
    options: [
      'To compress database tables before backups',
      'To separate SQL command structure from user-supplied data so input cannot alter query logic',
      'To bypass database authentication checks safely',
      'To cache query results in browser memory',
    ],
    correctIndex: 1,
    explanation:
      'Parameterized queries bind user inputs strictly as data values rather than executable SQL syntax, preventing SQL injection attacks.',
  },
  {
    id: 'sec-a-1',
    category: 'Cybersecurity',
    difficulty: 'Advanced',
    prompt: 'In an IDN homograph attack, how do attackers make a malicious domain look identical to a trusted brand?',
    options: [
      'By registering an expired SSL certificate from an old server',
      'By substituting visually similar Unicode characters (such as Cyrillic letters) encoded via Punycode (xn--)',
      'By modifying the user’s local hosts file remotely via CSS',
      'By setting an unusually low DNS TTL record',
    ],
    correctIndex: 1,
    explanation:
      'Internationalized Domain Names allow non-ASCII scripts; attackers mix lookalike glyphs (homoglyphs) which browsers expose as xn-- Punycode when suspicious.',
  },
  {
    id: 'sec-a-2',
    category: 'Cybersecurity',
    difficulty: 'Advanced',
    prompt: 'Which defense specifically mitigates Server-Side Request Forgery (SSRF) when a backend fetches user-provided URLs?',
    options: [
      'Enabling gzip compression on Express responses',
      'Allowlisting expected schemes/hosts and blocking loopback, link-local (169.254.0.0/16), and private IP ranges',
      'Setting Content-Type: application/json on the client request',
      'Increasing the server request timeout to 60 seconds',
    ],
    correctIndex: 1,
    explanation:
      'SSRF defenses validate URL schemes (http/https), resolve and block private/loopback/cloud-metadata IP ranges, and enforce strict destination allowlists.',
  },
  {
    id: 'sec-a-3',
    category: 'Cybersecurity',
    difficulty: 'Advanced',
    prompt: 'Why is the Principle of Least Privilege essential in Row Level Security (RLS) policies?',
    options: [
      'It ensures every authenticated user can read all tables for faster debugging',
      'It restricts each identity to only the rows and operations required for its role, limiting blast radius',
      'It removes the need for server-side input validation',
      'It disables foreign key constraints for better throughput',
    ],
    correctIndex: 1,
    explanation:
      'RLS enforces per-row authorization at the database layer so compromised or curious clients cannot read or mutate records owned by other users.',
  },

  // ==================== PROGRAMMING ====================
  {
    id: 'prg-f-1',
    category: 'Programming',
    difficulty: 'Foundations',
    prompt: 'What is the time complexity of looking up a key in a well-distributed hash table (average case)?',
    options: ['O(n log n)', 'O(n)', 'O(1)', 'O(log n)'],
    correctIndex: 2,
    explanation:
      'A hash function maps keys directly to bucket indices, yielding O(1) constant-time average lookup regardless of collection size.',
  },
  {
    id: 'prg-f-2',
    category: 'Programming',
    difficulty: 'Foundations',
    prompt: 'In Git, what does "git commit" do after staging files with "git add"?',
    options: [
      'Uploads changes immediately to the remote GitHub repository',
      'Records a new snapshot of staged changes in the local repository history',
      'Deletes untracked files from the working directory',
      'Merges the main branch into all other branches',
    ],
    correctIndex: 1,
    explanation:
      'git commit creates a permanent local commit snapshot in history; git push is what later transfers commits to a remote repository.',
  },
  {
    id: 'prg-f-3',
    category: 'Programming',
    difficulty: 'Foundations',
    prompt: 'Which data structure follows the Last-In, First-Out (LIFO) ordering principle?',
    options: ['Queue', 'Stack', 'Binary Search Tree', 'Linked List'],
    correctIndex: 1,
    explanation:
      'A stack pushes and pops elements from the top, making the most recently added item the first one removed (LIFO).',
  },
  {
    id: 'prg-i-1',
    category: 'Programming',
    difficulty: 'Intermediate',
    prompt: 'In TypeScript, what is the key difference between "unknown" and "any"?',
    options: [
      '"unknown" is only available in Node.js environments',
      '"unknown" requires type narrowing or checking before performing operations, whereas "any" disables type checking',
      '"any" cannot hold primitive values like numbers or strings',
      'They are identical aliases at compile time',
    ],
    correctIndex: 1,
    explanation:
      'unknown is the type-safe counterpart to any: you can assign anything to unknown, but TypeScript requires narrowing before accessing properties or calling methods.',
  },
  {
    id: 'prg-i-2',
    category: 'Programming',
    difficulty: 'Intermediate',
    prompt: 'Why is an operation called "idempotent" in distributed systems and APIs?',
    options: [
      'It runs only once per server restart',
      'Applying the same operation multiple times produces the same state as applying it once',
      'It executes asynchronously without returning a response',
      'It automatically encrypts its request payload',
    ],
    correctIndex: 1,
    explanation:
      'Idempotency protects against duplicate network retries and reconnects because repeating the request will not corrupt state or duplicate records.',
  },
  {
    id: 'prg-i-3',
    category: 'Programming',
    difficulty: 'Intermediate',
    prompt: 'Which HTTP status code properly indicates that an authenticated user lacks permission to access a specific resource?',
    options: ['400 Bad Request', '401 Unauthorized', '403 Forbidden', '404 Not Found'],
    correctIndex: 2,
    explanation:
      '401 means authentication is missing or invalid; 403 Forbidden means the server knows who the user is, but they are not authorized for that resource.',
  },
  {
    id: 'prg-a-1',
    category: 'Programming',
    difficulty: 'Advanced',
    prompt: 'In React, why should a 60fps animation loop or WebSocket instance live in a ref rather than React component state?',
    options: [
      'Refs are automatically persisted across page reloads',
      'Updating refs does not trigger component re-renders, preventing frame drops and reconnect loops',
      'React state cannot store objects or numbers',
      'Refs execute in a separate Web Worker thread automatically',
    ],
    correctIndex: 1,
    explanation:
      'Storing mutable imperative handles (timers, WebSockets, animation frames) in useRef avoids unnecessary React reconciliation cycles on every tick.',
  },
  {
    id: 'prg-a-2',
    category: 'Programming',
    difficulty: 'Advanced',
    prompt: 'What problem does a database composite UNIQUE constraint on (room_id, user_id, question_index) solve in a multiplayer quiz?',
    options: [
      'It compresses JSON payloads over WebSockets',
      'It guarantees at the database layer that a player cannot submit duplicate answers for the same question under race conditions',
      'It automatically shuffles questions for each user',
      'It reduces client bundle size',
    ],
    correctIndex: 1,
    explanation:
      'Even if two simultaneous requests bypass an application-level check, a database UNIQUE constraint atomically rejects duplicate rows.',
  },
  {
    id: 'prg-a-3',
    category: 'Programming',
    difficulty: 'Advanced',
    prompt: 'In JavaScript event loop scheduling, which runs first immediately after the current synchronous call stack clears?',
    options: [
      'setTimeout(..., 0) callback',
      'Microtask queue (resolved Promise.then callbacks)',
      'requestAnimationFrame callback',
      'Network I/O polling callbacks',
    ],
    correctIndex: 1,
    explanation:
      'The microtask queue (Promise reactions, queueMicrotask) drains completely after each synchronous task before macrotasks like setTimeout run.',
  },

  // ==================== TECHNOLOGY ====================
  {
    id: 'tec-f-1',
    category: 'Technology',
    difficulty: 'Foundations',
    prompt: 'What does DNS (Domain Name System) translate for your web browser?',
    options: [
      'HTML code into visual pixels on screen',
      'Human-readable domain names into IP addresses',
      'Passwords into encrypted hashes',
      'Local files into PDF documents',
    ],
    correctIndex: 1,
    explanation:
      'DNS acts like the internet’s directory, resolving domain names such as example.edu into numeric IP addresses computers use to route traffic.',
  },
  {
    id: 'tec-f-2',
    category: 'Technology',
    difficulty: 'Foundations',
    prompt: 'Which protocol upgrades a standard HTTP connection to a persistent, bidirectional real-time channel?',
    options: ['FTP', 'WebSocket (ws/wss)', 'SMTP', 'SNMP'],
    correctIndex: 1,
    explanation:
      'WebSockets begin with an HTTP Upgrade handshake and maintain an open full-duplex TCP connection for low-latency two-way messaging.',
  },
  {
    id: 'tec-f-3',
    category: 'Technology',
    difficulty: 'Foundations',
    prompt: 'What is the main role of a CPU cache (L1/L2/L3) in modern computers?',
    options: [
      'To store long-term files when the computer is powered off',
      'To hold frequently accessed data close to processor cores for much faster access than main RAM',
      'To cool down the graphics processor during heavy workloads',
      'To encrypt Wi-Fi frames before transmission',
    ],
    correctIndex: 1,
    explanation:
      'CPU caches are ultra-fast SRAM tiers located on the processor die to bridge the speed gap between CPU execution and slower system RAM.',
  },
  {
    id: 'tec-i-1',
    category: 'Technology',
    difficulty: 'Intermediate',
    prompt: 'Why does HTTPS protect users on public campus or café Wi-Fi networks?',
    options: [
      'It hides your IP address from the destination web server completely',
      'It encrypts data in transit via TLS and verifies server identity with digital certificates',
      'It disables JavaScript execution on all visited pages',
      'It blocks the Wi-Fi router from knowing you are connected',
    ],
    correctIndex: 1,
    explanation:
      'TLS prevents passive eavesdroppers and on-path attackers on shared Wi-Fi from reading or tampering with traffic between your browser and the server.',
  },
  {
    id: 'tec-i-2',
    category: 'Technology',
    difficulty: 'Intermediate',
    prompt: 'In relational databases, what is the primary trade-off of adding an index to a column?',
    options: [
      'Read queries cannot use WHERE clauses anymore',
      'Lookups and filtering become much faster, while writes (INSERT/UPDATE/DELETE) take slightly more work to maintain the index',
      'The database stops enforcing primary keys',
      'Rows are automatically deleted after 24 hours',
    ],
    correctIndex: 1,
    explanation:
      'Indexes speed up SELECT queries via B-tree or hash lookups at the cost of extra storage and minor overhead during write operations.',
  },
  {
    id: 'tec-i-3',
    category: 'Technology',
    difficulty: 'Intermediate',
    prompt: 'What distinguishes symmetric encryption (e.g., AES) from asymmetric encryption (e.g., RSA/ECDH)?',
    options: [
      'Symmetric encryption uses the same shared key to encrypt and decrypt; asymmetric uses a public/private key pair',
      'Asymmetric encryption is always faster for encrypting multi-gigabyte video files',
      'Symmetric encryption cannot be used inside TLS',
      'Asymmetric encryption requires no keys at all',
    ],
    correctIndex: 0,
    explanation:
      'Asymmetric cryptography solves key exchange and digital signatures using key pairs, while fast symmetric ciphers like AES-GCM encrypt bulk data.',
  },
  {
    id: 'tec-a-1',
    category: 'Technology',
    difficulty: 'Advanced',
    prompt: 'In browser architecture, what does "SameSite=None; Secure; HttpOnly" on a cookie guarantee?',
    options: [
      'The cookie is readable by JavaScript in any iframe',
      'The cookie can be sent in cross-site contexts only over HTTPS, and cannot be accessed by client-side JavaScript',
      'The cookie automatically expires after 5 minutes',
      'The cookie bypasses CORS preflight headers for custom headers',
    ],
    correctIndex: 1,
    explanation:
      'HttpOnly blocks document.cookie access; Secure restricts transmission to HTTPS; SameSite=None permits legitimate embedded iframe contexts.',
  },
  {
    id: 'tec-a-2',
    category: 'Technology',
    difficulty: 'Advanced',
    prompt: 'Why is server-authoritative state critical in multiplayer web games?',
    options: [
      'It saves battery life by turning off WebSockets',
      'It prevents tampered clients from faking scores, seeing hidden answers early, or bypassing turn timers',
      'It allows clients to connect directly without any network protocol',
      'It eliminates the need for a UI framework',
    ],
    correctIndex: 1,
    explanation:
      'Clients can always be inspected or modified by users; authoritative servers hold secrets (correct answers) and validate every action and score calculation.',
  },

  // ==================== GENERAL KNOWLEDGE ====================
  {
    id: 'gen-f-1',
    category: 'General Knowledge',
    difficulty: 'Foundations',
    prompt: 'Which study technique alternates short, focused work intervals (often 25 minutes) with brief restorative breaks?',
    options: [
      'The Pomodoro Technique',
      'Linear Regression',
      'Huffman Coding',
      'Socratic Irony',
    ],
    correctIndex: 0,
    explanation:
      'Developed by Francesco Cirillo, the Pomodoro Technique structures focus into timed intervals to combat procrastination and cognitive fatigue.',
  },
  {
    id: 'gen-f-2',
    category: 'General Knowledge',
    difficulty: 'Foundations',
    prompt: 'What cognitive phenomenon describes retaining information much better by testing yourself than by passively rereading notes?',
    options: [
      'Confirmation bias',
      'Active recall (the testing effect)',
      'Sunk cost fallacy',
      'Availability heuristic',
    ],
    correctIndex: 1,
    explanation:
      'Active recall forces your brain to retrieve knowledge from memory, strengthening neural pathways far more effectively than passive review.',
  },
  {
    id: 'gen-f-3',
    category: 'General Knowledge',
    difficulty: 'Foundations',
    prompt: 'Who is widely recognized as the first computer programmer for her 1843 algorithm written for Charles Babbage’s Analytical Engine?',
    options: [
      'Grace Hopper',
      'Ada Lovelace',
      'Margaret Hamilton',
      'Katherine Johnson',
    ],
    correctIndex: 1,
    explanation:
      'Ada Lovelace wrote the first published algorithm intended for a machine—to compute Bernoulli numbers—and envisioned computers manipulating symbols beyond numbers.',
  },
  {
    id: 'gen-i-1',
    category: 'General Knowledge',
    difficulty: 'Intermediate',
    prompt: 'How does "spaced repetition" optimize long-term exam preparation?',
    options: [
      'By cramming all chapters in a single 10-hour session the night before',
      'By reviewing concepts at progressively increasing intervals right before forgetting occurs',
      'By highlighting every sentence in a textbook with three colors',
      'By studying only topics you already scored 100% on',
    ],
    correctIndex: 1,
    explanation:
      'Based on Ebbinghaus’s forgetting curve, spacing reviews over days and weeks strengthens long-term retention while reducing total study hours.',
  },
  {
    id: 'gen-i-2',
    category: 'General Knowledge',
    difficulty: 'Intermediate',
    prompt: 'What does the Feynman Technique ask you to do when mastering a complex topic?',
    options: [
      'Memorize technical jargon word-for-word without examples',
      'Explain the concept in plain, simple language as if teaching a beginner to expose gaps in understanding',
      'Skip foundational principles and focus only on edge cases',
      'Rewrite the textbook verbatim three times',
    ],
    correctIndex: 1,
    explanation:
      'Named after physicist Richard Feynman, simplifying an idea into clear everyday terms reveals exactly which parts you have not yet understood.',
  },
  {
    id: 'gen-i-3',
    category: 'General Knowledge',
    difficulty: 'Intermediate',
    prompt: 'Which mathematician’s work at Bletchley Park and foundational 1936 paper defined the theoretical limits of computation?',
    options: [
      'Alan Turing',
      'Claude Shannon',
      'John von Neumann',
      'Tim Berners-Lee',
    ],
    correctIndex: 0,
    explanation:
      'Alan Turing formalized algorithms and computation through the Turing machine in 1936 and led critical cryptanalysis breakthroughs during WWII.',
  },
  {
    id: 'gen-a-1',
    category: 'General Knowledge',
    difficulty: 'Advanced',
    prompt: 'In information theory, what unit did Claude Shannon formalize to measure the information content of a binary choice?',
    options: ['Watt', 'Bit', 'Hertz', 'Pascal'],
    correctIndex: 1,
    explanation:
      'In his landmark 1948 paper "A Mathematical Theory of Communication," Shannon adopted the term "bit" (binary digit) as the fundamental unit of entropy and information.',
  },
  {
    id: 'gen-a-2',
    category: 'General Knowledge',
    difficulty: 'Advanced',
    prompt: 'What is "interleaving" in cognitive science and exam study?',
    options: [
      'Studying one problem type exclusively for four hours before switching',
      'Mixing related topics or problem types within a single study session to sharpen discrimination and transfer',
      'Listening to two audio lectures simultaneously',
      'Removing all practice quizzes from a study schedule',
    ],
    correctIndex: 1,
    explanation:
      'Interleaving trains learners to recognize which strategy applies to a given problem—crucial for exams where questions are mixed rather than grouped by chapter.',
  },

  // ==================== TRUE OR FALSE ====================
  {
    id: 'tf-f-1',
    category: 'True or False',
    difficulty: 'Foundations',
    prompt: 'True or False: Seeing a padlock icon (HTTPS) in your browser guarantees that the website is trustworthy and cannot be a phishing page.',
    options: ['True', 'False'],
    correctIndex: 1,
    explanation:
      'False. HTTPS only means traffic between your browser and that server is encrypted; attackers routinely obtain free TLS certificates for phishing domains.',
  },
  {
    id: 'tf-f-2',
    category: 'True or False',
    difficulty: 'Foundations',
    prompt: 'True or False: Using a password manager allows every online account to have a unique, high-entropy password without needing to memorize them all.',
    options: ['True', 'False'],
    correctIndex: 0,
    explanation:
      'True. A reputable password manager eliminates password reuse—the #1 cause of credential-stuffing account takeovers.',
  },
  {
    id: 'tf-f-3',
    category: 'True or False',
    difficulty: 'Foundations',
    prompt: 'True or False: Public Wi-Fi hotspots without a password allow nearby devices to inspect unencrypted HTTP traffic.',
    options: ['True', 'False'],
    correctIndex: 0,
    explanation:
      'True. On open wireless networks, unencrypted traffic can be captured easily by passive sniffers.',
  },
  {
    id: 'tf-i-1',
    category: 'True or False',
    difficulty: 'Intermediate',
    prompt: 'True or False: Short-term memory cramming produces stronger long-term retention than spaced retrieval practice over several days.',
    options: ['True', 'False'],
    correctIndex: 1,
    explanation:
      'False. Cramming boosts immediate recall briefly but decays rapidly, whereas spaced retrieval consolidates durable long-term memory.',
  },
  {
    id: 'tf-i-2',
    category: 'True or False',
    difficulty: 'Intermediate',
    prompt: 'True or False: Client-side form validation in React completely replaces the need for server-side input validation.',
    options: ['True', 'False'],
    correctIndex: 1,
    explanation:
      'False. Client-side validation improves UX, but attackers can bypass browser UI and send arbitrary payloads directly to API endpoints.',
  },
  {
    id: 'tf-i-3',
    category: 'True or False',
    difficulty: 'Intermediate',
    prompt: 'True or False: In a URL, the domain name is always the segment immediately preceding the first single "/" (after any "@" userinfo).',
    options: ['True', 'False'],
    correctIndex: 0,
    explanation:
      'True. Knowing how to isolate the true host after "https://" (and after any "@" sign) and before the first "/" is key to spotting spoofed subdomains.',
  },
  {
    id: 'tf-a-1',
    category: 'True or False',
    difficulty: 'Advanced',
    prompt: 'True or False: Salting passwords before hashing prevents precomputed rainbow-table attacks from cracking identical passwords across different users.',
    options: ['True', 'False'],
    correctIndex: 0,
    explanation:
      'True. Unique per-user cryptographic salts ensure two users with the same password produce completely different stored hashes.',
  },
  {
    id: 'tf-a-2',
    category: 'True or False',
    difficulty: 'Advanced',
    prompt: 'True or False: WebSocket connections bypass the server completely once established and run purely peer-to-peer between browsers.',
    options: ['True', 'False'],
    correctIndex: 1,
    explanation:
      'False. WebSockets are client-to-server TCP connections (unlike WebRTC data channels which can be peer-to-peer).',
  },
];

export function selectQuestions(
  category: ArenaCategory,
  difficulty: ArenaDifficulty | 'Mixed',
  count: number
): ArenaQuestion[] {
  let pool = ARENA_QUESTIONS.filter((q) => q.category === category);
  if (difficulty !== 'Mixed') {
    const exact = pool.filter((q) => q.difficulty === difficulty);
    if (exact.length >= count) {
      pool = exact;
    } else {
      const rest = pool.filter((q) => q.difficulty !== difficulty);
      pool = [...exact, ...rest];
    }
  }
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

export function getQuestionById(id: string): ArenaQuestion | undefined {
  return ARENA_QUESTIONS.find((q) => q.id === id);
}
