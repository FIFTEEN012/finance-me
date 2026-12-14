/**
 * What's new in the app, shown to users in Thai. For a change they can see, add
 * an entry at the top. `id` is the release date; a second entry on the same day
 * gets a suffix ('2026-12-07.2'). Ids are compared as text to tell what is new.
 */
export interface AppUpdate {
  id: string
  date: string
  title: string
  items: string[]
}

export const UPDATES: AppUpdate[] = [
  {
    id: '2026-12-14',
    date: '2026-12-14',
    title: 'บอกของในตู้เย็น ให้ AI คิดเมนูให้',
    items: [
      'หน้าแคลอรี่ กด “มีอะไรในตู้เย็น ทำอะไรดี” พิมพ์ของที่มี เลือกลดน้ำหนักหรือออกกำลังกาย ได้ 3 เมนูพร้อมวิธีทำและแคลอรีโดยประมาณ',
    ],
  },
  {
    id: '2026-12-08',
    date: '2026-12-08',
    title: 'แผนซ้อมวิ่งบอก pace และวิธีซ้อมแล้ว',
    items: [
      'ใส่เวลา 5K หรือ 10K ล่าสุด เพื่อดู pace ที่ควรซ้อม เวลาของแต่ละวัน และเวลาเข้าเส้นชัยที่คาด',
      'มีวัน Tempo และ Interval พร้อมขั้นตอนอุ่นเครื่อง ช่วงหลัก คูลดาวน์ (แผนเดิมต้องกด “จัดแผนใหม่”)',
    ],
  },
  {
    id: '2026-12-07.4',
    date: '2026-12-07',
    title: 'ถ่ายสลิปหรือใบเสร็จ แล้วบันทึกรายรับรายจ่ายได้เลย',
    items: [
      'กดปุ่มบวก เลือก “ถ่ายสลิป/ใบเสร็จ” แอปอ่านยอด วันที่ และชื่อร้านหรือคู่โอนให้ ตรวจแก้ได้ก่อนบันทึก',
    ],
  },
  {
    id: '2026-12-07.3',
    date: '2026-12-07',
    title: 'รู้ว่าก่อนวิ่งควรกินอะไร',
    items: [
      'วันที่มีนัดวิ่งตามแผนมาราธอน หน้าแผนประจำวันแนะนำของกินก่อนวิ่งตามประเภทและระยะ',
    ],
  },
  {
    id: '2026-12-07.2',
    date: '2026-12-07',
    title: 'เห็นวัตถุดิบของแต่ละเมนูชัดขึ้น',
    items: [
      'การ์ดมื้อในแผนประจำวันแสดงวัตถุดิบพร้อมไอคอน เมนูทำเองบอกจำนวนกรัม ส่วนเมนูซื้อเป็นส่วนประกอบโดยประมาณ',
    ],
  },
  {
    id: '2026-12-07',
    date: '2026-12-07',
    title: 'แผนประจำวัน ถ่ายของที่ซื้อ และแผนซ้อมวิ่ง',
    items: [
      'หน้าใหม่ "แผนประจำวัน" แนะนำเมนูแต่ละมื้อและการออกกำลังของวันนั้น',
      '"ถ่ายของที่ซื้อ" ในบันทึกด่วน อ่านรูปเป็นร่างรายการให้ตรวจก่อนบันทึก',
      'สร้างแผนซ้อมวิ่ง 10K ฮาล์ฟ หรือฟูลมาราธอน ได้ที่หน้าท่าออกกำลังกาย',
    ],
  },
]

/** Whether the newest of `updates` (newest first) is newer than the one last seen. */
export function hasUnseen(updates: AppUpdate[], seenId: string | null): boolean {
  const latest = updates[0]
  return !!latest && (seenId === null || latest.id > seenId)
}
