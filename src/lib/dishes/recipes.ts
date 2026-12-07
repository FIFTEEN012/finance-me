import type { DishSource, MealType } from '@/types'

/** One dish as grams of ingredients (ids from ingredients.ts), one serving. */
export interface Recipe {
  id: string
  name: string
  source: DishSource
  meals: MealType[]
  items: [ingredientId: string, grams: number][]
}

const B: MealType[] = ['breakfast']
const LD: MealType[] = ['lunch', 'dinner']
const BLD: MealType[] = ['breakfast', 'lunch', 'dinner']
const S: MealType[] = ['snack']

const bought = (id: string, name: string, meals: MealType[], items: Recipe['items']): Recipe =>
  ({ id: `dish-${id}`, name, source: 'bought', meals, items })
const home = (id: string, name: string, meals: MealType[], items: Recipe['items']): Recipe =>
  ({ id: `dish-${id}`, name, source: 'home', meals, items })

export const RECIPES: Recipe[] = [
  // Bought: breakfast
  bought('jok-pork-egg', 'โจ๊กหมูใส่ไข่', B, [['rice', 150], ['pork-ground', 60], ['egg-boiled', 50], ['soy-sauce', 5], ['oil', 3]]),
  bought('rice-soup-chicken', 'ข้าวต้มไก่', B, [['rice', 180], ['chicken-breast', 80], ['fish-sauce', 8], ['garlic', 3], ['oil', 5]]),
  bought('moo-ping-rice', 'ข้าวเหนียวหมูปิ้ง (เทียบข้าวสวย)', B, [['rice', 200], ['pork-lean', 70], ['pork-belly', 15], ['sugar', 8], ['soy-sauce', 8], ['oyster-sauce', 5]]),
  bought('sandwich-egg', 'แซนด์วิชไข่', B, [['white-bread', 70], ['egg-boiled', 70], ['mayonnaise', 15], ['lettuce', 20]]),
  bought('sandwich-tuna', 'แซนด์วิชทูน่าโฮลวีต', B, [['wheat-bread', 70], ['tuna', 60], ['mayonnaise', 15], ['cucumber', 30]]),
  bought('soymilk-bread', 'น้ำเต้าหู้กับขนมปังโฮลวีต', B, [['soymilk', 300], ['sugar', 12], ['wheat-bread', 60]]),
  bought('rice-tofu-veg-breakfast', 'ข้าวราดผัดเต้าหู้ผัก (เจ)', BLD, [['rice', 180], ['tofu', 100], ['mushroom', 50], ['carrot', 30], ['kailan', 60], ['oil', 10], ['sugar', 3]]),
  bought('mung-bean-rice-soy', 'ถั่วเขียวต้มน้ำตาลกับน้ำเต้าหู้', B, [['mung-beans', 150], ['sugar', 12], ['soymilk', 250]]),

  // Bought: lunch and dinner
  bought('kaphrao-chicken', 'ข้าวกะเพราอกไก่', LD, [['rice', 200], ['chicken-breast', 100], ['basil', 15], ['chili', 5], ['garlic', 5], ['long-bean', 30], ['oil', 12], ['oyster-sauce', 12], ['fish-sauce', 5], ['sugar', 4]]),
  bought('kaphrao-pork-egg', 'ข้าวกะเพราหมูสับไข่ดาว', LD, [['rice', 200], ['pork-ground', 100], ['egg-fried', 50], ['basil', 15], ['chili', 5], ['oil', 15], ['oyster-sauce', 12], ['fish-sauce', 5], ['sugar', 4]]),
  bought('khao-man-gai', 'ข้าวมันไก่', LD, [['rice', 220], ['chicken-thigh', 100], ['oil', 10], ['cucumber', 40], ['soy-sauce', 10], ['sugar', 5], ['garlic', 5]]),
  bought('khao-moo-daeng', 'ข้าวหมูแดง', LD, [['rice', 220], ['pork-lean', 90], ['egg-boiled', 50], ['sugar', 15], ['soy-sauce', 10], ['cucumber', 40], ['oil', 5]]),
  bought('khao-pad-pork', 'ข้าวผัดหมู', LD, [['rice', 250], ['pork-lean', 70], ['egg-fried', 50], ['onion', 30], ['tomato', 30], ['oil', 12], ['soy-sauce', 10]]),
  bought('khao-pad-shrimp', 'ข้าวผัดกุ้ง', LD, [['rice', 250], ['shrimp', 80], ['egg-fried', 50], ['onion', 30], ['oil', 12], ['soy-sauce', 10]]),
  bought('pad-see-ew', 'ผัดซีอิ๊วหมู', LD, [['rice-noodles', 250], ['pork-lean', 80], ['egg-fried', 50], ['kailan', 80], ['oil', 15], ['soy-sauce', 12], ['oyster-sauce', 10], ['sugar', 6]]),
  bought('pad-thai-shrimp', 'ผัดไทยกุ้งสด', LD, [['rice-noodles', 220], ['shrimp', 60], ['egg-fried', 50], ['tofu-fried', 20], ['sprouts', 60], ['peanuts', 15], ['sugar', 15], ['fish-sauce', 10], ['oil', 15]]),
  bought('noodle-soup-pork', 'ก๋วยเตี๋ยวน้ำหมู', BLD, [['rice-noodles', 220], ['pork-lean', 60], ['pork-ground', 30], ['sprouts', 50], ['fish-sauce', 8], ['sugar', 5], ['garlic', 3], ['oil', 4]]),
  bought('noodle-beef', 'ก๋วยเตี๋ยวเนื้อ', LD, [['rice-noodles', 220], ['beef-lean', 90], ['sprouts', 50], ['soy-sauce', 10], ['sugar', 5], ['garlic', 3], ['oil', 4]]),
  bought('bamee-moo-daeng', 'บะหมี่หมูแดง', LD, [['egg-noodles', 180], ['pork-lean', 80], ['kailan', 50], ['sugar', 8], ['soy-sauce', 8], ['oil', 8]]),
  bought('khanom-jeen-green-curry', 'ขนมจีนแกงเขียวหวานไก่', LD, [['rice-noodles', 220], ['chicken-thigh', 70], ['coconut-milk', 80], ['curry-paste', 20], ['eggplant', 50], ['fish-sauce', 8], ['sugar', 5]]),
  bought('rice-green-curry', 'ข้าวราดแกงเขียวหวานไก่', LD, [['rice', 200], ['chicken-thigh', 70], ['coconut-milk', 80], ['curry-paste', 20], ['eggplant', 50], ['fish-sauce', 8], ['sugar', 5]]),
  bought('somtam-grilled-chicken', 'ส้มตำ ไก่ย่าง ข้าว', LD, [['papaya', 120], ['long-bean', 20], ['tomato', 30], ['chili', 5], ['lime', 15], ['fish-sauce', 12], ['sugar', 12], ['peanuts', 10], ['chicken-thigh', 100], ['rice', 150]]),
  bought('larb-pork-rice', 'ข้าวกับลาบหมู', LD, [['pork-ground', 100], ['onion', 20], ['chili', 3], ['lime', 15], ['fish-sauce', 10], ['rice', 180], ['cucumber', 50]]),
  bought('pad-pak-moo-krob', 'ข้าวคะน้าหมูกรอบ', LD, [['rice', 200], ['pork-belly', 70], ['kailan', 100], ['oil', 5], ['oyster-sauce', 12], ['garlic', 5]]),
  bought('fish-rice-soup', 'ข้าวต้มปลา', BLD, [['rice', 200], ['tilapia', 100], ['chinese-cabbage', 50], ['fish-sauce', 10], ['garlic', 3], ['oil', 5]]),
  bought('mackerel-chili-set', 'ข้าวน้ำพริกปลาทูกับผักต้ม', LD, [['rice', 180], ['mackerel', 80], ['curry-paste', 20], ['long-bean', 50], ['cabbage', 60], ['cucumber', 40], ['fish-sauce', 5], ['oil', 5]]),
  bought('pasta-chicken', 'สปาเกตตีผัดอกไก่', LD, [['pasta', 220], ['chicken-breast', 90], ['mushroom', 40], ['garlic', 8], ['chili', 3], ['oil', 14], ['oyster-sauce', 8]]),
  bought('vermicelli-tofu-je', 'ผัดวุ้นเส้นเต้าหู้ (เจ)', LD, [['glass-noodles', 60], ['tofu-fried', 60], ['cabbage', 80], ['carrot', 30], ['mushroom', 40], ['oil', 10], ['sugar', 4]]),
  bought('rice-cashew-tofu', 'ข้าวผัดเม็ดมะม่วงเต้าหู้ (เจ)', LD, [['rice', 180], ['tofu-fried', 60], ['cashews', 20], ['onion', 40], ['carrot', 30], ['oil', 8], ['sugar', 5]]),

  // Home-made: breakfast
  home('oats-banana-milk', 'ข้าวโอ๊ตนมกล้วย', B, [['oats', 50], ['milk-lowfat', 200], ['banana', 100], ['honey', 8]]),
  home('oats-soy-banana', 'ข้าวโอ๊ตนมถั่วเหลืองกล้วย', B, [['oats', 55], ['soymilk', 250], ['banana', 100], ['honey', 8]]),
  home('eggs-toast', 'ไข่ต้ม 2 ฟองกับขนมปังโฮลวีต', B, [['egg-boiled', 100], ['wheat-bread', 70], ['tomato', 60]]),
  home('omelette-rice', 'ข้าวไข่เจียวหมูสับ', BLD, [['rice', 180], ['egg-fried', 100], ['pork-ground', 30], ['oil', 8], ['fish-sauce', 5]]),
  home('yogurt-fruit-oats', 'กรีกโยเกิร์ตผลไม้กับข้าวโอ๊ต', B, [['greek-yogurt', 200], ['oats', 30], ['banana', 80], ['apple', 80], ['honey', 10]]),
  home('pb-banana-toast', 'ขนมปังเนยถั่วกล้วย', B, [['wheat-bread', 70], ['peanut-butter', 25], ['banana', 80]]),
  home('sweet-potato-egg-milk', 'มันหวาน ไข่ต้ม และนม', B, [['sweet-potato', 150], ['egg-boiled', 50], ['milk-lowfat', 200]]),
  home('tofu-rice-porridge', 'ข้าวต้มเต้าหู้เห็ด', B, [['rice', 180], ['tofu', 120], ['mushroom', 50], ['carrot', 30], ['oil', 6], ['sugar', 2]]),
  home('sweet-potato-soy', 'มันหวาน ข้าวโพด และนมถั่วเหลือง', B, [['sweet-potato', 150], ['corn', 80], ['soymilk', 250]]),

  // Home-made: lunch and dinner
  home('breast-broccoli-brown', 'อกไก่ บรอกโคลี ข้าวกล้อง', LD, [['chicken-breast', 120], ['broccoli', 120], ['brown-rice', 180], ['oil', 7], ['soy-sauce', 5]]),
  home('breast-sweet-potato', 'อกไก่กับมันหวานและสลัด', LD, [['chicken-breast', 120], ['sweet-potato', 200], ['lettuce', 80], ['tomato', 60], ['oil', 8], ['lime', 10]]),
  home('stirfry-chicken-veg', 'ข้าวผัดผักรวมอกไก่', LD, [['rice', 180], ['chicken-breast', 90], ['broccoli', 60], ['carrot', 40], ['mushroom', 40], ['oil', 8], ['oyster-sauce', 10]]),
  home('pork-ginger-cabbage', 'ข้าวหมูผัดกะหล่ำ', LD, [['rice', 180], ['pork-lean', 100], ['cabbage', 120], ['garlic', 5], ['oil', 10], ['fish-sauce', 8]]),
  home('pork-soup-tofu', 'แกงจืดเต้าหู้หมูสับกับข้าว', LD, [['rice', 180], ['pork-ground', 60], ['tofu', 80], ['chinese-cabbage', 100], ['soy-sauce', 8], ['garlic', 3]]),
  home('steamed-tilapia', 'ปลานิลนึ่งมะนาวกับข้าว', LD, [['tilapia', 150], ['lime', 20], ['garlic', 8], ['chili', 5], ['fish-sauce', 10], ['sugar', 3], ['chinese-cabbage', 80], ['rice', 180]]),
  home('salmon-brown-rice', 'แซลมอนย่างข้าวกล้อง', LD, [['salmon', 100], ['brown-rice', 160], ['broccoli', 100], ['soy-sauce', 8]]),
  home('tomyum-shrimp-rice', 'ต้มยำกุ้งน้ำใสกับข้าว', LD, [['shrimp', 110], ['mushroom', 80], ['tomato', 60], ['curry-paste', 10], ['lime', 20], ['fish-sauce', 12], ['rice', 200]]),
  home('squid-basil', 'ข้าวผัดกะเพราปลาหมึก', LD, [['rice', 200], ['squid', 120], ['basil', 15], ['chili', 5], ['oil', 12], ['oyster-sauce', 12]]),
  home('tuna-salad-bread', 'สลัดทูน่าไข่กับขนมปังโฮลวีต', LD, [['tuna', 90], ['egg-boiled', 50], ['lettuce', 100], ['tomato', 80], ['cucumber', 60], ['wheat-bread', 70], ['mayonnaise', 15]]),
  home('beef-onion-rice', 'ข้าวเนื้อผัดหอมใหญ่', LD, [['rice', 190], ['beef-lean', 100], ['onion', 80], ['oil', 8], ['soy-sauce', 10], ['sugar', 4]]),
  home('beef-pasta-tomato', 'พาสต้าซอสมะเขือเทศเนื้อสับ', LD, [['pasta', 200], ['beef-ground', 90], ['tomato', 150], ['onion', 50], ['garlic', 5], ['oil', 7]]),
  home('glass-noodle-salad', 'ยำวุ้นเส้นกุ้งหมูสับ', LD, [['glass-noodles', 50], ['shrimp', 60], ['pork-ground', 50], ['onion', 40], ['tomato', 50], ['chili', 5], ['lime', 20], ['fish-sauce', 12], ['sugar', 6]]),
  home('mapo-tofu-pork', 'ข้าวเต้าหู้ผัดหมูสับ', LD, [['rice', 180], ['tofu', 120], ['pork-ground', 50], ['oil', 6], ['oyster-sauce', 10], ['garlic', 5]]),
  home('tofu-mushroom-brown', 'เต้าหู้ผัดเห็ดกับข้าวกล้อง (เจ)', LD, [['brown-rice', 180], ['tofu', 150], ['mushroom', 100], ['broccoli', 80], ['oil', 10], ['sugar', 3]]),
  home('mung-veg-bowl', 'ข้าวกล้อง ถั่วเขียว ผัก (เจ)', LD, [['brown-rice', 160], ['mung-beans', 120], ['broccoli', 80], ['carrot', 40], ['tomato', 60], ['oil', 8], ['lime', 10]]),
  home('veg-curry-tofu', 'แกงกะทิเต้าหู้ผักกับข้าว (เจ ไม่ใส่กะปิ)', LD, [['rice', 180], ['tofu', 100], ['coconut-milk', 60], ['chili', 10], ['eggplant', 60], ['long-bean', 40], ['sugar', 4]]),

  // Snacks
  bought('boiled-egg', 'ไข่ต้ม 2 ฟอง', S, [['egg-boiled', 100]]),
  bought('banana', 'กล้วย 2 ลูก', S, [['banana', 200]]),
  bought('guava', 'ฝรั่ง', S, [['guava', 250]]),
  bought('watermelon', 'แตงโม', S, [['watermelon', 350]]),
  bought('pineapple', 'สับปะรด', S, [['pineapple', 300]]),
  bought('mango', 'มะม่วงสุก', S, [['mango', 250]]),
  bought('apple', 'แอปเปิล 2 ลูก', S, [['apple', 300]]),
  bought('orange', 'ส้ม 3 ลูก', S, [['orange', 300]]),
  bought('low-fat-milk', 'นมพร่องมันเนย', S, [['milk-lowfat', 350]]),
  bought('soymilk', 'นมถั่วเหลืองหวานน้อย', S, [['soymilk', 300], ['sugar', 8]]),
  bought('yogurt', 'โยเกิร์ตไขมันต่ำ', S, [['yogurt', 250]]),
  bought('corn', 'ข้าวโพดต้ม', S, [['corn', 200]]),
  bought('sweet-potato', 'มันหวานต้ม', S, [['sweet-potato', 220]]),
  bought('almonds', 'อัลมอนด์ 1 กำมือ', S, [['almonds', 30]]),
  home('yogurt-banana', 'กรีกโยเกิร์ตกล้วยน้ำผึ้ง', S, [['greek-yogurt', 150], ['banana', 100], ['honey', 10]]),
]
