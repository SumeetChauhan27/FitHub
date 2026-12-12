# FitHub Project Context

This folder is the centralized context hub for **FitHub** (`d:\downloads\All\december-26\fithub`, repo `https://github.com/SumeetChauhan27/FitHub`).

## Files in This Folder

1. **[FITHUB_PROJECT_RECOMMENDATIONS.md](file:///d:/downloads/All/december-26/fithub/context/FITHUB_PROJECT_RECOMMENDATIONS.md)**  
   The single source of truth for product direction, non-negotiable agent rules, controlled autonomy boundaries, phased roadmap (Stages 0–4), architecture requirements, and open decisions.
2. **[CODEBASE_AUDIT_AND_ARCHITECTURE.md](file:///d:/downloads/All/december-26/fithub/context/CODEBASE_AUDIT_AND_ARCHITECTURE.md)**  
   Verified repository file map, subsystem behavior (startup, auth, database schema drift, rule-based AI, sandbox payments, B2B gym deals, mobile/web clients), full `/api/v1/*` endpoint inventory, implementation status matrix, and Top 10 prioritized risks.
3. **[STAGE0_BASELINE_AND_BACKLOG.md](file:///d:/downloads/All/december-26/fithub/context/STAGE0_BASELINE_AND_BACKLOG.md)**  
   Verified S0-01 baseline & S0-02 progress (`70e3768` + S0-02 demo auth removal), Stage 0 stabilization plan (`S0-01`–`S0-07`), and pending developer approval items.

## Quick Local Commands

- **Backend tests:** `C:\Users\Sumeet\.venvs\fithub\Scripts\python.exe -m pytest backend\tests\test_fithub_platform.py -v` (or `.\scripts\run-tests.bat`)
- **Mobile typecheck & config test:** `Set-Location mobile-app; npm run typecheck; npm test`
- **Start local backend + web preview:** `.\START_FITHUB.bat` (or `uvicorn app.main:app --host 127.0.0.1 --port 8000` inside `backend/`)
