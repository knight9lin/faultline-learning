# ConstructEd 2026 — Devpost Submission Copy (`FaultLine`)

- **Hackathon URL**: https://constructed-2026.devpost.com/
- **Deadline**: December 28, 2026 11:45 PM CST (`2026-12-29 13:45 GMT+8` 北京时间)
- **Official Rules Verified**: AI coding assistants explicitly permitted & encouraged (disclosing AI does not hurt scoring); demo video is optional (only write-up is strictly mandatory, though a 90-second screen recording strongly boosts judging score).
- **Prize Pool**: $500 Cash ($250 1st / $150 2nd / $100 3rd)
- **Project Name**: `FaultLine`
- **Tagline (<= 60 chars)**: `Break broken CS mental models via Predict-Inspect-Transfer.`
- **Live Demo URL**: `https://knight9lin.github.io/faultline-learning/`
- **GitHub Repo URL**: `https://github.com/knight9lin/faultline-learning`
- **Built With Tags**: `javascript`, `html5`, `css3`, `svg`, `education`, `computer-science`, `nodejs`
- **Pre-Recorded 96s 1080p HD Demo Video (Ready for YouTube Upload)**: `f:\恰大米\usd-100-sprint\constructed-2026-faultline\FaultLine_ConstructEd2026_Demo.mp4` (`1920x1080`, `30 fps`, `H.264`, `3.77 MB` — drag directly into YouTube Studio as Public/Unlisted, no manual screen recording needed!)

---

## Devpost Story (Copy-Paste Ready)

### Inspiration
Today, students can ask an AI chatbot any computer science question and receive a fluent, correct answer in three seconds. Paradoxically, this often worsens learning: reading a polished explanation triggers the **Illusion of Competence** — high confidence with zero underlying mental model. The moment a real system behaves unexpectedly (`0.1 + 0.2 !== 0.3`, a panicked `git reset --hard`, a frozen UI from Promise microtasks, or an ignored composite SQL index), memorized answers collapse.

We built **FaultLine** around a simple cognitive-science principle: **deep understanding begins when a learner's existing mental model visibly breaks.**

### What it does
FaultLine is a 100% browser-native, zero-setup interactive learning lab built on the **Predict → Break → Inspect → Transfer** pedagogical loop:
1. **Prediction & Confidence Gate**: Before inspecting any system, learners commit to a prediction *and* set a confidence slider (`20%–100%`).
2. **Named Misconception Diagnosis**: When a confident prediction fails, FaultLine flags the exact cognitive gap (e.g., *Decimal-Binary Equivalence Fallacy*, *Mutable-Filesystem Git Model*, *Zero-Delay Timer Fallacy*, *Independent-Column Index Fallacy*).
3. **4 Real Interactive Machine Sandboxes** (zero canned videos — every widget runs real logic):
   - **IEEE-754 64-Bit Microscope**: Uses real `Float64Array` / `BigUint64Array` memory buffers. Click any of the 64 bits or step `-1 ULP` / `+1 ULP` to see why `0.1 + 0.2` lands 1 ULP above `0.3` while `0.625` has zero rounding error.
   - **Git Merkle DAG & Reflog Time Machine**: Run `git reset --hard HEAD~1`, watch the commit become a red dashed *dangling* object still alive inside `.git/objects`, and restore it live from `git reflog`.
   - **JS Event Loop Step Debugger**: Step tick-by-tick across Call Stack, Microtask Queue, Macrotask Queue, and Render pipeline — including a live **Microtask Starvation** scenario showing how Promises can freeze a browser tab without overflowing the Call Stack.
   - **SQL Composite B-Tree Scanner**: Toggle queries against a 10,000-row / 400-page heatmap to compare a 4-page Index Seek (99% I/O saved) against a 400-page Full Table Scan when skipping the leftmost prefix or using `OR`.
4. **Isomorphic Transfer & Calibration Analytics**: Every lab ends with an unseen transfer check. An **Evidence Report** modal calculates the learner's **Overconfidence Gap** and **Brier Calibration Score** and exports clean JSON/CSV files for teachers or education researchers.

### How we built it
- **Zero-Dependency Modular ES Architecture**: Pure HTML5, CSS3, SVG, and modular JavaScript (`engine/ieee754.js`, `engine/gitDag.js`, `engine/eventLoop.js`, `engine/btree.js`, `engine/pedagogy.js`) so judges and students on any school laptop can run it instantly with zero backend latency or expiring API keys.
- **Mathematically Verified Engines**: Backed by an automated `node --test` suite (`tests/engines.test.mjs`) verifying hardware IEEE-754 ULP arithmetic, Git DAG reachability/reflog recovery, Event Loop queue drain order, B-Tree I/O calculations, and Brier calibration math.
- **Judge Quick-Unlock**: Includes a one-click *Judge Quick-Unlock* toggle on the right panel so reviewers can inspect any simulator immediately without getting stuck behind the prediction lock.

### Challenges we ran into
- Designing the IEEE-754 bit inspector taught us our own lesson while writing tests: flipping bit 0 of `0.1 + 0.2` (`...0100`) moves *up* to `0.3000000000000001` (`...0101`), whereas stepping `-1 ULP` borrows across bits to land on exact `0.3` (`...0011`)! Adding dedicated `-1 ULP` / `+1 ULP` controls turned that subtlety into the cleanest "aha" moment in the app.
- Balancing pedagogical friction (locking explanations until commitment) with usability for busy hackathon judges led us to add the clear *Judge Quick-Unlock* control while keeping the default cognitive-conflict flow intact for learners.

### Accomplishments that we're proud of
- Four distinct, genuinely interactive systems-level visualizers shipped in a crisp editorial interface with zero external runtime dependencies.
- Turning metacognition (*Illusion of Competence*) from an abstract buzzword into a measurable number (**Overconfidence Gap** + **Brier Score**) exportable as CSV/JSON evidence.

### What we learned & Evaluation Roadmap
- **Planned Classroom A/B Evaluation (N = 60 CS undergraduates)**: Compare prediction-gated FaultLine against an un-gated control using (1) immediate isomorphic transfer accuracy, (2) 7-day delayed retention, and (3) Brier calibration score reduction.
- **Next Modules**: Add TCP Congestion Control (AIMD), React Reconciliation / Closure Stale-State traps, and an optional teacher dashboard that aggregates exported CSV calibration reports across a whole class.

### AI Tool Disclosure
In accordance with ConstructEd 2026 rules, AI coding assistants were used to help draft code modules, styling, and tests; all interactive engine outputs were verified against native IEEE-754 hardware execution and automated unit tests (`node --test`).

---

## 2-Minute Demo Video Script (For Screen Recording / YouTube Unlisted)
- **0:00–0:20 (The Problem)**: Show the FaultLine hero screen. Explain: *"Students ask AI for answers and feel confident — until an edge case breaks their mental model. FaultLine locks the explanation until you commit a prediction and confidence score."*
- **0:20–0:50 (Lab 01 — IEEE-754)**: Pick the wrong intuitive answer ("true — 0.1 and 0.2 are short decimals") at 90% confidence → click Lock Prediction → show **"High-Confidence Illusion of Competence Detected"**! Click `-1 ULP` to watch `0.30000000000000004` snap to `0.3`, click `0.625` to show pure-zero trailing bits, then pass the Step 4 Transfer Check (`0.625`).
- **0:50–1:15 (Lab 02 — Git Merkle DAG)**: Switch to Lab 02, unlock, click `git reset --hard HEAD~1` — point to the red dashed **DANGLING** commit still alive in `.git/objects` — click **Recover via Reflog** to bring it back instantly!
- **1:15–1:40 (Lab 03 & Lab 04)**: Rapidly step through the JS Event Loop (`1 → 5 → 3 → 4 → 2`) and click `WHERE country='US' AND age>30` (4 pages green) vs `WHERE age>30` (400 pages red full scan) on the SQL B-Tree heatmap.
- **1:40–2:00 (Evidence Report & Close)**: Open **Evidence Report**, show Overconfidence Gap + Brier Score + Diagnosed Misconceptions Log, click Export CSV, and close with the live URL.
