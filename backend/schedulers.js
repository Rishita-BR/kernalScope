const PALETTE = [
  '#2c5282', '#2f855a', '#b7791f', '#9b2c2c',
  '#553c9a', '#285e61', '#c05621', '#4a5568',
  '#3182ce', '#38a169', '#805ad5', '#d69e2e'
];

function cloneProcs(list) {
  return list.map((p, idx) => ({
    id: String(p.id || `P${idx + 1}`),
    label: String(p.label || p.id || `P${idx + 1}`),
    at: Math.max(0, Number(p.at) || 0),
    bt: Math.max(1, Number(p.bt) || 1),
    pri: Math.max(1, Number(p.pri) || 1),
    sla: p.sla !== undefined ? Number(p.sla) : undefined,
    color: p.color || PALETTE[idx % PALETTE.length],
    idx,
    rem: Math.max(1, Number(p.bt) || 1),
    effPri: Math.max(1, Number(p.pri) || 1),
    waitAccum: 0,
    firstStart: null,
    ct: 0,
    done: false,
  }));
}

function pushSeg(tl, seg) {
  if (seg.end <= seg.start) return;
  const last = tl[tl.length - 1];
  if (last && last.type === seg.type && last.pid === seg.pid && Math.abs(last.end - seg.start) < 1e-9) {
    last.end = seg.end;
  } else {
    tl.push({ ...seg });
  }
}

function finalize(key, name, timeline, procs) {
  const done = procs.map(p => {
    const tat = p.ct - p.at;
    const wt = tat - p.bt;
    const rt = p.firstStart !== null ? p.firstStart - p.at : 0;
    return { id: p.id, label: p.label, at: p.at, bt: p.bt, pri: p.pri, sla: p.sla, color: p.color, ct: p.ct, tat, wt, rt };
  });
  const n = done.length;
  const makespan = timeline.length ? Math.max(...timeline.map(s => s.end)) : 0;
  const busy = done.reduce((a, b) => a + b.bt, 0);
  const avgWT = n ? done.reduce((a, b) => a + b.wt, 0) / n : 0;
  const avgTAT = n ? done.reduce((a, b) => a + b.tat, 0) / n : 0;
  const avgRT = n ? done.reduce((a, b) => a + b.rt, 0) / n : 0;
  const cpuUtil = makespan > 0 ? (busy / makespan) * 100 : 0;
  const throughput = makespan > 0 ? n / makespan : 0;
  let ctx = 0, prev = null;
  for (const s of timeline) {
    if (s.type === 'proc') {
      if (prev && prev !== s.pid) ctx++;
      prev = s.pid;
    }
  }
  return { key, name, timeline, processes: done, makespan, avgWT, avgTAT, avgRT, cpuUtil, throughput, ctx };
}

function simFCFS(list, cs = 0) {
  const procs = cloneProcs(list);
  const sorted = [...procs].sort((a, b) => a.at - b.at || a.idx - b.idx);
  const tl = [];
  let t = 0, prev = null;
  for (const p of sorted) {
    if (t < p.at) { pushSeg(tl, { type: 'idle', pid: 'IDLE', color: '', start: t, end: p.at }); t = p.at; prev = null; }
    if (prev && prev !== p.id && cs > 0) { pushSeg(tl, { type: 'cs', pid: 'CS', color: '', start: t, end: t + cs }); t += cs; }
    p.firstStart = t;
    pushSeg(tl, { type: 'proc', pid: p.id, color: p.color, start: t, end: t + p.bt });
    t += p.bt; p.ct = t; p.rem = 0; p.done = true; prev = p.id;
  }
  return finalize('fcfs', 'FCFS', tl, procs);
}

function simSJF(list, preemptive = false, cs = 0) {
  const procs = cloneProcs(list);
  const tl = [];
  let t = 0, done = 0, prev = null;
  while (done < procs.length) {
    const ready = procs.filter(p => !p.done && p.at <= t);
    if (!ready.length) {
      const next = Math.min(...procs.filter(p => !p.done).map(p => p.at));
      pushSeg(tl, { type: 'idle', pid: 'IDLE', color: '', start: t, end: next });
      t = next; prev = null; continue;
    }
    ready.sort((a, b) => (preemptive ? a.rem - b.rem : a.bt - b.bt) || a.at - b.at || a.idx - b.idx);
    const p = ready[0];
    if (prev && prev !== p.id && cs > 0) { pushSeg(tl, { type: 'cs', pid: 'CS', color: '', start: t, end: t + cs }); t += cs; }
    if (p.firstStart === null) p.firstStart = t;
    const step = preemptive ? 1 : p.bt;
    pushSeg(tl, { type: 'proc', pid: p.id, color: p.color, start: t, end: t + step });
    t += step; p.rem -= step; prev = p.id;
    if (p.rem <= 0) { p.done = true; p.ct = t; done++; }
  }
  return finalize('sjf', preemptive ? 'SRTF (Preemptive)' : 'SJF (Non-Preemptive)', tl, procs);
}

function simRR(list, qVal = 2, cs = 0) {
  const procs = cloneProcs(list);
  const tl = [];
  const queue = [];
  const seen = new Set();
  let t = 0, done = 0, prev = null;
  const enq = (upTo) => {
    procs.filter(p => !p.done && !seen.has(p.id) && p.at <= upTo)
      .sort((a, b) => a.at - b.at || a.idx - b.idx)
      .forEach(p => { queue.push(p); seen.add(p.id); });
  };
  enq(t);
  while (done < procs.length) {
    if (!queue.length) {
      const next = Math.min(...procs.filter(p => !p.done).map(p => p.at));
      pushSeg(tl, { type: 'idle', pid: 'IDLE', color: '', start: t, end: next });
      t = next; prev = null; enq(t); continue;
    }
    const p = queue.shift();
    if (prev && prev !== p.id && cs > 0) { pushSeg(tl, { type: 'cs', pid: 'CS', color: '', start: t, end: t + cs }); t += cs; enq(t); }
    if (p.firstStart === null) p.firstStart = t;
    const slice = Math.min(Math.max(1, qVal), p.rem);
    pushSeg(tl, { type: 'proc', pid: p.id, color: p.color, start: t, end: t + slice });
    t += slice; p.rem -= slice; prev = p.id; enq(t);
    if (p.rem <= 0) { p.done = true; p.ct = t; done++; } else { queue.push(p); }
  }
  return finalize('rr', `Round Robin (q=${qVal})`, tl, procs);
}

function simPriority(list, preemptive = false, order = 'lower', cs = 0, aging = 0) {
  const procs = cloneProcs(list);
  const tl = [];
  const cmp = (a, b) => a.effPri !== b.effPri ? (order === 'lower' ? a.effPri - b.effPri : b.effPri - a.effPri) : a.at - b.at || a.idx - b.idx;
  let t = 0, done = 0, prev = null;
  while (done < procs.length) {
    const ready = procs.filter(p => !p.done && p.at <= t);
    if (!ready.length) {
      const next = Math.min(...procs.filter(p => !p.done).map(p => p.at));
      pushSeg(tl, { type: 'idle', pid: 'IDLE', color: '', start: t, end: next });
      t = next; prev = null; continue;
    }
    ready.sort(cmp);
    const p = ready[0];
    if (prev && prev !== p.id && cs > 0) { pushSeg(tl, { type: 'cs', pid: 'CS', color: '', start: t, end: t + cs }); t += cs; }
    if (p.firstStart === null) p.firstStart = t;
    const step = (preemptive || aging > 0) ? 1 : p.bt;
    pushSeg(tl, { type: 'proc', pid: p.id, color: p.color, start: t, end: t + step });
    t += step; p.rem -= step; prev = p.id; p.waitAccum = 0;
    if (aging > 0) {
      for (const w of procs) {
        if (!w.done && w.id !== p.id && w.at < t) {
          w.waitAccum += step;
          if (w.waitAccum >= aging) {
            w.waitAccum = 0;
            w.effPri = order === 'lower' ? Math.max(1, w.effPri - 1) : w.effPri + 1;
          }
        }
      }
    }
    if (p.rem <= 0) { p.done = true; p.ct = t; done++; }
  }
  return finalize('priority', `Priority (${preemptive ? 'Preemptive' : 'Non-Preemptive'}${aging > 0 ? `, Aging ${aging}u` : ''})`, tl, procs);
}

function compareAll(processes, config = {}) {
  const { quantum = 2, cs = 0, aging = 0, sjfPreemptive = false, priorityPreemptive = false, priorityOrder = 'lower' } = config;
  return {
    fcfs: simFCFS(processes, cs),
    sjf: simSJF(processes, sjfPreemptive, cs),
    rr: simRR(processes, quantum, cs),
    priority: simPriority(processes, priorityPreemptive, priorityOrder, cs, aging),
  };
}

function quantumSweep(processes, minQ = 1, maxQ = 10, cs = 0) {
  const results = [];
  for (let q = minQ; q <= maxQ; q++) {
    const r = simRR(processes, q, cs);
    results.push({ q, avgWT: +r.avgWT.toFixed(2), avgTAT: +r.avgTAT.toFixed(2), avgRT: +r.avgRT.toFixed(2), ctx: r.ctx });
  }
  const best = [...results].sort((a, b) => a.avgWT - b.avgWT || a.ctx - b.ctx)[0];
  return { bestQuantum: best ? best.q : minQ, sweep: results };
}

module.exports = { compareAll, quantumSweep };
