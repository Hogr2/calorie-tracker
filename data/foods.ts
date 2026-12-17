import type { FOOD_CATEGORIES } from "@/lib/categories";

// ملف الأكلات: لإضافة أكلة، انسخ سطراً وعدّله واحفظ الملف على GitHub.
//
//   name     اسم الأكلة (لا تكرّر اسماً موجوداً)
//   category تصنيف من القائمة في lib/categories.ts حرفياً
//   kcal     السعرات لكل 100 جرام
//   estimate true إذا الرقم تقديري (أكل بيت أو طبق مركّب)
//   portion  اسم الحصة الجاهزة، و grams وزنها بالجرام
//
// الأكلة الجديدة تُنسخ إلى Supabase تلقائياً عند أول فتح للتطبيق.
// تعديل سطر قديم لا يغيّر أكلة منسوخة: عدّلها من صفحة «أكلاتي».
export type CatalogFood = {
  name: string;
  category: (typeof FOOD_CATEGORIES)[number];
  kcal: number;
  estimate: boolean;
  portion: string;
  grams: number;
};

export const FOODS: CatalogFood[] = [
  { name: "رز أبيض مطبوخ", category: "نشويات", kcal: 130, estimate: false, portion: "صحن متوسط", grams: 250 },
  { name: "صدر دجاج مشوي", category: "لحوم", kcal: 165, estimate: false, portion: "صدر واحد", grams: 150 },
  { name: "تمر (خلاص/سكري)", category: "سناكس", kcal: 282, estimate: false, portion: "حبة", grams: 10 },
  { name: "قهوة سعودية", category: "مشروبات", kcal: 2, estimate: false, portion: "فنجال", grams: 30 },
  { name: "كبسة دجاج", category: "أطباق رئيسية", kcal: 165, estimate: true, portion: "صحن متوسط", grams: 350 },
  { name: "مرسة", category: "حلويات", kcal: 280, estimate: true, portion: "طبق صغير", grams: 150 },
  { name: "مغش لحم", category: "أطباق رئيسية", kcal: 140, estimate: true, portion: "صحن فردي", grams: 300 },
  { name: "محشوش", category: "لحوم", kcal: 350, estimate: true, portion: "صحن صغير", grams: 150 },
  { name: "خبز خمير", category: "مخبوزات", kcal: 230, estimate: true, portion: "رغيف", grams: 90 },
  { name: "لحوح", category: "مخبوزات", kcal: 180, estimate: true, portion: "قرص", grams: 60 },
  { name: "سمك مكشن", category: "بحريات", kcal: 120, estimate: true, portion: "سمكة متوسطة", grams: 250 },
  { name: "خبز عربي أبيض", category: "مخبوزات", kcal: 275, estimate: false, portion: "رغيف", grams: 60 },
  { name: "خبز بر", category: "مخبوزات", kcal: 250, estimate: false, portion: "رغيف", grams: 60 },
  { name: "توست أبيض", category: "مخبوزات", kcal: 265, estimate: false, portion: "شريحة", grams: 28 },
  { name: "كرواسون سادة", category: "مخبوزات", kcal: 406, estimate: false, portion: "حبة", grams: 60 },
  { name: "معكرونة مسلوقة", category: "نشويات", kcal: 158, estimate: false, portion: "صحن متوسط", grams: 200 },
  { name: "بطاطس مسلوقة", category: "نشويات", kcal: 87, estimate: false, portion: "حبة متوسطة", grams: 150 },
  { name: "بطاطس مقلية", category: "نشويات", kcal: 312, estimate: false, portion: "صحن صغير", grams: 110 },
  { name: "شوفان جاف", category: "نشويات", kcal: 380, estimate: false, portion: "نص كوب", grams: 40 },
  { name: "لحم بقر مفروم مطبوخ", category: "لحوم", kcal: 250, estimate: false, portion: "حصة", grams: 100 },
  { name: "كباب لحم", category: "لحوم", kcal: 240, estimate: true, portion: "سيخ", grams: 80 },
  { name: "شيش طاووق", category: "لحوم", kcal: 160, estimate: true, portion: "سيخ", grams: 100 },
  { name: "تونة معلبة بالماء", category: "معلّبات", kcal: 116, estimate: false, portion: "علبة مصفّاة", grams: 120 },
  { name: "سلمون مشوي", category: "بحريات", kcal: 206, estimate: false, portion: "قطعة", grams: 150 },
  { name: "روبيان مسلوق", category: "بحريات", kcal: 99, estimate: false, portion: "حصة", grams: 100 },
  { name: "برياني دجاج", category: "أطباق رئيسية", kcal: 170, estimate: true, portion: "صحن متوسط", grams: 350 },
  { name: "مندي دجاج", category: "أطباق رئيسية", kcal: 175, estimate: true, portion: "صحن متوسط", grams: 350 },
  { name: "جريش", category: "أطباق رئيسية", kcal: 120, estimate: true, portion: "صحن متوسط", grams: 250 },
  { name: "سليق", category: "أطباق رئيسية", kcal: 145, estimate: true, portion: "صحن متوسط", grams: 300 },
  { name: "شاورما دجاج", category: "أطباق رئيسية", kcal: 220, estimate: true, portion: "سندويتش", grams: 200 },
  { name: "برجر لحم", category: "أطباق رئيسية", kcal: 255, estimate: true, portion: "حبة", grams: 200 },
  { name: "بيتزا جبن", category: "أطباق رئيسية", kcal: 266, estimate: true, portion: "شريحة", grams: 107 },
  { name: "فول مدمس", category: "معلّبات", kcal: 110, estimate: true, portion: "صحن صغير", grams: 200 },
  { name: "حمص بطحينة", category: "معلّبات", kcal: 170, estimate: true, portion: "ملعقتان كبيرتان", grams: 30 },
  { name: "سمبوسة لحم مقلية", category: "سناكس", kcal: 300, estimate: true, portion: "حبة", grams: 40 },
  { name: "شيبس بطاطس", category: "سناكس", kcal: 536, estimate: false, portion: "كيس صغير", grams: 25 },
  { name: "لوز", category: "سناكس", kcal: 579, estimate: false, portion: "حفنة", grams: 28 },
  { name: "فشار سادة", category: "سناكس", kcal: 387, estimate: false, portion: "كوبان", grams: 16 },
  { name: "كنافة بالجبن", category: "حلويات", kcal: 350, estimate: true, portion: "قطعة", grams: 120 },
  { name: "لقيمات", category: "حلويات", kcal: 350, estimate: true, portion: "حبة", grams: 15 },
  { name: "شوكولاتة بالحليب", category: "حلويات", kcal: 535, estimate: false, portion: "لوح صغير", grams: 40 },
  { name: "آيسكريم فانيلا", category: "حلويات", kcal: 207, estimate: false, portion: "كرتان", grams: 130 },
  { name: "كيك شوكولاتة", category: "حلويات", kcal: 370, estimate: true, portion: "قطعة", grams: 80 },
  { name: "شاي بالحليب والسكر", category: "مشروبات", kcal: 45, estimate: true, portion: "كوب", grams: 200 },
  { name: "لاتيه بدون سكر", category: "مشروبات", kcal: 55, estimate: true, portion: "كوب وسط", grams: 350 },
  { name: "عصير برتقال", category: "مشروبات", kcal: 45, estimate: false, portion: "كوب", grams: 250 },
  { name: "مشروب غازي", category: "مشروبات", kcal: 42, estimate: false, portion: "علبة", grams: 330 },
  { name: "تفاح", category: "فواكه", kcal: 52, estimate: false, portion: "حبة متوسطة", grams: 180 },
  { name: "موز", category: "فواكه", kcal: 89, estimate: false, portion: "حبة متوسطة", grams: 118 },
  { name: "برتقال", category: "فواكه", kcal: 47, estimate: false, portion: "حبة متوسطة", grams: 130 },
  { name: "بطيخ", category: "فواكه", kcal: 30, estimate: false, portion: "شريحة كبيرة", grams: 280 },
  { name: "فراولة", category: "فواكه", kcal: 32, estimate: false, portion: "كوب", grams: 150 },
  { name: "خيار", category: "خضار", kcal: 15, estimate: false, portion: "حبة", grams: 100 },
  { name: "طماطم", category: "خضار", kcal: 18, estimate: false, portion: "حبة متوسطة", grams: 120 },
  { name: "سلطة خضراء بدون زيت", category: "خضار", kcal: 20, estimate: true, portion: "صحن", grams: 150 },
  { name: "بيض مسلوق", category: "ألبان وبيض", kcal: 155, estimate: false, portion: "حبة", grams: 50 },
  { name: "زبادي كامل الدسم", category: "ألبان وبيض", kcal: 61, estimate: false, portion: "علبة", grams: 170 },
  { name: "لبنة", category: "ألبان وبيض", kcal: 170, estimate: true, portion: "ملعقتان كبيرتان", grams: 30 },
  { name: "جبن شيدر", category: "ألبان وبيض", kcal: 403, estimate: false, portion: "شريحة", grams: 20 },
  { name: "حليب كامل الدسم", category: "ألبان وبيض", kcal: 61, estimate: false, portion: "كوب", grams: 240 },
];
