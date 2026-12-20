import { floatToBits, toggleBit, stepUlp, explainSum } from './engine/ieee754.js';
import { createInitialGitRepo, runGitCommand, getHeadCommitId, getReachableCommitIds, getDanglingCommitIds } from './engine/gitDag.js';
import { EVENT_LOOP_SCENARIOS, getEventLoopStep } from './engine/eventLoop.js';
import { SQL_QUERIES, evaluateSqlQuery, TABLE_STATS } from './engine/btree.js';
import { LAB_CURRICULUM, computeLearnerMetrics } from './engine/pedagogy.js';

const STORAGE_KEY = 'faultline_state_v1';

const state = {
  activeLabId: 'ieee754',
  attempts: loadAttempts(),
  selectedDraftOption: null,
  confidence: 75,
  judgePeek: {},
  // Live sandbox states
  ieeeVal: 0.1 + 0.2,
  gitRepo: createInitialGitRepo(),
  elScenario: 'microtaskVsTimeout',
  elStep: 0,
  sqlQueryId: 'rightColumnOnly',
};

function loadAttempts() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveAttempts() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.attempts));
  } catch {
    // ignore storage limits
  }
}

const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function activeLab() {
  return LAB_CURRICULUM.find(l => l.id === state.activeLabId) || LAB_CURRICULUM[0];
}

function isLabUnlocked(labId) {
  return Boolean(state.attempts[labId]?.predictedOptionId || state.judgePeek[labId]);
}

function confidenceLabel(val) {
  if (val <= 35) return `${val}% — Pure Guess`;
  if (val <= 60) return `${val}% — Somewhat Unsure`;
  if (val <= 85) return `${val}% — Fairly Sure`;
  return `${val}% — 100% Certain`;
}

function renderTopMetrics() {
  const m = computeLearnerMetrics(state.attempts);
  $('mLabs').textContent = `${m.labsAttempted} / ${LAB_CURRICULUM.length}`;
  $('mTransfer').textContent = `${m.transferPassCount} / ${LAB_CURRICULUM.length}`;
  if (!m.labsAttempted) {
    $('mGap').textContent = '—';
  } else {
    const sign = m.calibrationGapPct > 0 ? '+' : '';
    $('mGap').textContent = `${sign}${m.calibrationGapPct}%`;
  }
}

function renderTabs() {
  const container = $('labTabs');
  container.innerHTML = LAB_CURRICULUM.map(lab => {
    const att = state.attempts[lab.id];
    let dotClass = '';
    let dotText = 'Predict';
    if (att?.transferCorrect) {
      dotClass = 'done';
      dotText = 'Repaired ✓';
    } else if (att?.predictedOptionId) {
      dotClass = att.predictionCorrect ? 'done' : 'conflict';
      dotText = att.predictionCorrect ? 'Aligned' : 'Conflict!';
    }
    return `
      <button class="lab-tab ${lab.id === state.activeLabId ? 'active' : ''}" data-lab="${lab.id}" type="button">
        <div class="tab-top">
          <span class="tab-num">LAB ${lab.number}</span>
          <span class="tab-dot ${dotClass}">${dotText}</span>
        </div>
        <div class="tab-title">${escapeHtml(lab.title)}</div>
      </button>
    `;
  }).join('');

  container.querySelectorAll('.lab-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeLabId = btn.dataset.lab;
      state.selectedDraftOption = null;
      state.confidence = 75;
      renderAll();
    });
  });
}

function renderLeftPanel() {
  const lab = activeLab();
  const att = state.attempts[lab.id];

  $('labTag').textContent = lab.tag;
  $('labTitle').textContent = lab.title;
  $('labBarrier').textContent = `Learning barrier: ${lab.barrier}`;

  const statusChip = $('labStatus');
  statusChip.className = 'status-chip';
  if (att?.transferCorrect) {
    statusChip.textContent = 'Repaired & Verified';
    statusChip.classList.add('repaired');
  } else if (att?.predictedOptionId) {
    statusChip.textContent = att.predictionCorrect ? 'Model Aligned · Try Transfer' : 'Cognitive Conflict Triggered';
    statusChip.classList.add(att.predictionCorrect ? 'repaired' : 'conflict');
  } else {
    statusChip.textContent = 'Step 1: Predict First';
  }

  $('predictPrompt').textContent = lab.predictPrompt;
  const slider = $('confidenceSlider');
  slider.value = String(att ? att.confidence : state.confidence);
  slider.disabled = Boolean(att?.predictedOptionId);
  $('confidenceVal').textContent = confidenceLabel(Number(slider.value));

  const optHtml = lab.options.map(opt => {
    const classes = ['opt-btn'];
    if (att?.predictedOptionId) {
      if (opt.correct) classes.push('correct');
      else if (opt.id === att.predictedOptionId) classes.push('wrong');
    } else if (state.selectedDraftOption === opt.id) {
      classes.push('selected');
    }
    return `<button class="${classes.join(' ')}" data-opt="${opt.id}" type="button" ${att?.predictedOptionId ? 'disabled' : ''}>${escapeHtml(opt.text)}</button>`;
  }).join('');
  $('predictOptions').innerHTML = optHtml;

  if (!att?.predictedOptionId) {
    $('predictOptions').querySelectorAll('.opt-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedDraftOption = btn.dataset.opt;
        renderLeftPanel();
      });
    });
  }

  const lockBtn = $('lockPredictBtn');
  if (att?.predictedOptionId) {
    lockBtn.classList.add('hidden');
  } else {
    lockBtn.classList.remove('hidden');
    lockBtn.disabled = !state.selectedDraftOption;
  }

  // Feedback box
  const fb = $('feedbackBox');
  if (att?.predictedOptionId) {
    fb.classList.remove('hidden', 'conflict', 'aligned');
    if (att.predictionCorrect) {
      fb.classList.add('aligned');
      fb.innerHTML = `
        <h4>Mental Model Aligned (Confidence: ${att.confidence}%)</h4>
        <p>You predicted the right mechanism. Now manipulate the live engine on the right to verify edge cases, then complete the Step 4 transfer check below.</p>
      `;
    } else {
      fb.classList.add('conflict');
      const severity = att.confidence >= 75 ? 'High-Confidence Illusion of Competence Detected' : 'Mental Model Mismatch Detected';
      fb.innerHTML = `
        <h4>${severity} (${att.confidence}% confident)</h4>
        <p><strong>Diagnosed Misconception:</strong> ${escapeHtml(att.misconception || 'Model gap')}.<br>
        Now inspect the live machine on the right to see <em>why</em> your prediction broke, then verify your repaired model in Step 4.</p>
      `;
    }
  } else {
    fb.classList.add('hidden');
  }

  // Transfer box
  const tb = $('transferBox');
  if (att?.predictedOptionId || state.judgePeek[lab.id]) {
    tb.classList.remove('hidden');
    $('transferPrompt').textContent = lab.transferPrompt;
    $('transferOptions').innerHTML = lab.transferOptions.map(opt => {
      const classes = ['opt-btn'];
      if (att?.transferOptionId) {
        if (opt.correct) classes.push('correct');
        else if (opt.id === att.transferOptionId) classes.push('wrong');
      }
      return `<button class="${classes.join(' ')}" data-topt="${opt.id}" type="button" ${att?.transferOptionId ? 'disabled' : ''}>${escapeHtml(opt.text)}</button>`;
    }).join('');

    if (!att?.transferOptionId) {
      $('transferOptions').querySelectorAll('.opt-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const chosen = lab.transferOptions.find(o => o.id === btn.dataset.topt);
          const cur = state.attempts[lab.id] || { labId: lab.id };
          state.attempts[lab.id] = {
            ...cur,
            transferOptionId: chosen.id,
            transferCorrect: chosen.correct,
            transferTimestamp: new Date().toISOString(),
          };
          saveAttempts();
          renderAll();
        });
      });
    }

    const tr = $('transferResult');
    if (att?.transferOptionId) {
      tr.classList.remove('hidden', 'pass', 'fail');
      tr.classList.add(att.transferCorrect ? 'pass' : 'fail');
      tr.innerHTML = `<strong>${att.transferCorrect ? 'Transfer Passed!' : 'Not quite yet — inspect the machine again:'}</strong> ${escapeHtml(lab.transferExplain)}`;
    } else {
      tr.classList.add('hidden');
    }
  } else {
    tb.classList.add('hidden');
  }
}

function renderIeeeSandbox(stage) {
  $('simHeading').textContent = 'IEEE-754 64-Bit Float Microscope (Click Any Bit Live)';
  const info = floatToBits(state.ieeeVal);
  const sumExp = explainSum(0.1, 0.2);
  const isExact03 = state.ieeeVal === 0.3;

  const bitsHtml = info.bits.split('').map((b, idx) => {
    const zone = idx === 0 ? 'sign' : idx <= 11 ? 'exp' : 'mant';
    return `<button class="bit-cell ${zone} ${b === '1' ? 'one' : ''}" data-bit="${idx}" type="button" title="Toggle bit ${63 - idx}">${b}<span class="bit-idx">${63 - idx}</span></button>`;
  }).join('');

  stage.innerHTML = `
    <div class="bit-controls">
      <button class="btn btn-outline btn-sm" data-preset="sum" type="button">0.1 + 0.2</button>
      <button class="btn btn-outline btn-sm" data-preset="0.3" type="button">Exact 0.3</button>
      <button class="btn btn-outline btn-sm" data-preset="0.1" type="button">0.1</button>
      <button class="btn btn-outline btn-sm" data-preset="0.625" type="button">0.625 (Exact Base-2)</button>
      <button class="btn btn-primary btn-sm" id="ulpDownBtn" type="button">-1 ULP</button>
      <button class="btn btn-primary btn-sm" id="ulpUpBtn" type="button">+1 ULP</button>
    </div>

    <div class="readout-bar">
      <div class="readout-card ${isExact03 ? 'ok' : (state.ieeeVal === 0.1 + 0.2 ? 'hl' : '')}">
        <div class="rlbl">Exact Stored Decimal</div>
        <div class="rval">${escapeHtml(info.exactString)}</div>
      </div>
      <div class="readout-card">
        <div class="rlbl">Binary Exponent (2^e)</div>
        <div class="rval">2<sup>${info.exponent}</sup> (raw ${info.rawExp})</div>
      </div>
      <div class="readout-card">
        <div class="rlbl">Current ULP Step Size</div>
        <div class="rval">${info.ulp.toExponential(2)}</div>
      </div>
    </div>

    <div class="bit-legend">
      <span class="leg-sign">■ Sign (1 bit: ${info.sign === 0 ? '+' : '-'})</span>
      <span class="leg-exp">■ Exponent (11 bits)</span>
      <span class="leg-mant">■ Mantissa / Fraction (52 bits) — click any bit!</span>
    </div>

    <div class="bit-grid">${bitsHtml}</div>

    <div class="insight-card">
      <strong>Live Hardware Proof:</strong>
      <code>0.1 + 0.2</code> stores <code>${sumExp.sumInfo.exactString}</code>, which is exactly <strong>+${sumExp.ulpDiff} ULP</strong> above <code>0.3</code>.
      Click <strong>-1 ULP</strong> above (or toggle the last bits) to watch the least-significant mantissa bits flip from <code>...0100</code> back to <code>...0011</code> (<code>0.3</code>). Now click <code>0.625</code> — notice all trailing mantissa bits are pure zeros!
    </div>
  `;

  stage.querySelectorAll('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.preset;
      state.ieeeVal = p === 'sum' ? (0.1 + 0.2) : Number(p);
      renderSandbox();
    });
  });
  $('ulpDownBtn').addEventListener('click', () => {
    state.ieeeVal = stepUlp(state.ieeeVal, -1).value;
    renderSandbox();
  });
  $('ulpUpBtn').addEventListener('click', () => {
    state.ieeeVal = stepUlp(state.ieeeVal, 1).value;
    renderSandbox();
  });
  stage.querySelectorAll('.bit-cell').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.bit);
      state.ieeeVal = toggleBit(info.bits, idx).value;
      renderSandbox();
    });
  });
}

function renderGitSandbox(stage) {
  $('simHeading').textContent = 'Git Content-Addressed Merkle DAG & Reflog Time Machine';
  const repo = state.gitRepo;
  const headId = getHeadCommitId(repo);
  const reachable = getReachableCommitIds(repo);
  const dangling = getDanglingCommitIds(repo);
  const commits = Object.values(repo.objects).sort((a, b) => a.seq - b.seq);

  // Lay out commits cleanly horizontally (and branch forks vertically if parent already has a child)
  const pos = {};
  const childCounts = {};
  commits.forEach(c => {
    if (!c.parent) {
      pos[c.id] = { x: 85, y: 110 };
    } else {
      const p = pos[c.parent] || { x: 85, y: 110 };
      const idx = childCounts[c.parent] || 0;
      childCounts[c.parent] = idx + 1;
      pos[c.id] = { x: p.x + 150, y: p.y + (idx === 0 ? 0 : idx % 2 === 1 ? 85 : -85) };
    }
  });

  const maxX = Math.max(660, ...Object.values(pos).map(p => p.x + 110));
  const edgesSvg = commits.filter(c => c.parent && pos[c.parent]).map(c => {
    const a = pos[c.id];
    const b = pos[c.parent];
    const isDang = !reachable.has(c.id);
    return `<line x1="${a.x - 28}" y1="${a.y}" x2="${b.x + 28}" y2="${b.y}" stroke="${isDang ? '#be123c' : '#3730a3'}" stroke-width="2.5" ${isDang ? 'stroke-dasharray="6 4"' : ''} />`;
  }).join('');

  const nodesSvg = commits.map(c => {
    const p = pos[c.id];
    const isDang = !reachable.has(c.id);
    const isHead = c.id === headId;
    const branchTags = Object.entries(repo.branches).filter(([, h]) => h === c.id).map(([name]) => name);
    const fill = isDang ? '#fff1f2' : (isHead ? '#eef2ff' : '#ffffff');
    const stroke = isDang ? '#be123c' : (isHead ? '#3730a3' : '#525d68');
    return `
      <g>
        <circle cx="${p.x}" cy="${p.y}" r="26" fill="${fill}" stroke="${stroke}" stroke-width="${isHead ? 3.5 : 2}" ${isDang ? 'stroke-dasharray="5 3"' : ''} />
        <text x="${p.x}" y="${p.y + 4}" text-anchor="middle" font-family="Consolas,monospace" font-size="11" font-weight="800" fill="${stroke}">${c.id.slice(0, 6)}</text>
        <text x="${p.x}" y="${p.y + 44}" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="11" font-weight="700" fill="#14171a">${escapeHtml(c.msg.slice(0, 24))}</text>
        ${isDang ? `<text x="${p.x}" y="${p.y - 34}" text-anchor="middle" font-size="10.5" font-weight="800" fill="#be123c">DANGLING (still in .git/objects!)</text>` : ''}
        ${branchTags.map((b, i) => `
          <rect x="${p.x - 36}" y="${p.y - 54 - i * 22}" width="72" height="19" rx="5" fill="${repo.head.ref === b ? '#3730a3' : '#047857'}" />
          <text x="${p.x}" y="${p.y - 41 - i * 22}" text-anchor="middle" font-family="Consolas,monospace" font-size="10.5" font-weight="800" fill="#fff">${repo.head.ref === b ? 'HEAD→' : ''}${escapeHtml(b)}</text>
        `).join('')}
      </g>
    `;
  }).join('');

  stage.innerHTML = `
    <div class="git-toolbar">
      <button class="btn btn-danger btn-sm" id="gitResetBtn" type="button">git reset --hard HEAD~1</button>
      <button class="btn btn-emerald btn-sm" id="gitRecoverBtn" type="button" ${dangling.length ? '' : 'disabled'}>Recover via Reflog (${dangling.length})</button>
      <button class="btn btn-outline btn-sm" id="gitCommitBtn" type="button">git commit -m "new work"</button>
      <button class="btn btn-outline btn-sm" id="gitBranchBtn" type="button">git switch -c feat</button>
      <button class="btn btn-ghost btn-sm" id="gitResetRepoBtn" type="button">Reset Sandbox</button>
    </div>

    <div class="git-terminal">
      <div class="cmd">$ ${escapeHtml(repo.lastCommand)}</div>
      <div class="note">${escapeHtml(repo.lastNote)}</div>
    </div>

    <div class="dag-canvas">
      <svg viewBox="0 0 ${maxX} 230" width="100%" height="220" role="img" aria-label="Git commit object graph">
        ${edgesSvg}
        ${nodesSvg}
      </svg>
    </div>

    <div class="reflog-box">
      <div class="stage-label" style="margin-bottom:6px;">git reflog (Safety Net Pointer History — ${Object.keys(repo.objects).length} Objects in .git/objects)</div>
      ${repo.reflog.slice(0, 5).map(r => `
        <div class="reflog-row">
          <span class="reflog-hash">${r.hash}</span>
          <span>HEAD@{${r.idx}}</span>
          <span style="color:var(--muted)">${escapeHtml(r.action)}</span>
        </div>
      `).join('')}
    </div>
  `;

  $('gitResetBtn').addEventListener('click', () => { state.gitRepo = runGitCommand(state.gitRepo, 'reset-hard'); renderSandbox(); });
  $('gitRecoverBtn').addEventListener('click', () => { state.gitRepo = runGitCommand(state.gitRepo, 'recover'); renderSandbox(); });
  $('gitCommitBtn').addEventListener('click', () => { state.gitRepo = runGitCommand(state.gitRepo, 'commit', `patch #${state.gitRepo.seq + 1}`); renderSandbox(); });
  $('gitBranchBtn').addEventListener('click', () => { state.gitRepo = runGitCommand(state.gitRepo, 'branch', 'feat'); renderSandbox(); });
  $('gitResetRepoBtn').addEventListener('click', () => { state.gitRepo = createInitialGitRepo(); renderSandbox(); });
}

function renderEventLoopSandbox(stage) {
  $('simHeading').textContent = 'JS Event Loop · Microtask vs Macrotask Step Debugger';
  const snap = getEventLoopStep(state.elScenario, state.elStep);
  const { scenario, stepIndex, totalSteps, step } = snap;

  stage.innerHTML = `
    <div class="bit-controls">
      <button class="btn ${state.elScenario === 'microtaskVsTimeout' ? 'btn-primary' : 'btn-outline'} btn-sm" id="elScen1" type="button">Promise vs setTimeout(0)</button>
      <button class="btn ${state.elScenario === 'starvation' ? 'btn-primary' : 'btn-outline'} btn-sm" id="elScen2" type="button">Microtask Starvation Freeze</button>
      <button class="btn btn-outline btn-sm" id="elPrev" type="button" ${stepIndex === 0 ? 'disabled' : ''}>← Step Back</button>
      <button class="btn btn-emerald btn-sm" id="elNext" type="button" ${stepIndex >= totalSteps - 1 ? 'disabled' : ''}>Step Forward (${stepIndex + 1}/${totalSteps}) →</button>
    </div>

    <div class="el-grid">
      <div class="code-box">
        ${scenario.code.map((line, i) => `
          <div class="code-line ${step.line === i + 1 ? 'active' : ''}">
            <span class="ln">${i + 1}</span>
            <span>${escapeHtml(line)}</span>
          </div>
        `).join('')}
      </div>

      <div class="queues-grid">
        <div class="q-box stack">
          <h4>Call Stack</h4>
          ${step.callStack.length ? step.callStack.map(x => `<div class="q-item">${escapeHtml(x)}</div>`).join('') : '<div class="q-empty">(empty)</div>'}
        </div>
        <div class="q-box micro">
          <h4>Microtask Queue (Drains First!)</h4>
          ${step.microtasks.length ? step.microtasks.map(x => `<div class="q-item">${escapeHtml(x)}</div>`).join('') : '<div class="q-empty">(empty)</div>'}
        </div>
        <div class="q-box macro">
          <h4>Macrotask Queue (setTimeout/Click)</h4>
          ${step.macrotasks.length ? step.macrotasks.map(x => `<div class="q-item">${escapeHtml(x)}</div>`).join('') : '<div class="q-empty">(empty)</div>'}
        </div>
        <div class="q-box">
          <h4>Console Output ${step.renderPending ? '· Render Waiting' : ''}</h4>
          ${step.logs.length ? step.logs.map(x => `<div class="q-item">${escapeHtml(x)}</div>`).join('') : '<div class="q-empty">(no output yet)</div>'}
        </div>
      </div>
    </div>

    <div class="insight-card">
      <strong>Tick ${stepIndex + 1} · ${escapeHtml(step.phase)}:</strong> ${escapeHtml(step.explain)}
    </div>
  `;

  $('elScen1').addEventListener('click', () => { state.elScenario = 'microtaskVsTimeout'; state.elStep = 0; renderSandbox(); });
  $('elScen2').addEventListener('click', () => { state.elScenario = 'starvation'; state.elStep = 0; renderSandbox(); });
  $('elPrev').addEventListener('click', () => { state.elStep = Math.max(0, state.elStep - 1); renderSandbox(); });
  $('elNext').addEventListener('click', () => { state.elStep = Math.min(totalSteps - 1, state.elStep + 1); renderSandbox(); });
}

function renderBtreeSandbox(stage) {
  $('simHeading').textContent = `SQL Composite B-Tree Scanner — INDEX (${TABLE_STATS.indexColumns.join(', ')}) · 400 Pages`;
  const q = evaluateSqlQuery(state.sqlQueryId);

  // 100 visual blocks representing 400 pages (4 pages per cell)
  const cells = [];
  for (let i = 0; i < 100; i++) {
    let cls = 'pg-cell';
    if (!q.usesIndex) cls += ' scan';
    else if (i >= 68 && i < 68 + Math.max(2, Math.round(q.pagesRead / 2))) cls += ' seek';
    cells.push(`<div class="${cls}"></div>`);
  }

  stage.innerHTML = `
    <div class="sql-query-tabs">
      ${Object.values(SQL_QUERIES).map(item => `
        <button class="sql-qbtn ${item.id === state.sqlQueryId ? 'active' : ''}" data-sql="${item.id}" type="button">
          ${escapeHtml(item.label)}
        </button>
      `).join('')}
    </div>

    <div class="git-terminal" style="margin-bottom:12px;">
      <div class="cmd">${escapeHtml(q.sql)}</div>
      <div class="note"><strong>Planner:</strong> ${escapeHtml(q.strategy)} · Path: ${escapeHtml(q.path.join(' → '))}</div>
    </div>

    <div class="readout-bar">
      <div class="readout-card ${q.usesIndex ? 'ok' : 'hl'}">
        <div class="rlbl">Disk Pages Read</div>
        <div class="rval">${q.pagesRead} / ${q.totalHeapPages}</div>
      </div>
      <div class="readout-card">
        <div class="rlbl">Rows Examined</div>
        <div class="rval">${q.rowsExamined.toLocaleString()}</div>
      </div>
      <div class="readout-card">
        <div class="rlbl">I/O Saved vs Scan</div>
        <div class="rval">${q.ioReductionPct}% (${q.estLatencyMs} ms)</div>
      </div>
    </div>

    <div class="stage-label">Heap Storage Page Heatmap (Each Square = 4 Disk Pages · Green = Index Seek · Red = Full Scan)</div>
    <div class="page-heatmap">${cells.join('')}</div>

    <div class="insight-card">
      <strong>Why This Happened:</strong> ${escapeHtml(q.why)}
    </div>
  `;

  stage.querySelectorAll('[data-sql]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.sqlQueryId = btn.dataset.sql;
      renderSandbox();
    });
  });
}

function renderSandbox() {
  const lab = activeLab();
  const unlocked = isLabUnlocked(lab.id);
  const stage = $('simStage');
  const banner = $('simLockBanner');

  banner.classList.toggle('hidden', unlocked);
  stage.classList.toggle('locked', !unlocked);
  $('peekToggleBtn').textContent = unlocked ? 'Unlocked ✓' : 'Judge Quick-Unlock';

  if (lab.id === 'ieee754') renderIeeeSandbox(stage);
  else if (lab.id === 'git') renderGitSandbox(stage);
  else if (lab.id === 'eventloop') renderEventLoopSandbox(stage);
  else if (lab.id === 'btree') renderBtreeSandbox(stage);
}

function renderAnalyticsModal() {
  const m = computeLearnerMetrics(state.attempts);
  const brierText = m.brierScore === null ? '—' : m.brierScore.toFixed(3);
  const gapText = m.labsAttempted ? `${m.calibrationGapPct > 0 ? '+' : ''}${m.calibrationGapPct}%` : '—';

  $('analyticsBody').innerHTML = `
    <div class="stat-row">
      <div class="stat-box"><div class="sv">${m.firstTryAccuracyPct}%</div><div class="sl">Initial Accuracy</div></div>
      <div class="stat-box"><div class="sv">${m.avgConfidencePct}%</div><div class="sl">Mean Confidence</div></div>
      <div class="stat-box"><div class="sv">${gapText}</div><div class="sl">Overconfidence Gap</div></div>
      <div class="stat-box"><div class="sv">${brierText}</div><div class="sl">Brier Score (↓ better)</div></div>
    </div>
    <p style="font-size:13px; color:var(--muted); margin-bottom:12px;">
      <strong>How educators use this evidence:</strong> A positive Overconfidence Gap (+%) quantifies the <em>Illusion of Competence</em> — where learners are highly confident in a broken mental model before inspecting the live machine. Passing Step 4 (Isomorphic Transfer: <strong>${m.transferPassCount}/${m.transferAttempted}</strong>) verifies conceptual repair rather than answer memorization.
    </p>
    <div class="stage-box" style="margin-bottom:12px;">
      <div class="stage-label">Diagnosed Misconceptions Log</div>
      ${m.misconceptionsCaught.length
        ? m.misconceptionsCaught.map(x => `<div class="reflog-row"><span class="reflog-hash">${escapeHtml(x.labId.toUpperCase())}</span><span>${escapeHtml(x.misconception)} (${x.confidence}% conf)</span><span style="margin-left:auto;color:${x.repaired ? 'var(--emerald)' : 'var(--amber)'};font-weight:800;">${x.repaired ? 'REPAIRED ✓' : 'IN PROGRESS'}</span></div>`).join('')
        : '<p style="font-size:13px;color:var(--muted);">Complete at least one lab prediction to populate calibration &amp; misconception diagnostics.</p>'}
    </div>
    <div class="stage-box" style="margin-bottom:0;background:var(--indigo-soft);border-color:rgba(55,48,163,0.25);">
      <div class="stage-label" style="color:var(--indigo);">Planned Classroom A/B Evaluation Protocol (N = 60 CS1/CS2)</div>
      <p style="font-size:12.5px;color:var(--ink);line-height:1.45;">
        <strong>Treatment (FaultLine POE Gate) vs. Control (Un-gated Sandbox):</strong>
        Measured on (1) immediate isomorphic transfer accuracy, (2) 7-day delayed retention, and (3) Brier calibration score improvement (<code>mean((confidence - outcome)^2)</code>). Use Export CSV/JSON below to ingest classroom cohorts directly into R, Python, or Excel.
      </p>
    </div>
  `;
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderAll() {
  renderTopMetrics();
  renderTabs();
  renderLeftPanel();
  renderSandbox();
}

// Event bindings
$('confidenceSlider').addEventListener('input', (e) => {
  state.confidence = Number(e.target.value);
  $('confidenceVal').textContent = confidenceLabel(state.confidence);
});

$('lockPredictBtn').addEventListener('click', () => {
  const lab = activeLab();
  const chosen = lab.options.find(o => o.id === state.selectedDraftOption);
  if (!chosen) return;
  state.attempts[lab.id] = {
    ...(state.attempts[lab.id] || {}),
    labId: lab.id,
    predictedOptionId: chosen.id,
    predictionCorrect: chosen.correct,
    confidence: state.confidence,
    misconception: chosen.misconception,
    predictedAt: new Date().toISOString(),
  };
  saveAttempts();
  renderAll();
});

$('peekToggleBtn').addEventListener('click', () => {
  const lab = activeLab();
  state.judgePeek[lab.id] = true;
  renderAll();
});

$('openAnalyticsBtn').addEventListener('click', () => {
  renderAnalyticsModal();
  $('analyticsModal').showModal();
});
$('closeAnalyticsBtn').addEventListener('click', () => $('analyticsModal').close());

$('exportJsonBtn').addEventListener('click', () => {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: 'FaultLine (ConstructEd 2026)',
    summary: computeLearnerMetrics(state.attempts),
    attempts: state.attempts,
  };
  downloadFile('faultline-learning-evidence.json', JSON.stringify(payload, null, 2), 'application/json');
});

$('exportCsvBtn').addEventListener('click', () => {
  const rows = [['labId', 'predictedOption', 'predictionCorrect', 'confidencePct', 'misconception', 'transferCorrect']];
  for (const lab of LAB_CURRICULUM) {
    const a = state.attempts[lab.id] || {};
    rows.push([lab.id, a.predictedOptionId || '', a.predictionCorrect ?? '', a.confidence ?? '', a.misconception || '', a.transferCorrect ?? '']);
  }
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  downloadFile('faultline-learning-evidence.csv', csv, 'text/csv');
});

$('resetProgressBtn').addEventListener('click', () => {
  state.attempts = {};
  state.judgePeek = {};
  state.selectedDraftOption = null;
  saveAttempts();
  $('analyticsModal').close();
  renderAll();
});

renderAll();

// Support optional URL query params for direct lab deep-linking (e.g. ?lab=git&unlock=1&reset=1)
const params = new URLSearchParams(window.location.search);
if (params.has('lab')) {
  const targetLab = params.get('lab');
  if (LAB_CURRICULUM.some(l => l.id === targetLab)) {
    state.activeLabId = targetLab;
  }
  if (params.get('unlock') === '1') {
    state.judgePeek[state.activeLabId] = true;
  }
  if (targetLab === 'git' && params.get('reset') === '1') {
    state.gitRepo = runGitCommand(state.gitRepo, 'reset-hard');
  }
  if (targetLab === 'eventloop' && params.has('step')) {
    state.elStep = Number(params.get('step')) || 0;
  }
  if (targetLab === 'btree' && params.has('q')) {
    state.sqlQueryId = params.get('q');
  }
  renderAll();
}
