# Ingredient icons on the Daily Plan

## Why
The user wants people to see clearly what is in a dish. Today a meal row lists
ingredients as one long line of text, and only for home-made dishes.

## Approaches
- **Emoji per ingredient (picked by the user):** no image files, quick. Some
  ingredients have no exact emoji, and the look differs between devices.
- Own drawn icons: exact and consistent, but about 70 drawings to make and check.

## Design
- Every library dish, bought or home-made, lists its ingredients as chips:
  emoji, name, and grams for home-made dishes only.
- Bought dishes are captioned "ส่วนประกอบโดยประมาณ", because a vendor's
  recipe differs.
- The name is always written next to the emoji; the emoji is decoration and
  hidden from screen readers.
- Only emoji up to Emoji 12, so Windows 10 can draw them.
- Own dishes have no ingredient data and show no chips.
- The replacement list under "เปลี่ยน" stays as it is.
