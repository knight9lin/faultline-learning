// Predict -> Break -> Inspect -> Repair -> Transfer pedagogy & Illusion-of-Competence calibration engine
export const LAB_CURRICULUM = [
  {
    id: 'ieee754',
    number: '01',
    tag: 'Binary Arithmetic',
    title: 'Why 0.1 + 0.2 !== 0.3',
    barrier: 'Learners assume computers store decimal fractions exactly, then panic when financial totals fail equality checks.',
    predictPrompt: 'In JavaScript / Python / C (IEEE-754 double precision), what does (0.1 + 0.2) === 0.3 evaluate to, and why?',
    options: [
      { id: 'a', text: 'true — 0.1 and 0.2 are short 1-digit decimals, so 64-bit floats store them cleanly.', correct: false, misconception: 'Decimal-Binary Equivalence Fallacy' },
      { id: 'b', text: 'false — 0.1 and 0.2 are infinite repeating binary fractions, so rounding at bit 53 leaves a 1-ULP surplus (0.30000000000000004).', correct: true, misconception: null },
      { id: 'c', text: 'false — JavaScript uses 32-bit floats by default instead of 64-bit doubles.', correct: false, misconception: 'Precision-Width Misattribution' },
    ],
    transferPrompt: 'Transfer Check: Which decimal fraction CAN be stored with ZERO rounding error in IEEE-754 binary floating point?',
    transferOptions: [
      { id: 't1', text: '0.3 (3 / 10)', correct: false },
      { id: 't2', text: '0.625 (5 / 8 = 1/2 + 1/8)', correct: true },
      { id: 't3', text: '0.2 (1 / 5)', correct: false },
    ],
    transferExplain: 'Only fractions whose reduced denominator is a power of 2 (like 5/8 = 2^-1 + 2^-3) terminate in base-2. Any denominator with a factor of 5 repeats forever in binary!',
  },
  {
    id: 'git',
    number: '02',
    tag: 'Version Control',
    title: 'Does git reset --hard Destroy Commits?',
    barrier: 'Developers fear Git commands as destructive file operations instead of seeing Git as an immutable content-addressed Merkle DAG.',
    predictPrompt: 'You just ran "git reset --hard HEAD~1" on main after committing "add checkout feature". What happened to that commit object?',
    options: [
      { id: 'a', text: 'It was immediately deleted from .git/objects and cannot be recovered without a remote push.', correct: false, misconception: 'Mutable-Filesystem Mental Model' },
      { id: 'b', text: 'Only the "main" branch pointer moved backward; the commit still exists as a dangling object in .git/objects and can be restored via git reflog.', correct: true, misconception: null },
      { id: 'c', text: 'Git moved the commit into a hidden ".git/trash" branch automatically.', correct: false, misconception: 'Trash-Can Analogy' },
    ],
    transferPrompt: 'Transfer Check: If you create a new branch at commit C3 ("git switch -c feat"), how much disk data does Git copy?',
    transferOptions: [
      { id: 't1', text: 'A full copy of every tracked source file in the repository.', correct: false },
      { id: 't2', text: 'Just a 41-byte text pointer storing the commit SHA hash.', correct: true },
      { id: 't3', text: 'Only the files modified in the last 5 commits.', correct: false },
    ],
    transferExplain: 'Branches in Git are just tiny 41-byte files holding a 40-char SHA + newline pointing to a commit node in the immutable DAG.',
  },
  {
    id: 'eventloop',
    number: '03',
    tag: 'Async Runtime',
    title: 'The 0ms setTimeout Illusion',
    barrier: 'Learners think setTimeout(fn, 0) executes "immediately after sync code" and underestimate Promise microtask priority.',
    predictPrompt: 'Given sync log "1", setTimeout(log "2", 0), Promise.then(log "3").then(log "4"), and sync log "5" — what is the exact console output order?',
    options: [
      { id: 'a', text: '1 → 2 → 3 → 4 → 5', correct: false, misconception: 'Top-to-Bottom Blocking Assumption' },
      { id: 'b', text: '1 → 5 → 2 → 3 → 4 (0ms timeout runs before chained promises)', correct: false, misconception: 'Zero-Delay Priority Fallacy' },
      { id: 'c', text: '1 → 5 → 3 → 4 → 2 (entire Microtask Queue drains before any Macrotask)', correct: true, misconception: null },
    ],
    transferPrompt: 'Transfer Check: If a recursive function keeps calling Promise.resolve().then(loop), what happens to button clicks and browser repainting?',
    transferOptions: [
      { id: 't1', text: 'They stay responsive because Promises are asynchronous.', correct: false },
      { id: 't2', text: 'The UI freezes completely because the Microtask Queue never empties to let Render or Macrotasks run.', correct: true },
      { id: 't3', text: 'JavaScript throws a Maximum Call Stack Exceeded error immediately.', correct: false },
    ],
    transferExplain: 'Recursive microtasks clear the Call Stack on each tick (no stack overflow!), yet starve both the rendering pipeline and all Macrotasks indefinitely.',
  },
  {
    id: 'btree',
    number: '04',
    tag: 'Database Internals',
    title: 'Why Your Composite SQL Index Gets Ignored',
    barrier: 'Students add a composite index (country, age) and assume any query mentioning "age" becomes instant.',
    predictPrompt: 'Table users (10,000 rows, 400 pages) has composite B-Tree index (country, age). What happens when you run: SELECT * FROM users WHERE age > 30?',
    options: [
      { id: 'a', text: 'The database jumps straight into the second half of the index and reads ~4 pages.', correct: false, misconception: 'Independent-Column Index Fallacy' },
      { id: 'b', text: 'The index is bypassed and the database performs a 400-page Full Table Scan because age is not sorted globally without the leftmost prefix (country).', correct: true, misconception: null },
      { id: 'c', text: 'SQL throws a syntax error because country was omitted from WHERE.', correct: false, misconception: 'Constraint Confusion' },
    ],
    transferPrompt: 'Transfer Check: With composite index (country, age), which query STILL uses the B-Tree index cleanly?',
    transferOptions: [
      { id: 't1', text: "WHERE country = 'JP' (leftmost prefix only)", correct: true },
      { id: 't2', text: "WHERE country = 'US' OR age > 30 (OR with unindexed right side)", correct: false },
      { id: 't3', text: 'WHERE age BETWEEN 20 AND 30', correct: false },
    ],
    transferExplain: 'A composite B-Tree is like a phone book sorted by (LastName, FirstName): you can quickly look up by LastName alone, or (LastName + FirstName), but NOT by FirstName alone.',
  },
];

// Computes Illusion-of-Competence calibration score & Brier score across completed labs
export function computeLearnerMetrics(attempts) {
  const list = Object.values(attempts);
  const completed = list.filter(a => a.predictedOptionId);
  if (!completed.length) {
    return {
      labsAttempted: 0,
      firstTryAccuracyPct: 0,
      avgConfidencePct: 0,
      calibrationGapPct: 0,
      brierScore: null,
      transferPassCount: 0,
      transferAttempted: 0,
      misconceptionsCaught: [],
    };
  }
  const correctCount = completed.filter(a => a.predictionCorrect).length;
  const avgConf = completed.reduce((s, a) => s + a.confidence, 0) / completed.length;
  const accuracy = (correctCount / completed.length) * 100;
  // Brier score: mean((p - y)^2), lower is better (0.00 = perfectly calibrated)
  const brier = completed.reduce((s, a) => {
    const p = a.confidence / 100;
    const y = a.predictionCorrect ? 1 : 0;
    return s + (p - y) ** 2;
  }, 0) / completed.length;

  const transferList = list.filter(a => a.transferOptionId);
  const transferPassCount = transferList.filter(a => a.transferCorrect).length;
  const misconceptionsCaught = completed
    .filter(a => !a.predictionCorrect && a.misconception)
    .map(a => ({ labId: a.labId, misconception: a.misconception, confidence: a.confidence, repaired: Boolean(a.transferCorrect) }));

  return {
    labsAttempted: completed.length,
    firstTryAccuracyPct: Math.round(accuracy),
    avgConfidencePct: Math.round(avgConf),
    // Positive gap = overconfidence ("Illusion of Competence")
    calibrationGapPct: Math.round(avgConf - accuracy),
    brierScore: Number(brier.toFixed(3)),
    transferPassCount,
    transferAttempted: transferList.length,
    misconceptionsCaught,
  };
}
