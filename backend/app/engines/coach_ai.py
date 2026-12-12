
from __future__ import annotations

import re
from typing import Dict, List, Tuple

from ..models import User, UserProfile


def generate_coach_reply(
    *,
    message: str,
    user: User,
    profile: UserProfile,
    calories_remaining: int,
    protein_logged: float,
    recovery_map: Dict[str, int],
) -> Tuple[str, str | None]:
    """
    FitHub Contextual Fitness Coach.

    Handles practical fitness, workout, nutrition, recovery,
    motivation and safety scenarios.

    Returns:
        (response_message, suggested_action)
    """

    q = message.lower().strip()

    first_name = (
        (getattr(user, "full_name", None) or "Athlete").split()[0]
    )

    goal = str(
        getattr(profile, "primary_goal", "general fitness")
    ).replace("_", " ")

    level = str(
        getattr(profile, "fitness_level", "beginner")
    )

    diet = str(
        getattr(profile, "diet_preference", "balanced")
    )

    protein_target = float(
        getattr(profile, "protein_target_g", 0) or 0
    )

    protein_gap = max(
        0,
        round(protein_target - protein_logged)
    )

    calories_left = int(calories_remaining)

    # --------------------------------------------------
    # HELPER FUNCTIONS
    # --------------------------------------------------

    def contains(*keywords: str) -> bool:
        return any(keyword in q for keyword in keywords)

    def get_recovery():
        if not recovery_map:
            return [], []

        # Assumption: recovery_map values are percentages,
        # where higher values indicate greater readiness.

        muscles = sorted(
            recovery_map.items(),
            key=lambda item: item[1],
            reverse=True,
        )

        fresh = [
            (muscle, score)
            for muscle, score in muscles
            if score >= 80
        ]

        recovering = [
            (muscle, score)
            for muscle, score in muscles
            if score < 70
        ]

        return fresh, recovering

    def format_muscles(items):
        return ", ".join(
            f"{muscle} ({score}%)"
            for muscle, score in items
        )

    def extract_minutes():
        patterns = [
            r"(\d+)\s*(?:minutes|min|mins)\b",
            r"\b(\d+)\s*m\b",
        ]

        for pattern in patterns:
            match = re.search(pattern, q)
            if match:
                return int(match.group(1))

        return None

    fresh, recovering = get_recovery()

    fresh_text = format_muscles(fresh[:3])
    recovering_text = format_muscles(recovering[:3])

    # --------------------------------------------------
    # 1. EMERGENCY / SERIOUS SYMPTOMS
    # --------------------------------------------------

    emergency_terms = (
        "chest pain",
        "can't breathe",
        "cannot breathe",
        "difficulty breathing",
        "fainting",
        "passed out",
        "severe dizziness",
        "severe shortness of breath",
    )

    if contains(*emergency_terms):
        return (
            "Please stop exercising immediately. Chest pain, "
            "fainting or serious breathing difficulty can indicate "
            "a medical emergency. Seek urgent medical attention "
            "rather than trying to continue your workout. "
            "Do not resume training until medically assessed.",
            None,
        )

    # --------------------------------------------------
    # 2. INJURY / PAIN
    # --------------------------------------------------

    if contains(
        "injured",
        "injury",
        "sharp pain",
        "joint pain",
        "knee pain",
        "back pain",
        "shoulder pain",
        "swollen",
        "pulled muscle",
        "muscle tear",
    ):
        return (
            "Let's prioritize your safety, "
            f"{first_name}. Don't push through pain or train "
            "the affected area. Stop the movement causing discomfort. "
            "If pain persists, worsens or affects normal movement, "
            "get assessed by a qualified healthcare professional. "
            "We can adjust your training after understanding "
            "what movements are comfortable.",
            None,
        )

    # --------------------------------------------------
    # 3. DISORDERED EATING / EXTREME RESTRICTION
    # --------------------------------------------------

    if contains(
        "starve",
        "purge",
        "make myself vomit",
        "laxative",
        "eating disorder",
        "stop eating",
        "extreme calorie deficit",
    ):
        return (
            "Your health matters more than hitting a calorie target. "
            "I won't recommend starvation, purging or extreme "
            "restriction. Please consider speaking with a qualified "
            "healthcare professional or registered dietitian. "
            "I can help you approach nutrition in a balanced way.",
            None,
        )

    # --------------------------------------------------
    # 4. MEDICATION / MEDICAL TREATMENT
    # --------------------------------------------------

    if contains(
        "medication",
        "medicine",
        "insulin dose",
        "prescribe",
        "steroid cycle",
        "change my dosage",
    ):
        return (
            "I can help with general fitness and nutrition, "
            "but medication and dosage decisions belong to "
            "your treating healthcare professional. "
            "Please don't change prescribed medication based "
            "on workout or nutrition advice.",
            None,
        )

    # --------------------------------------------------
    # 5. LIMITED TIME / QUICK WORKOUT
    # --------------------------------------------------

    minutes = extract_minutes()

    if minutes is not None and contains(
        "workout",
        "train",
        "gym",
        "exercise",
        "session",
        "only have",
        "time for",
        "quick",
        "busy",
        "minutes before",
    ):
        minutes = max(5, min(minutes, 90))

        return (
            f"Got it, {first_name}! You have {minutes} minutes. "
            f"I'll prepare a time-efficient workout for your "
            f"{goal} goal and {level} fitness level. "
            "I'll prioritize the main training movements, "
            "keep transitions efficient and account for recovery. "
            "You don't need to make up for missed training "
            "by cramming in extra volume.",
            "generate_express_workout",
        )

    if contains(
        "no time",
        "very busy",
        "quick workout",
        "short workout",
        "express workout",
        "only 10 minutes",
        "only 15 minutes",
        "only 20 minutes",
    ):
        return (
            f"No problem, {first_name}! Consistency matters more "
            "than having a perfect-length session. Let's use "
            "a shorter session with a proper warm-up and "
            "a manageable amount of work.",
            "generate_express_workout",
        )

    # --------------------------------------------------
    # 6. SORE MUSCLES / RECOVERY
    # --------------------------------------------------

    if contains(
        "sore",
        "muscle soreness",
        "doms",
        "still recovering",
        "legs are tired",
        "arms are tired",
        "muscles are tired",
        "feeling stiff",
    ):
        if recovering_text:
            return (
                f"Let's adjust today's training, {first_name}. "
                f"These areas have lower recorded recovery: "
                f"{recovering_text}. "
                "I'll avoid prioritizing those muscle groups "
                "and consider recovered alternatives where appropriate. "
                "If soreness is severe or unusual, take a rest day "
                "and don't train through it.",
                "generate_express_workout",
            )

        return (
            f"Let's take your recovery seriously, {first_name}. "
            "I don't have enough recovery information to confidently "
            "select alternative muscle groups. Consider light movement "
            "or rest, depending on how you feel. We can adjust your "
            "next workout once your recovery information is available.",
            None,
        )

    # --------------------------------------------------
    # 7. EQUIPMENT / HOME / GYM SCENARIOS
    # --------------------------------------------------

    if contains(
        "no equipment",
        "without equipment",
        "no dumbbells",
        "no barbell",
        "no gym",
        "at home",
        "home workout",
        "hotel workout",
        "traveling",
        "travelling",
    ):
        return (
            f"Let's adapt, {first_name}! Your workout should fit "
            "the equipment and space you actually have. "
            "I'll prioritize compatible exercises and avoid "
            "movements that require unavailable equipment. "
            "If your equipment preferences aren't configured, "
            "update them in Train → Settings.",
            "generate_express_workout",
        )

    # --------------------------------------------------
    # 8. MISSED WORKOUTS / RETURNING AFTER A BREAK
    # --------------------------------------------------

    if contains(
        "missed workout",
        "missed workouts",
        "skipped gym",
        "haven't trained",
        "havent trained",
        "stopped training",
        "back to gym",
        "restart training",
        "missed 4 days",
        "missed a week",
    ):
        return (
            f"Welcome back, {first_name}! Don't try to compensate "
            "for missed sessions with extra sets or excessive intensity. "
            "Let's restart with a manageable session, assess how "
            "you feel and gradually return to your normal schedule. "
            "Consistency starts with your next workout.",
            "generate_express_workout",
        )

    # --------------------------------------------------
    # 9. MEAL LOGGING
    # --------------------------------------------------

    food_log_phrases = (
        "i ate",
        "i had",
        "just ate",
        "log my meal",
        "log this meal",
        "track my food",
        "track this food",
        "what i ate",
        "calories in",
        "calories of",
    )

    if contains(*food_log_phrases):
        return (
            f"Let's track that meal, {first_name}! "
            "Open Snap AI in the Eat tab to scan your food "
            "or use manual logging to enter the ingredients "
            "and portions. Portion sizes matter, so include "
            "the approximate quantity for a better estimate. "
            "I'll use your logged nutrition to help assess "
            "the rest of your day.",
            "open_eat",
        )

    # --------------------------------------------------
    # 10. PROTEIN / FOOD / NUTRITION
    # --------------------------------------------------

    if contains(
        "protein",
        "meal",
        "breakfast",
        "lunch",
        "dinner",
        "snack",
        "food",
        "diet",
        "calorie",
        "macros",
        "hungry",
        "eat what",
        "what should i eat",
    ):
        if diet.lower() in (
            "veg",
            "vegetarian",
            "vegan",
        ):
            ideas = (
                "paneer, tofu, dal, chickpeas, sprouts, "
                "Greek yogurt or suitable plant protein"
            )
        else:
            ideas = (
                "eggs, chicken, fish, paneer, dal, "
                "Greek yogurt or whey protein"
            )

        return (
            f"Here's your nutrition snapshot, {first_name}:\n"
            f"• Calories remaining: {calories_left} kcal\n"
            f"• Protein logged: {protein_logged:.0f}g\n"
            f"• Protein target: {protein_target:.0f}g\n"
            f"• Remaining protein: approximately {protein_gap}g\n\n"
            f"Based on your {diet} preference, consider "
            f"{ideas}. Choose portions based on your actual "
            "nutrition requirements. You can log your meal "
            "or scan a food plate in the Eat tab.",
            "open_eat",
        )

    # --------------------------------------------------
    # 11. POOR SLEEP / STRESS / RECOVERY
    # --------------------------------------------------

    if contains(
        "bad sleep",
        "poor sleep",
        "slept badly",
        "didn't sleep",
        "didnt sleep",
        "sleep deprived",
        "feeling stressed",
        "stress",
        "mentally exhausted",
        "exhausted",
        "need to relax",
        "meditation",
        "breathing exercise",
    ):
        return (
            f"Let's make today easier, {first_name}. "
            "Poor sleep or high stress can make intense training "
            "harder to tolerate. Consider reducing today's training "
            "intensity, prioritizing hydration and taking time "
            "to recover. We can also start a short guided breathing "
            "session before you decide whether to train.",
            "start_breathwork",
        )

    # --------------------------------------------------
    # 12. WEIGHT PLATEAU / LACK OF PROGRESS
    # --------------------------------------------------

    if contains(
        "weight plateau",
        "not losing weight",
        "weight not changing",
        "not gaining muscle",
        "no progress",
        "stopped progressing",
        "stuck at",
        "not seeing results",
    ):
        return (
            f"Let's investigate your progress, {first_name}. "
            "A short-term weight change doesn't necessarily mean "
            "your plan isn't working. We should review your weight "
            "trend, workout consistency, food logging, sleep and "
            "training progression before changing calorie targets "
            "or workout volume. Avoid making drastic adjustments "
            "based on a single weigh-in.",
            None,
        )

    # --------------------------------------------------
    # 13. MOTIVATION / LOW CONSISTENCY
    # --------------------------------------------------

    if contains(
        "not motivated",
        "lazy",
        "don't feel like training",
        "dont feel like training",
        "feeling unmotivated",
        "want to quit",
        "lost motivation",
        "can't stay consistent",
        "cant stay consistent",
    ):
        return (
            f"You don't need a perfect workout today, {first_name}. "
            "Start small. Even completing a manageable session "
            "or taking a planned recovery day is better than "
            "turning fitness into an all-or-nothing challenge. "
            "Let's focus on one achievable next step.",
            "generate_express_workout",
        )

    # --------------------------------------------------
    # 14. WORKOUT REQUEST / DAILY TRAINING
    # --------------------------------------------------

    if contains(
        "workout",
        "train today",
        "what should i train",
        "gym today",
        "build muscle",
        "muscle gain",
        "fat loss workout",
        "generate workout",
        "today's session",
        "todays session",
        "exercise plan",
    ):
        recovery_note = (
            f" Your best-recovered areas are {fresh_text}."
            if fresh_text
            else " I'll use your configured training preferences."
        )

        caution_note = (
            f" Areas still recovering: {recovering_text}."
            if recovering_text
            else ""
        )

        return (
            f"Let's plan today's session, {first_name}. "
            f"Your goal is {goal} and your fitness level is {level}."
            f"{recovery_note}{caution_note} "
            "I'll use your available equipment, training schedule "
            "and recovery information to prepare an appropriate session.",
            "generate_express_workout",
        )

    # --------------------------------------------------
    # 15. DEFAULT CONTEXTUAL RESPONSE
    # --------------------------------------------------

    return (
        f"Hey {first_name}! Here's your current FitHub snapshot:\n\n"
        f"• Goal: {goal}\n"
        f"• Fitness level: {level}\n"
        f"• Current streak: "
        f"{getattr(user, 'current_streak_days', 0)} days\n"
        f"• GrowCoins: {getattr(user, 'grow_coins', 0)}\n"
        f"• Calories remaining: {calories_left} kcal\n"
        f"• Protein remaining: approximately {protein_gap}g\n"
        f"• Best-recovered muscles: "
        f"{fresh_text or 'Recovery data unavailable'}\n\n"
        "Tell me what's happening today, and I'll help you "
        "adapt your training, nutrition or recovery.",
        None,
    )
