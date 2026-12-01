# The Coach only arranges library Moves

The Coach (an AI that drafts a Weekly Plan) may only choose Moves from the curated library (ADR-0001) and set their sets, reps and rest; it never invents a Move or writes how to do one. Its numbers are clamped to safe ranges on the server, every plan it drafts opens in the plan editor for the user to review before starting, the medical notice is always shown, and when the Coach is unavailable (signed out, offline, quota used up) the rule-based builder is used instead.

We chose this over letting the AI write free-form workouts because a wrong form instruction can injure someone, AI output can't be tested the way fixed data can, and the library already carries reviewed, sourced instructions. The AI adds value in what to train when and how hard, not in how to move.
