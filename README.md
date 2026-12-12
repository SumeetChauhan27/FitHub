# FitHub — All-in-One AI Fitness, Nutrition, Yoga & Coaching Platform

**Platforms:** iOS + Android (`mobile-app/` React Native + Expo) · Interactive Web Preview & Companion Studio (`backend/web/index.html`) · FastAPI REST API (`backend/`) · SQLAlchemy / Alembic (`backend/alembic/`; legacy `sql/fithub_schema.sql` deprecated)

**Audience:** Beginners to Advanced (Gender-aware BMR/TDEE, muscle recovery & comfort modes)  
**Business Model:** Free + Premium Subscription (**FitHub Free**, **FitHub Pro Monthly/Annual**, **FitHub Elite + 1-on-1 Human Coach**)

## 12-App Competitive Merge Architecture
FitHub merges signature experiences from:
- **HealthifyMe** (FitHub AI Coach + Snap AI Meal Analyzer + Indian & Global Food DB)
- **MyFitnessPal** (Calorie Equation Ring `Goal - Food + Exercise = Remaining` + Barcode Scanner)
- **Fitbod** (Interactive Anterior/Posterior Muscle Recovery Heatmap % & Fresh-Muscle AI Workout Generator)
- **Nike Training Club** (Zero-paywall core workout flows & beginner→advanced programs)
- **Strava** (GPS Run/Ride/Walk route splits, segments, PR detection & Kudos)
- **cult.fit** (Live & on-demand HIIT/Boxing/Dance/Strength studio classes + Energy Score)
- **Hevy** (Clean Set/Rep/Weight/RPE logger, auto Rest Timer, Brzycki 1RM & PR tracking)
- **JEFIT** (Searchable categorized Exercise Library with target muscle highlights & form cues)
- **Freeletics** (1-tap session adaptation: 15-Min Express, Travel/No-Equipment, Low-Energy)
- **FitOn** (Generous Free tier + Pro journey/recipe/class monetization engine)
- **Daily Yoga** (Guided Yoga flows + Animated 4-4-4-4 / Anulom Vilom Pranayama Breathwork timer)
- **Fittr** (Certified Human Coach Marketplace, Transformation Challenges & GrowCoins rewards)

## Quick Start on Windows
Double-click **`START_FITHUB.bat`** (or run `.\START_FITHUB.bat` inside PowerShell/CMD).
- Automatically creates a Python venv at `%USERPROFILE%\.venvs\fithub` via `uv` or Python, installs `backend/requirements.txt`, starts the backend on `http://127.0.0.1:8000`, and opens your browser automatically.
- Run automated tests anytime via **`.\scripts\run-tests.bat`**.
- Interactive OpenAPI Swagger reference: **`http://127.0.0.1:8000/docs`**.
