# Fridge Dishes: cook from what you have

## Why

The Daily Plan picks Dishes from the app's library and does not know what the user
has at home. The user wants to tell AI what is in the fridge and get dishes that
suit weight loss or exercise.

## What the user gets

- A button on the nutrition page: "มีอะไรในตู้เย็น ทำอะไรดี".
- A dialog: type the ingredients, pick the meal and the aim (ลดน้ำหนัก or
  ออกกำลังกาย; the health profile's goal picks the default).
- Three dishes, each with ingredients in grams, short steps, and estimated
  calories and macros.
- "บันทึกว่ากินแล้ว" on a dish makes one Food Entry on the day being viewed, with undo.

## Decisions

- **Typed input only.** A photo of the fridge can come later.
- **Numbers.** Where an ingredient matches the app's USDA table, the server
  computes its numbers from the table. Otherwise AI's estimate is used, clamped to
  what the grams can hold, and the dish is marked as partly estimated by AI.
- **Avoid list.** The Daily Plan's avoided tags go into the prompt, and the server
  drops any dish whose table ingredients carry one. Ingredients outside the table
  cannot be checked, so the dialog says to check them.
- **Privacy.** The server is sent the typed text, the aim, the meal, a calorie
  figure for that meal and the avoided tags. Nothing else from the profile.
- **Nothing is stored** until the user records a dish.
- **Limit.** 10 requests per user per day.

## Not doing

Pantry stock tracking, saving dishes into "เมนูของฉัน", photo input.
