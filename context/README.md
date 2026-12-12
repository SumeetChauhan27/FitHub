# FitHub Project Context

This folder is the centralized context hub for **FitHub** (`d:\downloads\All\december-26\fithub`, repo `https://github.com/SumeetChauhan27/FitHub`).

## Files in This Folder

1. **[FITHUB_PROJECT_RECOMMENDATIONS.md](file:///d:/downloads/All/december-26/fithub/context/FITHUB_PROJECT_RECOMMENDATIONS.md)**  
   The single source of truth for product direction, non-negotiable agent rules, controlled autonomy boundaries, phased roadmap (Stages 0–4), architecture requirements, and open decisions.
2. **[PRD_fithub_master_product_requirements_document.md](file:///d:/downloads/All/december-26/fithub/context/PRD_fithub_master_product_requirements_document.md):** Master Single Source of Truth PRD covering competitive Freeletics synthesis, screen specs, functional requirements, Stage 0–4 roadmap/backlog, acceptance criteria, and open product decisions (reconciled to `a452290`).
3. **[CODEBASE_AUDIT_AND_ARCHITECTURE.md](file:///d:/downloads/All/december-26/fithub/context/CODEBASE_AUDIT_AND_ARCHITECTURE.md):** Verified repository file map (43 ORM tables, 84 route handlers), subsystem behavior, Alembic baseline status, implementation matrix, and remaining open risks.
4. **[STAGE0_BASELINE_AND_BACKLOG.md](file:///d:/downloads/All/december-26/fithub/context/STAGE0_BASELINE_AND_BACKLOG.md):** Verified toolchain baseline (`a452290`), Stage 0–3 implementation & automated test log, and pending PostgreSQL/Android/vendor verification gates.

## Quick Local Commands

- **Backend tests:** `C:\Users\Sumeet\.venvs\fithub\Scripts\python.exe -m pytest backend\tests\test_fithub_platform.py -v` (or `.\scripts\run-tests.bat`)
- **Mobile typecheck & config test:** `Set-Location mobile-app; npm run typecheck; npm test`
- **Start local backend + web preview:** `.\START_FITHUB.bat` (or `uvicorn app.main:app --host 127.0.0.1 --port 8000` inside `backend/`)
