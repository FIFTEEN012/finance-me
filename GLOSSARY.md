# Finance Me

A personal finance app that also tracks everyday health (food, water, exercise) and household supplies, so money and wellbeing can be read together.

## Recording money

**Quick Entry** (บันทึกด่วน):
Recording an expense or income by picking a category, typing the amount and saving; the date is today unless changed and the description is the category's name unless a note is added.
_Avoid_: Quick add (ambiguous), Sentence Entry (removed)

**Health Tab** (สุขภาพ & ของใช้):
The third choice of **Quick Entry** beside expense and income, for recording things that are not money (food, water, a **Workout Session**, a **Supply**) and for opening the **Move** library.

## Character

**Character** (ตัวละคร):
The user's one dress-up figure, drawn in 2D and shown wherever the app shows who the user is; chosen on the wardrobe screen.
_Avoid_: Avatar emoji (replaced)

**Wardrobe Item**:
One choosable part of the **Character**, such as a hairstyle, top, hat or bag. Colours are not Wardrobe Items. Special ones are locked until the user reaches a **Level**, and stay unlocked once reached even if **XP** later drops.

## XP and Level

**XP**:
Points worked out from what the user has recorded: each Transaction, each finished savings goal and, up to a daily limit per record date, each **Food Entry**, water entry, **Workout Session** and **Supply**. XP is never spent, and deleting records lowers it.
_Avoid_: Coins, points to spend

**Level**:
The user's rank, which follows from **XP** and starts at 1.

## Food and money

**Food Entry** (รายการอาหาร):
One thing eaten on a day, in a meal, with its calories and optionally protein, carbs and fat.
_Avoid_: Meal log, food log

**Meal** (มื้อ):
The slot a Food Entry belongs to: breakfast, lunch, dinner or snack.

**Food Category** (หมวดอาหาร):
An expense Category marked as food. "อาหาร" is one by default; the user may mark others (e.g. coffee).

**Food Expense** (รายจ่ายอาหาร):
An expense Transaction in a Food Category. One Food Expense may be linked to many Food Entries; a Food Entry is linked to at most one Food Expense, and either can exist without the other.
_Avoid_: Meal cost, food transaction

**Photo Draft** (ร่างจากรูป):
The Food Entries an AI suggests from a photo of food, which the user reviews and edits before any are saved.

## Water

**Water Target** (เป้าน้ำ):
The day's water goal, including the extra added for that day's exercise.

**Water Bottle** (ขวดน้ำ):
The picture of today's Water Target: a full bottle is the whole target.

## Exercise

**Move** (ท่า):
One exercise from the app's own curated library, with its recommended sets, reps or hold time, rest, and how to do it correctly.
_Avoid_: Exercise (ambiguous), pose

**Workout Session** (เซสชันออกกำลังกาย):
One bout of exercise on a day, of one Session Type, with its minutes and calories burned; it may also list the Moves done with their sets and reps. Every logged exercise is a Workout Session.
_Avoid_: Workout log, exercise entry, activity log

**Session Type** (ประเภทการออกกำลังกาย):
The kind of exercise a Workout Session is (running, cycling, strength, HIIT, stretching…), which sets how fast it burns calories.
_Avoid_: Activity

**Workout Plan** (แผนออกกำลังกาย):
The Moves, sets, reps and rest intended for a session, built for the user or by hand; finishing it logs a Workout Session.
_Avoid_: Routine, program

**Weekly Plan** (แผนรายสัปดาห์):
The Workout Plans for the days of the week the user chose to train, one per training day. A user has at most one Weekly Plan at a time; on a training day its Workout Plan is offered for review before starting.
_Avoid_: Program, schedule

**Marathon Plan** (แผนซ้อมวิ่ง):
The running days leading up to **Recent Result** (เวลาล่าสุด):
The 5K or 10K time the user enters; every training pace and the expected finish time come from it.

**Race Day**, built by fixed rules from the distance (10K, half or full), the user's level and the weekdays they run. A user has at most one at a time, separate from the Weekly Plan. A day of it is done when a running Workout Session is recorded that day and missed once it passes without one; the plan is not rearranged.
_Avoid_: Running program, training schedule

**Race Day** (วันแข่ง):
The date the user sets as the end of their Marathon Plan. It is the race itself, not a training day.

**Coach** (โค้ช):
The AI that drafts a Weekly Plan from the user's goal, available days, time, equipment, level and recent Workout Sessions. It only chooses Moves from the library and their sets, reps and rest; it never writes how to do a Move.
_Avoid_: Trainer, assistant

**Plan Builder** (ตัวช่วยจัดชุด):
The rule-based helper that makes a Workout Plan or a Weekly Plan from the user's choices without AI, and stands in whenever the Coach cannot.
_Avoid_: Generator, auto-plan, helper

**Effort Rating** (ความหนัก):
How hard a finished Workout Session felt: easy, right or hard. Optional; the Coach uses it to make the next Weekly Plan harder or easier.
_Avoid_: RPE, difficulty

## Supplies

**Supply** (ของใช้):
One unit of a household product, from the day it was bought or opened until it is finished.

**Product** (สินค้า):
All Supplies sharing a name; its finished Supplies give the usual lifespan.

**Usual Lifespan** (อายุใช้งานปกติ):
The average days a Product's finished Supplies lasted; before any is finished, the user's own expected days stand in for it.

**Remaining** (ที่เหลือ):
How much of a Supply is estimated to be left: days in use against the Usual Lifespan, never below empty.

**Supply Shape** (รูปทรงของใช้):
The physical form a Supply is drawn as (bottle, tube, bag, box, roll, can, sachet), chosen from a fixed list.

**Supply Category** (หมวดของใช้):
An expense Category marked as buying household products. "ของใช้" is one by default; the user may mark others.

**Supply Expense** (รายจ่ายของใช้):
An expense Transaction in a Supply Category. One Supply Expense may be linked to many Supplies; a Supply is linked to at most one Supply Expense, and either can exist without the other.
_Avoid_: Supply purchase, receipt

**Purchase Draft** (ร่างรายการซื้อ):
The rows proposed from a photo of things bought, which the user checks before anything is saved.

**Slip Draft** (ร่างรายการจากสลิป):
The one expense or income proposed from a photo of a transfer slip or receipt, which the user checks before it is saved.

**Remembered Item** (ของที่จำไว้):
The last confirmed unit price, Category and Supply tracking for one product name, used to fill the next Purchase Draft.

## Daily plan

**Dish** (เมนู):
One food in the app's library or added by the user, with its energy and macros. Library numbers are estimates computed from a recipe.
_Avoid_: Menu item

**Fridge Dish** (เมนูจากของที่มี):
A dish AI proposes from ingredients the user typed. It is not a Dish in the library and is not kept; recording it makes a Food Entry.

**Daily Plan** (แผนประจำวัน):
The Dish for each meal of one day, and that day's exercise. A meal counts as eaten when it has a Food Entry.
_Avoid_: Meal plan, diet

## Accounts and devices

**User Data** (ข้อมูลของผู้ใช้):
Everything the user records about their money, health and supplies, plus their own settings. It belongs to the signed-in user and is the same on every device.

**Device Preference** (ค่าของเครื่อง):
A choice that applies only to the device it was made on, such as dashboard layout, onboarding progress or whether supplies show as a list or a grid. It never follows the user to another device.

**Sign-in** (เข้าสู่ระบบ):
Required before anything in the app can be seen or used; there is no trying it out signed out.

**Guest Data** (ข้อมูลก่อนเข้าสู่ระบบ):
User Data left in a browser from before Sign-in was required. It becomes the user's own User Data once, at their first sign-in on that device; no new Guest Data can be recorded.

**Reset** (รีเซ็ตข้อมูล):
Erasing all of a user's User Data on every device, returning categories to their defaults. Device Preferences are kept.
