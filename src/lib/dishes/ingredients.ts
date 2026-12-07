// Generated from USDA FoodData Central, SR Legacy (April 2018), public domain.
// Values are per 100 g and copied by script; do not edit them by hand.
import type { DishTag } from '@/types'

export interface Ingredient {
  id: string
  name: string
  fdcId: number
  tags: DishTag[]
  per100g: { kcal: number; proteinG: number; carbsG: number; fatG: number }
}

export const INGREDIENTS: Ingredient[] = [
  // Rice, white, long-grain, regular, unenriched, cooked without salt
  { id: 'rice', name: 'ข้าวสวย', fdcId: 169757, tags: [], per100g: { kcal: 130, proteinG: 2.69, carbsG: 28.17, fatG: 0.28 } },
  // Rice, brown, long-grain, cooked (Includes foods for USDA's Food Distribution Program)
  { id: 'brown-rice', name: 'ข้าวกล้องสุก', fdcId: 169704, tags: [], per100g: { kcal: 123, proteinG: 2.74, carbsG: 25.58, fatG: 0.97 } },
  // Rice noodles, cooked
  { id: 'rice-noodles', name: 'เส้นก๋วยเตี๋ยว/ขนมจีนสุก', fdcId: 168914, tags: [], per100g: { kcal: 108, proteinG: 1.79, carbsG: 24.01, fatG: 0.2 } },
  // Noodles, egg, enriched, cooked
  { id: 'egg-noodles', name: 'บะหมี่สุก', fdcId: 169732, tags: ['egg', 'gluten'], per100g: { kcal: 138, proteinG: 4.54, carbsG: 25.16, fatG: 2.07 } },
  // Noodles, chinese, cellophane or long rice (mung beans), dehydrated
  { id: 'glass-noodles', name: 'วุ้นเส้นแห้ง', fdcId: 174258, tags: [], per100g: { kcal: 351, proteinG: 0.16, carbsG: 86.09, fatG: 0.06 } },
  // Pasta, cooked, unenriched, without added salt
  { id: 'pasta', name: 'พาสต้าสุก', fdcId: 168928, tags: ['gluten'], per100g: { kcal: 158, proteinG: 5.8, carbsG: 30.86, fatG: 0.93 } },
  // Bread, whole-wheat, commercially prepared
  { id: 'wheat-bread', name: 'ขนมปังโฮลวีต', fdcId: 172688, tags: ['gluten', 'dairy'], per100g: { kcal: 252, proteinG: 12.45, carbsG: 42.71, fatG: 3.5 } },
  // Bread, white, commercially prepared (includes soft bread crumbs)
  { id: 'white-bread', name: 'ขนมปังขาว', fdcId: 174924, tags: ['gluten', 'dairy'], per100g: { kcal: 266, proteinG: 8.85, carbsG: 49.42, fatG: 3.33 } },
  // Cereals, oats, regular and quick, not fortified, dry
  { id: 'oats', name: 'ข้าวโอ๊ตแห้ง', fdcId: 173904, tags: ['gluten'], per100g: { kcal: 379, proteinG: 13.15, carbsG: 67.7, fatG: 6.52 } },
  // Sweet potato, cooked, boiled, without skin
  { id: 'sweet-potato', name: 'มันหวานต้ม', fdcId: 168484, tags: [], per100g: { kcal: 76, proteinG: 1.37, carbsG: 17.72, fatG: 0.14 } },
  // Corn, sweet, yellow, cooked, boiled, drained, without salt
  { id: 'corn', name: 'ข้าวโพดต้ม', fdcId: 169999, tags: [], per100g: { kcal: 96, proteinG: 3.41, carbsG: 20.98, fatG: 1.5 } },
  // Chicken, broilers or fryers, breast, meat only, cooked, roasted
  { id: 'chicken-breast', name: 'อกไก่สุก', fdcId: 171477, tags: ['chicken'], per100g: { kcal: 165, proteinG: 31.02, carbsG: 0, fatG: 3.57 } },
  // Chicken, broilers or fryers, thigh, meat and skin, cooked, roasted
  { id: 'chicken-thigh', name: 'สะโพกไก่ติดหนังสุก', fdcId: 173625, tags: ['chicken'], per100g: { kcal: 232, proteinG: 23.26, carbsG: 0, fatG: 14.71 } },
  // Pork, fresh, loin, tenderloin, separable lean only, cooked, roasted
  { id: 'pork-lean', name: 'เนื้อหมูไม่ติดมันสุก', fdcId: 168250, tags: ['pork'], per100g: { kcal: 143, proteinG: 26.17, carbsG: 0, fatG: 3.51 } },
  // Pork, fresh, ground, cooked
  { id: 'pork-ground', name: 'หมูสับสุก', fdcId: 167903, tags: ['pork'], per100g: { kcal: 297, proteinG: 25.69, carbsG: 0, fatG: 20.77 } },
  // Pork, fresh, belly, raw
  { id: 'pork-belly', name: 'หมูสามชั้น', fdcId: 167812, tags: ['pork'], per100g: { kcal: 518, proteinG: 9.34, carbsG: 0, fatG: 53.01 } },
  // Beef, top sirloin, steak, separable lean only, trimmed to 0" fat, all grades, cooked, broiled
  { id: 'beef-lean', name: 'เนื้อวัวไม่ติดมันสุก', fdcId: 168634, tags: ['beef'], per100g: { kcal: 183, proteinG: 30.55, carbsG: 0, fatG: 5.79 } },
  // Beef, ground, 85% lean meat / 15% fat, crumbles, cooked, pan-browned
  { id: 'beef-ground', name: 'เนื้อวัวสับสุก', fdcId: 174034, tags: ['beef'], per100g: { kcal: 256, proteinG: 27.73, carbsG: 0, fatG: 15.3 } },
  // Crustaceans, shrimp, cooked
  { id: 'shrimp', name: 'กุ้งสุก', fdcId: 175180, tags: ['seafood'], per100g: { kcal: 99, proteinG: 23.98, carbsG: 0.2, fatG: 0.28 } },
  // Mollusks, squid, mixed species, raw
  { id: 'squid', name: 'ปลาหมึก', fdcId: 174223, tags: ['seafood'], per100g: { kcal: 92, proteinG: 15.58, carbsG: 3.08, fatG: 1.38 } },
  // Fish, tilapia, cooked, dry heat
  { id: 'tilapia', name: 'ปลานิลสุก', fdcId: 175177, tags: ['seafood'], per100g: { kcal: 128, proteinG: 26.15, carbsG: 0, fatG: 2.65 } },
  // Fish, mackerel, Atlantic, cooked, dry heat
  { id: 'mackerel', name: 'ปลาทูสุก (เทียบปลาแมกเคอเรล)', fdcId: 175120, tags: ['seafood'], per100g: { kcal: 262, proteinG: 23.85, carbsG: 0, fatG: 17.81 } },
  // Fish, salmon, Atlantic, farmed, cooked, dry heat
  { id: 'salmon', name: 'แซลมอนสุก', fdcId: 175168, tags: ['seafood'], per100g: { kcal: 206, proteinG: 22.1, carbsG: 0, fatG: 12.35 } },
  // Fish, tuna, light, canned in water, drained solids (Includes foods for USDA's Food Distribution Program)
  { id: 'tuna', name: 'ทูน่าในน้ำแร่', fdcId: 173709, tags: ['seafood'], per100g: { kcal: 86, proteinG: 19.44, carbsG: 0, fatG: 0.96 } },
  // Egg, whole, cooked, hard-boiled
  { id: 'egg-boiled', name: 'ไข่ต้ม', fdcId: 173424, tags: ['egg'], per100g: { kcal: 155, proteinG: 12.58, carbsG: 1.12, fatG: 10.61 } },
  // Egg, whole, cooked, fried
  { id: 'egg-fried', name: 'ไข่ดาว/ไข่เจียว', fdcId: 173423, tags: ['egg'], per100g: { kcal: 196, proteinG: 13.61, carbsG: 0.83, fatG: 14.84 } },
  // Tofu, raw, firm, prepared with calcium sulfate
  { id: 'tofu', name: 'เต้าหู้แข็ง', fdcId: 172475, tags: [], per100g: { kcal: 144, proteinG: 17.27, carbsG: 2.78, fatG: 8.72 } },
  // Tofu, fried
  { id: 'tofu-fried', name: 'เต้าหู้ทอด', fdcId: 172451, tags: [], per100g: { kcal: 270, proteinG: 18.82, carbsG: 8.86, fatG: 20.18 } },
  // Milk, whole, 3.25% milkfat, with added vitamin D
  { id: 'milk', name: 'นมสดจืด', fdcId: 171265, tags: ['dairy'], per100g: { kcal: 61, proteinG: 3.15, carbsG: 4.8, fatG: 3.25 } },
  // Milk, lowfat, fluid, 1% milkfat, with added vitamin A and vitamin D
  { id: 'milk-lowfat', name: 'นมพร่องมันเนย', fdcId: 170872, tags: ['dairy'], per100g: { kcal: 42, proteinG: 3.37, carbsG: 4.99, fatG: 0.97 } },
  // Soymilk, original and vanilla, unfortified
  { id: 'soymilk', name: 'นมถั่วเหลือง', fdcId: 172446, tags: [], per100g: { kcal: 54, proteinG: 3.27, carbsG: 6.28, fatG: 1.75 } },
  // Yogurt, plain, low fat
  { id: 'yogurt', name: 'โยเกิร์ตไขมันต่ำ', fdcId: 170886, tags: ['dairy'], per100g: { kcal: 63, proteinG: 5.25, carbsG: 7.04, fatG: 1.55 } },
  // Yogurt, Greek, plain, nonfat (Includes foods for USDA's Food Distribution Program)
  { id: 'greek-yogurt', name: 'กรีกโยเกิร์ตไขมัน 0%', fdcId: 170894, tags: ['dairy'], per100g: { kcal: 59, proteinG: 10.19, carbsG: 3.6, fatG: 0.39 } },
  // Broccoli, cooked, boiled, drained, without salt
  { id: 'broccoli', name: 'บรอกโคลี', fdcId: 169967, tags: [], per100g: { kcal: 35, proteinG: 2.38, carbsG: 7.18, fatG: 0.41 } },
  // Broccoli, chinese, cooked
  { id: 'kailan', name: 'คะน้า', fdcId: 169392, tags: [], per100g: { kcal: 22, proteinG: 1.14, carbsG: 3.81, fatG: 0.72 } },
  // Cabbage, cooked, boiled, drained, without salt
  { id: 'cabbage', name: 'กะหล่ำปลี', fdcId: 169976, tags: [], per100g: { kcal: 23, proteinG: 1.27, carbsG: 5.51, fatG: 0.06 } },
  // Cabbage, chinese (pe-tsai), cooked, boiled, drained, without salt
  { id: 'chinese-cabbage', name: 'ผักกาดขาว', fdcId: 169980, tags: [], per100g: { kcal: 14, proteinG: 1.5, carbsG: 2.41, fatG: 0.17 } },
  // Yardlong bean, cooked, boiled, drained, without salt
  { id: 'long-bean', name: 'ถั่วฝักยาว', fdcId: 169223, tags: [], per100g: { kcal: 47, proteinG: 2.53, carbsG: 9.18, fatG: 0.1 } },
  // Carrots, raw
  { id: 'carrot', name: 'แครอต', fdcId: 170393, tags: [], per100g: { kcal: 41, proteinG: 0.93, carbsG: 9.58, fatG: 0.24 } },
  // Cucumber, with peel, raw
  { id: 'cucumber', name: 'แตงกวา', fdcId: 168409, tags: [], per100g: { kcal: 15, proteinG: 0.65, carbsG: 3.63, fatG: 0.11 } },
  // Tomatoes, red, ripe, raw, year round average
  { id: 'tomato', name: 'มะเขือเทศ', fdcId: 170457, tags: [], per100g: { kcal: 18, proteinG: 0.88, carbsG: 3.89, fatG: 0.2 } },
  // Onions, raw
  { id: 'onion', name: 'หอมใหญ่', fdcId: 170000, tags: [], per100g: { kcal: 40, proteinG: 1.1, carbsG: 9.34, fatG: 0.1 } },
  // Mushrooms, white, raw
  { id: 'mushroom', name: 'เห็ด', fdcId: 169251, tags: [], per100g: { kcal: 22, proteinG: 3.09, carbsG: 3.26, fatG: 0.34 } },
  // Basil, fresh
  { id: 'basil', name: 'ใบกะเพรา/โหระพา', fdcId: 172232, tags: [], per100g: { kcal: 23, proteinG: 3.15, carbsG: 2.65, fatG: 0.64 } },
  // Papayas, raw
  { id: 'papaya', name: 'มะละกอ', fdcId: 169926, tags: [], per100g: { kcal: 43, proteinG: 0.47, carbsG: 10.82, fatG: 0.26 } },
  // Eggplant, cooked, boiled, drained, without salt
  { id: 'eggplant', name: 'มะเขือ', fdcId: 169229, tags: [], per100g: { kcal: 35, proteinG: 0.83, carbsG: 8.73, fatG: 0.23 } },
  // Lettuce, green leaf, raw
  { id: 'lettuce', name: 'ผักสลัด', fdcId: 169249, tags: [], per100g: { kcal: 15, proteinG: 1.36, carbsG: 2.87, fatG: 0.15 } },
  // Mung beans, mature seeds, sprouted, raw
  { id: 'sprouts', name: 'ถั่วงอก', fdcId: 169957, tags: [], per100g: { kcal: 30, proteinG: 3.04, carbsG: 5.94, fatG: 0.18 } },
  // Garlic, raw
  { id: 'garlic', name: 'กระเทียม', fdcId: 169230, tags: [], per100g: { kcal: 149, proteinG: 6.36, carbsG: 33.06, fatG: 0.5 } },
  // Peppers, hot chili, red, raw
  { id: 'chili', name: 'พริก', fdcId: 170106, tags: [], per100g: { kcal: 40, proteinG: 1.87, carbsG: 8.81, fatG: 0.44 } },
  // Peppers, hot chili, red, raw
  { id: 'curry-paste', name: 'พริกแกง (ประมาณจากพริกสด อาจมีกะปิ)', fdcId: 170106, tags: ['seafood'], per100g: { kcal: 40, proteinG: 1.87, carbsG: 8.81, fatG: 0.44 } },
  // Lime juice, raw
  { id: 'lime', name: 'น้ำมะนาว', fdcId: 168156, tags: [], per100g: { kcal: 25, proteinG: 0.42, carbsG: 8.42, fatG: 0.07 } },
  // Oil, soybean, salad or cooking
  { id: 'oil', name: 'น้ำมันพืช', fdcId: 171411, tags: [], per100g: { kcal: 884, proteinG: 0, carbsG: 0, fatG: 100 } },
  // Sauce, fish, ready-to-serve
  { id: 'fish-sauce', name: 'น้ำปลา', fdcId: 174531, tags: ['seafood'], per100g: { kcal: 35, proteinG: 5.06, carbsG: 3.64, fatG: 0.01 } },
  // Sauce, oyster, ready-to-serve
  { id: 'oyster-sauce', name: 'ซอสหอยนางรม', fdcId: 174529, tags: ['seafood', 'gluten'], per100g: { kcal: 51, proteinG: 1.35, carbsG: 10.92, fatG: 0.25 } },
  // Soy sauce made from soy and wheat (shoyu)
  { id: 'soy-sauce', name: 'ซีอิ๊ว', fdcId: 174277, tags: ['gluten'], per100g: { kcal: 53, proteinG: 8.14, carbsG: 4.93, fatG: 0.57 } },
  // Sugars, granulated
  { id: 'sugar', name: 'น้ำตาล', fdcId: 169655, tags: [], per100g: { kcal: 387, proteinG: 0, carbsG: 99.98, fatG: 0 } },
  // Nuts, coconut milk, canned (liquid expressed from grated meat and water)
  { id: 'coconut-milk', name: 'กะทิ', fdcId: 170173, tags: [], per100g: { kcal: 197, proteinG: 2.02, carbsG: 2.81, fatG: 21.33 } },
  // Salad dressing, mayonnaise, regular
  { id: 'mayonnaise', name: 'มายองเนส', fdcId: 171009, tags: ['egg'], per100g: { kcal: 680, proteinG: 0.96, carbsG: 0.57, fatG: 74.85 } },
  // Honey
  { id: 'honey', name: 'น้ำผึ้ง', fdcId: 169640, tags: [], per100g: { kcal: 304, proteinG: 0.3, carbsG: 82.4, fatG: 0 } },
  // Peanuts, all types, dry-roasted, without salt
  { id: 'peanuts', name: 'ถั่วลิสงคั่ว', fdcId: 173806, tags: ['nut'], per100g: { kcal: 587, proteinG: 24.35, carbsG: 21.26, fatG: 49.66 } },
  // Peanut Butter, smooth (Includes foods for USDA's Food Distribution Program)
  { id: 'peanut-butter', name: 'เนยถั่ว', fdcId: 174294, tags: ['nut'], per100g: { kcal: 588, proteinG: 21.93, carbsG: 23.98, fatG: 49.54 } },
  // Nuts, cashew nuts, dry roasted, without salt added
  { id: 'cashews', name: 'เม็ดมะม่วงหิมพานต์', fdcId: 170571, tags: ['nut'], per100g: { kcal: 574, proteinG: 15.31, carbsG: 32.69, fatG: 46.35 } },
  // Nuts, almonds, dry roasted, without salt added
  { id: 'almonds', name: 'อัลมอนด์', fdcId: 170158, tags: ['nut'], per100g: { kcal: 598, proteinG: 20.96, carbsG: 21.01, fatG: 52.54 } },
  // Mung beans, mature seeds, cooked, boiled, without salt
  { id: 'mung-beans', name: 'ถั่วเขียวต้ม', fdcId: 174257, tags: [], per100g: { kcal: 105, proteinG: 7.02, carbsG: 19.15, fatG: 0.38 } },
  // Bananas, raw
  { id: 'banana', name: 'กล้วย', fdcId: 173944, tags: [], per100g: { kcal: 89, proteinG: 1.09, carbsG: 22.84, fatG: 0.33 } },
  // Apples, raw, with skin (Includes foods for USDA's Food Distribution Program)
  { id: 'apple', name: 'แอปเปิล', fdcId: 171688, tags: [], per100g: { kcal: 52, proteinG: 0.26, carbsG: 13.81, fatG: 0.17 } },
  // Oranges, raw, all commercial varieties
  { id: 'orange', name: 'ส้ม', fdcId: 169097, tags: [], per100g: { kcal: 47, proteinG: 0.94, carbsG: 11.75, fatG: 0.12 } },
  // Guavas, common, raw
  { id: 'guava', name: 'ฝรั่ง', fdcId: 173044, tags: [], per100g: { kcal: 68, proteinG: 2.55, carbsG: 14.32, fatG: 0.95 } },
  // Watermelon, raw
  { id: 'watermelon', name: 'แตงโม', fdcId: 167765, tags: [], per100g: { kcal: 30, proteinG: 0.61, carbsG: 7.55, fatG: 0.15 } },
  // Pineapple, raw, all varieties
  { id: 'pineapple', name: 'สับปะรด', fdcId: 169124, tags: [], per100g: { kcal: 50, proteinG: 0.54, carbsG: 13.12, fatG: 0.12 } },
  // Mangos, raw
  { id: 'mango', name: 'มะม่วงสุก', fdcId: 169910, tags: [], per100g: { kcal: 60, proteinG: 0.82, carbsG: 14.98, fatG: 0.38 } },
]
