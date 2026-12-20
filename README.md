# FaultLine — Cognitive-Conflict Interactive CS Lab

**Built for [ConstructEd 2026](https://constructed-2026.devpost.com/)**  
**Live Demo:** https://knight9lin.github.io/faultline-learning/

## The Educational Problem: The Illusion of Competence
When learners use passive textbooks or instant-answer AI chatbots, they get fluent explanations and the "right answer" in seconds — without ever confronting their broken mental models. In cognitive psychology, this is known as the **Illusion of Competence**: high subjective confidence paired with fragile conceptual transfer when an edge case appears in real engineering work.

## How FaultLine Works (`Predict → Break → Inspect → Transfer`)
FaultLine applies **Predict-Observe-Explain (POE)** cognitive conflict and **metacognitive calibration**:

1. **Predict + Confidence Commitment**: Before the simulator unlocks, the learner commits an answer *and* rates their certainty (`20%`–`100%`).
2. **Break (Misconception Diagnosis)**: Wrong high-confidence predictions explicitly surface the named misconception (e.g., *Decimal-Binary Equivalence Fallacy*, *Mutable-Filesystem Git Model*, *Zero-Delay Timer Fallacy*, *Independent-Column Index Fallacy*).
3. **Inspect (4 Real Deterministic Machine Sandboxes)**:
   - **Lab 01 — IEEE-754 64-Bit Float Microscope**: Native `Float64Array` / `BigUint64Array` bit manipulation. Click any of the 64 sign/exponent/mantissa bits or step `±1 ULP` to watch `0.1 + 0.2` (`0.30000000000000004`) snap to exact `0.3` and see why `0.625` terminates cleanly.
   - **Lab 02 — Git Merkle DAG & Reflog Time Machine**: Interactive immutable `.git/objects` graph. Run `git reset --hard HEAD~1`, watch the commit turn *dangling* instead of disappearing, and restore it live from `git reflog`.
   - **Lab 03 — JS Event Loop Step Debugger**: Tick-by-tick Call Stack, Microtask Queue, Macrotask Queue, and Render pipeline simulator proving why `Promise.then` drains before `setTimeout(fn, 0)` and how recursive microtasks starve the UI without overflowing the stack.
   - **Lab 04 — SQL Composite B-Tree Scanner**: 10,000-row / 400-page storage heatmap demonstrating why `INDEX (country, age)` achieves a 4-page seek (99% I/O reduction) on leftmost prefixes while silently falling back to a 400-page full scan on `WHERE age > 30` or `OR`.
4. **Isomorphic Transfer Check & Evidence Export**: Each lab closes with a *new* transfer problem that tests whether the underlying mental model actually repaired. The **Evidence Report** computes Brier Calibration Score, Overconfidence Gap, and exports clean JSON/CSV learning data for instructors.

## Running Locally & Verifying Tests
Zero build steps or external API keys required — pure ES modules + Node's built-in test runner:

```bash
# Run deterministic engine & calibration unit tests (Node 20+)
node --test tests/engines.test.mjs

# Serve locally (any static server)
npx serve .
```

## Evaluation Plan (Educator & Classroom Study Design)
- **Control vs. Treatment A/B Study (N = 60 CS1/CS2 students)**:
  - *Control*: Read standard explanation + run sandbox immediately without prediction gating.
  - *Treatment (FaultLine)*: Full Predict-Confidence-Inspect-Transfer loop.
- **Primary Metrics**:
  1. **Immediate Isomorphic Transfer Accuracy** (Step 4 accuracy on unseen edge cases).
  2. **7-Day Delayed Retention & Calibration Improvement** (reduction in Brier Score and Overconfidence Gap).
  3. **Misconception Repair Rate** (% of initially wrong >75%-confident predictions that pass transfer).

## AI Disclosure
Per ConstructEd 2026 guidelines, AI coding assistants were used to help architect the modular ES engines, CSS layout, and unit tests, while all domain simulations were verified mathematically against native JavaScript IEEE-754 `Float64Array`/`BigUint64Array` execution and automated `node --test` assertions.
