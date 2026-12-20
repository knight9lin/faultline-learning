// Real immutable Git Object Store & Merkle DAG simulator (commits, branches, HEAD, reflog, dangling objects)
function shortHash(seed) {
  // Deterministic 7-char hex hash (FNV-1a style) for reproducible interactive DAG nodes
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(16).padStart(8, '0').slice(0, 7);
}

export function createInitialGitRepo() {
  const c1 = { id: shortHash('init:0'), msg: 'init project', parent: null, tree: shortHash('tree:1'), blob: 'README.md (42B)', seq: 1 };
  const c2 = { id: shortHash('auth:1:' + c1.id), msg: 'add login flow', parent: c1.id, tree: shortHash('tree:2'), blob: 'auth.ts (1.4KB)', seq: 2 };
  const c3 = { id: shortHash('checkout:2:' + c2.id), msg: 'add checkout feature', parent: c2.id, tree: shortHash('tree:3'), blob: 'checkout.ts (2.1KB)', seq: 3 };
  return {
    objects: { [c1.id]: c1, [c2.id]: c2, [c3.id]: c3 },
    branches: { main: c3.id },
    head: { type: 'branch', ref: 'main' },
    reflog: [
      { idx: 0, hash: c3.id, action: 'commit: add checkout feature' },
      { idx: 1, hash: c2.id, action: 'commit: add login flow' },
      { idx: 2, hash: c1.id, action: 'commit (initial): init project' },
    ],
    seq: 3,
    lastCommand: 'git status (clean on main)',
    lastNote: 'HEAD points to branch "main", which points to commit ' + c3.id + '.',
  };
}

export function getHeadCommitId(repo) {
  return repo.head.type === 'branch' ? repo.branches[repo.head.ref] : repo.head.hash;
}

export function getReachableCommitIds(repo) {
  const reachable = new Set();
  const stack = [...Object.values(repo.branches)];
  if (repo.head.type === 'detached') stack.push(repo.head.hash);
  while (stack.length) {
    const id = stack.pop();
    if (!id || reachable.has(id)) continue;
    reachable.add(id);
    const obj = repo.objects[id];
    if (obj?.parent) stack.push(obj.parent);
  }
  return reachable;
}

export function getDanglingCommitIds(repo) {
  const reachable = getReachableCommitIds(repo);
  return Object.keys(repo.objects).filter(id => !reachable.has(id));
}

function pushReflog(repo, hash, action) {
  const next = [{ idx: 0, hash, action }, ...repo.reflog].slice(0, 12);
  return next.map((r, i) => ({ ...r, idx: i }));
}

export function runGitCommand(repo, cmd, arg) {
  const next = {
    objects: { ...repo.objects },
    branches: { ...repo.branches },
    head: { ...repo.head },
    reflog: [...repo.reflog],
    seq: repo.seq,
    lastCommand: '',
    lastNote: '',
  };
  const headId = getHeadCommitId(next);
  const headCommit = next.objects[headId];

  if (cmd === 'commit') {
    const msg = (arg || `work #${next.seq + 1}`).trim();
    next.seq += 1;
    const id = shortHash(`${msg}:${next.seq}:${headId}`);
    const obj = { id, msg, parent: headId, tree: shortHash(`tree:${next.seq}`), blob: `patch_${next.seq}.ts (${(0.8 + next.seq * 0.3).toFixed(1)}KB)`, seq: next.seq };
    next.objects[id] = obj;
    if (next.head.type === 'branch') {
      next.branches[next.head.ref] = id;
    } else {
      next.head = { type: 'detached', hash: id };
    }
    next.reflog = pushReflog(next, id, `commit: ${msg}`);
    next.lastCommand = `git commit -m "${msg}"`;
    next.lastNote = `Created immutable commit object ${id} pointing to parent ${headId}.`;
    return next;
  }

  if (cmd === 'reset-hard') {
    if (!headCommit?.parent) {
      next.lastCommand = 'git reset --hard HEAD~1';
      next.lastNote = 'Already at root commit; no parent to reset to.';
      return next;
    }
    const target = headCommit.parent;
    if (next.head.type === 'branch') {
      next.branches[next.head.ref] = target;
    } else {
      next.head = { type: 'detached', hash: target };
    }
    next.reflog = pushReflog(next, target, `reset: moving to HEAD~1`);
    next.lastCommand = 'git reset --hard HEAD~1';
    next.lastNote = `Moved branch pointer back to ${target}. Commit ${headId} was NOT deleted — it is now unreachable (dangling) inside .git/objects and recorded in reflog!`;
    return next;
  }

  if (cmd === 'branch') {
    const name = (arg || 'feature').replace(/[^a-zA-Z0-9_-]/g, '') || 'feature';
    next.branches[name] = headId;
    next.head = { type: 'branch', ref: name };
    next.reflog = pushReflog(next, headId, `checkout: moving to ${name}`);
    next.lastCommand = `git switch -c ${name}`;
    next.lastNote = `Created lightweight 41-byte ref pointer "${name}" -> ${headId} and switched HEAD to it.`;
    return next;
  }

  if (cmd === 'checkout-main') {
    if (!next.branches.main) return next;
    next.head = { type: 'branch', ref: 'main' };
    next.reflog = pushReflog(next, next.branches.main, 'checkout: moving to main');
    next.lastCommand = 'git switch main';
    next.lastNote = `Switched HEAD back to branch "main" (${next.branches.main}).`;
    return next;
  }

  if (cmd === 'recover') {
    const dangling = getDanglingCommitIds(next);
    const target = arg && next.objects[arg] ? arg : dangling[dangling.length - 1];
    if (!target) {
      next.lastCommand = 'git reset --hard <hash>';
      next.lastNote = 'No dangling commit to recover right now. Try "git reset --hard HEAD~1" first!';
      return next;
    }
    if (next.head.type === 'branch') {
      next.branches[next.head.ref] = target;
    } else {
      next.head = { type: 'detached', hash: target };
    }
    next.reflog = pushReflog(next, target, `reset: recovered ${target} from reflog`);
    next.lastCommand = `git reset --hard ${target}`;
    next.lastNote = `Recovered commit ${target} ("${next.objects[target].msg}") directly from .git/objects via reflog! Zero data lost.`;
    return next;
  }

  return next;
}
