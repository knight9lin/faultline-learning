import test from 'node:test';
import assert from 'node:assert/strict';
import { floatToBits, toggleBit, stepUlp, explainSum } from '../engine/ieee754.js';
import { createInitialGitRepo, runGitCommand, getDanglingCommitIds, getHeadCommitId } from '../engine/gitDag.js';
import { getEventLoopStep } from '../engine/eventLoop.js';
import { evaluateSqlQuery } from '../engine/btree.js';
import { computeLearnerMetrics } from '../engine/pedagogy.js';

test('IEEE-754 engine verifies exact 0.1 + 0.2 != 0.3 and 1-ULP bit toggle', () => {
  const res = explainSum(0.1, 0.2);
  assert.equal(res.sumInfo.value === 0.3, false);
  assert.equal(res.sumInfo.exactString, '0.30000000000000004');
  assert.equal(res.ulpDiff, 1);
  // Stepping down by 1 ULP from 0.1+0.2 snaps it directly to exact 0.3; toggling bit 63 adds 1 ULP!
  const stepped = stepUlp(res.sumInfo.value, -1);
  assert.equal(stepped.value, 0.3);
  const toggled = toggleBit(res.sumInfo.bits, 63);
  assert.equal(toggled.exactString, '0.3000000000000001');
  // 0.625 has zero rounding error (exact binary 1.01 * 2^-1)
  const exact = floatToBits(0.625);
  assert.equal(exact.exponent, -1);
  assert.equal(exact.mantBits.startsWith('0100000000'), true);
});

test('Git DAG engine proves reset --hard leaves commit dangling and recoverable via reflog', () => {
  const r0 = createInitialGitRepo();
  const c3 = getHeadCommitId(r0);
  assert.equal(getDanglingCommitIds(r0).length, 0);

  const r1 = runGitCommand(r0, 'reset-hard');
  assert.notEqual(getHeadCommitId(r1), c3);
  assert.deepEqual(getDanglingCommitIds(r1), [c3]);
  assert.ok(r1.objects[c3], 'Commit object still exists in .git/objects');

  const r2 = runGitCommand(r1, 'recover', c3);
  assert.equal(getHeadCommitId(r2), c3);
  assert.equal(getDanglingCommitIds(r2).length, 0);
});

test('Event Loop engine drains microtasks before 0ms setTimeout macrotask', () => {
  const final = getEventLoopStep('microtaskVsTimeout', 99);
  assert.deepEqual(final.step.logs, [
    '1: sync start',
    '5: sync end',
    '3: microtask A',
    '4: microtask B',
    '2: timeout 0ms',
  ]);
});

test('B-Tree SQL simulator proves leftmost prefix seek (4 pages) vs skipped prefix full scan (400 pages)', () => {
  const seek = evaluateSqlQuery('leftPrefixAnd');
  const scan = evaluateSqlQuery('rightColumnOnly');
  assert.equal(seek.usesIndex, true);
  assert.equal(seek.pagesRead, 4);
  assert.equal(seek.ioReductionPct, 99.0);
  assert.equal(scan.usesIndex, false);
  assert.equal(scan.pagesRead, 400);
});

test('Pedagogy calibration detects Illusion of Competence (high confidence + wrong prediction) and repair', () => {
  const metrics = computeLearnerMetrics({
    ieee754: { labId: 'ieee754', predictedOptionId: 'a', predictionCorrect: false, confidence: 90, misconception: 'Decimal-Binary Equivalence Fallacy', transferOptionId: 't2', transferCorrect: true },
    git: { labId: 'git', predictedOptionId: 'b', predictionCorrect: true, confidence: 80, misconception: null, transferOptionId: 't2', transferCorrect: true },
  });
  assert.equal(metrics.firstTryAccuracyPct, 50);
  assert.equal(metrics.avgConfidencePct, 85);
  assert.equal(metrics.calibrationGapPct, 35); // +35% overconfidence gap
  assert.equal(metrics.transferPassCount, 2);
  assert.equal(metrics.misconceptionsCaught.length, 1);
  assert.equal(metrics.misconceptionsCaught[0].repaired, true);
});
