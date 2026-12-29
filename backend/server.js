const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { compareAll, quantumSweep } = require('./schedulers');

const app = express();
const PORT = process.env.PORT || 3001;
const RUNS_FILE = path.join(__dirname, 'runs.json');

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'frontend')));

function loadRuns() {
  try {
    return fs.existsSync(RUNS_FILE) ? JSON.parse(fs.readFileSync(RUNS_FILE, 'utf8')) : [];
  } catch {
    return [];
  }
}

function saveRuns(runs) {
  fs.writeFileSync(RUNS_FILE, JSON.stringify(runs.slice(0, 100), null, 2));
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'kernelscope-api', timestamp: new Date().toISOString() });
});

app.post('/api/compare', (req, res) => {
  const { processes, config = {} } = req.body || {};
  if (!Array.isArray(processes) || processes.length === 0) {
    return res.status(400).json({ error: 'processes must be a non-empty array' });
  }
  res.json({ results: compareAll(processes, config) });
});

app.post('/api/quantum-sweep', (req, res) => {
  const { processes, minQ = 1, maxQ = 10, cs = 0 } = req.body || {};
  if (!Array.isArray(processes) || processes.length === 0) {
    return res.status(400).json({ error: 'processes must be a non-empty array' });
  }
  res.json(quantumSweep(processes, minQ, maxQ, cs));
});

app.get('/api/runs', (_req, res) => {
  res.json({ runs: loadRuns() });
});

app.post('/api/runs', (req, res) => {
  const { label = 'Saved Run', config = {}, processes = [], summary = {} } = req.body || {};
  const run = {
    id: Date.now().toString(36),
    label: String(label).slice(0, 80),
    savedAt: new Date().toISOString(),
    config,
    processes,
    summary,
  };
  const runs = loadRuns();
  runs.unshift(run);
  saveRuns(runs);
  res.status(201).json({ run });
});

app.delete('/api/runs/:id', (req, res) => {
  const next = loadRuns().filter(r => r.id !== req.params.id);
  saveRuns(next);
  res.json({ deleted: true, remaining: next.length });
});

app.listen(PORT, () => {
  console.log(`KernelScope full-stack app running at http://localhost:${PORT}`);
});
