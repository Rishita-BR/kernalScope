# KernelScope — CPU Scheduler Profiler (Full-Stack)

A clean, engineering-styled OS scheduling profiler comparing **FCFS**, **SJF / SRTF**, **Round Robin**, and **Priority (with Aging)** with real-world application sandboxes, a Round Robin quantum sweep analyzer, and run history persistence.

## Views Included
- **Overview:** Scorecard, efficiency verdict, quick demo triggers, and bar distribution chart.
- **Gantt Studio:** Synchronized animated Gantt charts, live active core / ready queue / completed inspector, inline editable process queue, context-switch overhead, and priority aging controls.
- **App Sandbox:** Real-world scenarios (*Desktop OS Task Manager*, *Cloud API Gateway*, and *Hospital ER Triage*) showing SLA breaches and latency delays.
- **Quantum Lab:** Automatic Round Robin sweep for `q = 1..10` to identify the optimal time quantum.
- **Run History:** Save, reload, delete, and export benchmark runs (JSON / CSV).
- **Reference:** Complexity/trade-off table and core formulas.

## Quick Start
```bash
cd backend
npm install
npm start
```
Open `http://localhost:3001` in your browser.

## REST API
- `GET /api/health`
- `POST /api/compare`
- `POST /api/quantum-sweep`
- `GET /api/runs`
- `POST /api/runs`
- `DELETE /api/runs/:id`
