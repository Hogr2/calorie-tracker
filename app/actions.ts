"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServiceClient } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { FOOD_CATEGORIES } from "@/lib/categories";
import { PROGRESS_STYLES } from "@/lib/settings";

function parseFoodForm(formData: FormData) {
  const name_ar = String(formData.get("name_ar") ?? "").trim();
  const category = String(formData.get("category") ?? "");
  const calories_per_100g = Number(formData.get("calories_per_100g"));
  const is_estimate = formData.get("is_estimate") === "on";
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!name_ar) {
    throw new Error("الاسم مطلوب");
  }
  if (!(FOOD_CATEGORIES as readonly string[]).includes(category)) {
    throw new Error("تصنيف غير معتمد");
  }
  if (!Number.isFinite(calories_per_100g) || calories_per_100g < 0) {
    throw new Error("سعرات غير صالحة");
  }

  return { name_ar, category, calories_per_100g, is_estimate, notes };
}

export async function addEntry(formData: FormData) {
  await requireAuth();

  const foodId = String(formData.get("food_id") ?? "");
  const grams = Number(formData.get("grams"));

  if (!foodId || !Number.isFinite(grams) || grams <= 0) {
    throw new Error("مدخلات غير صالحة");
  }

  const supabase = createServiceClient();

  const { data: food, error: foodError } = await supabase
    .from("foods")
    .select("calories_per_100g")
    .eq("id", foodId)
    .single();

  if (foodError) {
    throw new Error(foodError.message);
  }

  // السعرات تُحسب وتُخزّن وقت الإضافة: السجل التاريخي لا يتغيّر
  // حتى لو صُحّحت سعرات الأكلة في foods لاحقاً
  const calories = Math.round((grams * food.calories_per_100g) / 100);

  const { error } = await supabase
    .from("entries")
    .insert({ food_id: foodId, grams, calories });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/");
}

export async function addFood(formData: FormData) {
  await requireAuth();

  const food = parseFoodForm(formData);

  const supabase = createServiceClient();
  const { error } = await supabase.from("foods").insert(food);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin");
  revalidatePath("/");
}

export async function updateFood(formData: FormData) {
  await requireAuth();

  const id = String(formData.get("id") ?? "");
  if (!id) {
    throw new Error("معرّف غير صالح");
  }

  const food = parseFoodForm(formData);

  // التعديل يمس جدول foods فقط. سجلات entries القديمة لا تتأثر
  // لأن calories مخزّنة فيها وقت الإضافة (انظر CLAUDE.md).
  const supabase = createServiceClient();
  const { error } = await supabase.from("foods").update(food).eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin");
  revalidatePath("/");
}

export async function addPortion(formData: FormData) {
  await requireAuth();

  const food_id = String(formData.get("food_id") ?? "");
  const label = String(formData.get("label") ?? "").trim();
  const grams = Number(formData.get("grams"));

  if (!food_id || !label) {
    throw new Error("مدخلات غير صالحة");
  }
  if (!Number.isFinite(grams) || grams <= 0) {
    throw new Error("جرامات غير صالحة");
  }

  const supabase = createServiceClient();
  const { error } = await supabase
    .from("portions")
    .insert({ food_id, label, grams });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin");
  revalidatePath("/");
}

export async function deletePortion(formData: FormData) {
  await requireAuth();

  const id = String(formData.get("id") ?? "");
  if (!id) {
    throw new Error("معرّف غير صالح");
  }

  const supabase = createServiceClient();
  const { error } = await supabase.from("portions").delete().eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin");
  revalidatePath("/");
}

export async function archiveFood(formData: FormData) {
  await requireAuth();

  const id = String(formData.get("id") ?? "");
  if (!id) {
    throw new Error("معرّف غير صالح");
  }

  const supabase = createServiceClient();
  const { error } = await supabase
    .from("foods")
    .update({ is_archived: true })
    .eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin");
  revalidatePath("/");
  // ?undo= تعرض شريحة «تراجع» الهادئة في /admin
  redirect(`/admin?undo=${id}`);
}

export async function unarchiveFood(formData: FormData) {
  await requireAuth();

  const id = String(formData.get("id") ?? "");
  if (!id) {
    throw new Error("معرّف غير صالح");
  }

  const supabase = createServiceClient();
  const { error } = await supabase
    .from("foods")
    .update({ is_archived: false })
    .eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin");
  revalidatePath("/");
  redirect("/admin");
}

export async function deleteFood(formData: FormData) {
  await requireAuth();

  const id = String(formData.get("id") ?? "");
  if (!id) {
    throw new Error("معرّف غير صالح");
  }

  const supabase = createServiceClient();

  // حماية من جهة الخادم (الواجهة تخفي الزر أصلاً): أكلة مستخدمة في أي
  // وجبة لا تُحذف نهائياً — سجلّها يعتمد عليها. وقاعدة البيانات نفسها
  // ترفض أيضاً عبر ON DELETE RESTRICT كخط دفاع أخير.
  const { data: used, error: usedError } = await supabase
    .from("entries")
    .select("id")
    .eq("food_id", id)
    .limit(1);

  if (usedError) {
    throw new Error(usedError.message);
  }
  if (used && used.length > 0) {
    throw new Error("مستخدمة في وجبات سابقة — تبقى مؤرشفة");
  }

  // حصص الأكلة تُحذف معها تلقائياً (ON DELETE CASCADE) — مقصود
  const { error } = await supabase.from("foods").delete().eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin");
  revalidatePath("/");
}

// يُرجع تلميحاً للعرض عند مدخلات ناقصة، أو null عند النجاح
export async function updateSettings(
  formData: FormData
): Promise<string | null> {
  await requireAuth();

  // الحقلان فارغان = إطفاء النطاق كلياً
  if (!formData.get("daily_min") && !formData.get("daily_max")) {
    const { error } = await createServiceClient()
      .from("settings")
      .delete()
      .eq("id", 1);
    if (error) {
      throw new Error(error.message);
    }
    revalidatePath("/");
    revalidatePath("/admin");
    return null;
  }

  const daily_min = Number(formData.get("daily_min"));
  const daily_max = Number(formData.get("daily_max"));
  const progress_style = String(formData.get("progress_style") ?? "bar");

  if (
    !Number.isFinite(daily_min) ||
    !Number.isFinite(daily_max) ||
    daily_min <= 0 ||
    daily_max < daily_min
  ) {
    return "اكتبي رقمين، والأدنى أصغر من الأعلى";
  }
  if (!(PROGRESS_STYLES as readonly string[]).includes(progress_style)) {
    throw new Error("شكل مؤشر غير معتمد");
  }

  const supabase = createServiceClient();
  // upsert لا update: يصلح نفسه لو كان صف الإعدادات مفقوداً لأي سبب
  const { error } = await supabase
    .from("settings")
    .upsert({ id: 1, daily_min, daily_max, progress_style });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/");
  revalidatePath("/admin");
  return null;
}

// التحقق المشترك لوجبة محفوظة (إنشاء وتعديل — نسختان ستنجرفان).
// يتحقق من كل شيء قبل أي كتابة، ويعيد المدخلات النظيفة.
async function parseSavedMealForm(
  supabase: ReturnType<typeof createServiceClient>,
  formData: FormData
): Promise<{ name_ar: string; items: { food_id: string; grams: number }[] }> {
  const name_ar = String(formData.get("name_ar") ?? "").trim();
  // حقول متكررة متوازية، تُقرن بالموضع — يجب أن يتطابق طولاهما
  const foodIds = formData.getAll("food_id").map(String);
  const gramsList = formData.getAll("grams").map(Number);

  if (!name_ar) {
    throw new Error("سمّي الوجبة أولاً");
  }
  if (foodIds.length === 0) {
    throw new Error("أضيفي مكوّناً واحداً على الأقل");
  }
  if (foodIds.length !== gramsList.length) {
    throw new Error("مكوّنات غير متطابقة — أعيدي المحاولة");
  }
  if (foodIds.some((id) => !id)) {
    throw new Error("اختاري أكلة لكل مكوّن");
  }
  if (gramsList.some((g) => !Number.isFinite(g) || g <= 0)) {
    throw new Error("جرامات غير صالحة");
  }

  // كل المعرّفات يجب أن تكون أكلات حقيقية في القاعدة
  const uniqueIds = [...new Set(foodIds)];
  const { data: found, error: foodsError } = await supabase
    .from("foods")
    .select("id")
    .in("id", uniqueIds);
  if (foodsError) {
    throw new Error(foodsError.message);
  }
  if ((found ?? []).length !== uniqueIds.length) {
    throw new Error("أكلة غير موجودة");
  }

  return {
    name_ar,
    items: foodIds.map((food_id, i) => ({ food_id, grams: gramsList[i] })),
  };
}

export async function addSavedMeal(formData: FormData) {
  await requireAuth();

  const supabase = createServiceClient();
  const { name_ar, items: parsedItems } = await parseSavedMealForm(
    supabase,
    formData
  );

  const { data: meal, error: mealError } = await supabase
    .from("saved_meals")
    .insert({ name_ar })
    .select("id")
    .single();
  if (mealError) {
    throw new Error(mealError.message);
  }

  const items = parsedItems.map((item) => ({
    saved_meal_id: meal.id,
    ...item,
  }));
  const { error: itemsError } = await supabase
    .from("saved_meal_items")
    .insert(items);
  if (itemsError) {
    // لا معاملات في عميل JS: ننظّف الصف الأب يدوياً حتى لا تبقى وجبة فارغة
    await supabase.from("saved_meals").delete().eq("id", meal.id);
    throw new Error(itemsError.message);
  }

  revalidatePath("/");
  revalidatePath("/meals");
}

export async function updateSavedMeal(formData: FormData) {
  await requireAuth();

  const id = String(formData.get("id") ?? "");
  if (!id) {
    throw new Error("معرّف غير صالح");
  }

  const supabase = createServiceClient();
  // 1) التحقق الكامل قبل لمس القاعدة — نفس مسار الإنشاء حرفياً
  const { name_ar, items } = await parseSavedMealForm(supabase, formData);

  // تعديل الوجبة لا يمس entries المسجّلة إطلاقاً (CLAUDE.md §3.1):
  // التسجيلات صفوف مستقلة توسّعت وقت التسجيل ولم تُشِر للوجبة يوماً.
  // الاستراتيجية: استبدال المكوّنات جملةً — لا مقارنة فروقات.

  // 2) نسخة الذاكرة من المكوّنات الحالية — عدّة التراجع اليدوي
  const { data: oldItems, error: oldError } = await supabase
    .from("saved_meal_items")
    .select("food_id, grams")
    .eq("saved_meal_id", id);
  if (oldError) {
    throw new Error(oldError.message);
  }

  // 3) الاسم
  const { error: nameError } = await supabase
    .from("saved_meals")
    .update({ name_ar })
    .eq("id", id);
  if (nameError) {
    throw new Error(nameError.message);
  }

  // 4) حذف المكوّنات الحالية
  const { error: deleteError } = await supabase
    .from("saved_meal_items")
    .delete()
    .eq("saved_meal_id", id);
  if (deleteError) {
    throw new Error(deleteError.message);
  }

  // 5) إدراج الجديدة دفعة واحدة
  const { error: insertError } = await supabase
    .from("saved_meal_items")
    .insert(items.map((item) => ({ saved_meal_id: id, ...item })));
  if (insertError) {
    // 6) لا معاملات في عميل JS: نعيد نسخة الذاكرة حتى لا تبقى وجبة فارغة
    if (oldItems && oldItems.length > 0) {
      await supabase
        .from("saved_meal_items")
        .insert(oldItems.map((item) => ({ saved_meal_id: id, ...item })));
    }
    throw new Error(insertError.message);
  }

  revalidatePath("/meals");
  revalidatePath("/");
}

export async function logSavedMeal(formData: FormData) {
  await requireAuth();

  const id = String(formData.get("saved_meal_id") ?? "");
  if (!id) {
    throw new Error("معرّف غير صالح");
  }

  const supabase = createServiceClient();
  const { data, error: itemsError } = await supabase
    .from("saved_meal_items")
    .select("food_id, grams, foods(calories_per_100g)")
    .eq("saved_meal_id", id);
  if (itemsError) {
    throw new Error(itemsError.message);
  }
  const items = (data ?? []) as unknown as {
    food_id: string;
    grams: number;
    foods: { calories_per_100g: number } | null;
  }[];
  if (items.length === 0) {
    throw new Error("الوجبة فارغة");
  }
  if (items.some((item) => !item.foods)) {
    throw new Error("مكوّن ناقص في الوجبة");
  }

  // نفس قاعدة التجميد في addEntry (CLAUDE.md §3.1): تُحسب السعرات من قيم
  // foods الحالية وتُخزَّن — أي تصحيح لاحق لا يعيد كتابة هذه الصفوف.
  // صف entries لكل مكوّن، وeaten_at الافتراضي now() موحّد عبر الإدراج
  // الواحد فتتجمع الصفوف معاً في عرض اليوم.
  const rows = items.map((item) => ({
    food_id: item.food_id,
    grams: item.grams,
    calories: Math.round((item.grams * item.foods!.calories_per_100g) / 100),
  }));
  const { error } = await supabase.from("entries").insert(rows);
  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/");
}

export async function deleteSavedMeal(formData: FormData) {
  await requireAuth();

  const id = String(formData.get("id") ?? "");
  if (!id) {
    throw new Error("معرّف غير صالح");
  }

  // حذف الوجبة يسحب مكوّناتها معه (ON DELETE CASCADE). سجلات entries
  // المسجّلة سابقاً لا تتأثر — لم تُشِر للوجبة يوماً.
  const supabase = createServiceClient();
  const { error } = await supabase.from("saved_meals").delete().eq("id", id);
  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/");
  revalidatePath("/meals");
}

export async function deleteEntry(formData: FormData) {
  await requireAuth();

  const id = String(formData.get("id") ?? "");

  if (!id) {
    throw new Error("معرّف غير صالح");
  }

  const supabase = createServiceClient();

  const { error } = await supabase.from("entries").delete().eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/");
}

// نقل ما سُجّل على الجوال أثناء توقف القاعدة. المعرّف يولَّد في الجوال،
// فتكرار الإرسال لا يكرّر الوجبة. يُرجع ما حُفظ فعلاً ليُمسح من الجوال.
export async function syncOfflineEntries(input: unknown): Promise<string[]> {
  await requireAuth();

  const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const items = (Array.isArray(input) ? input : []).slice(0, 500).filter(
    (item): item is { id: string; food: string; grams: number; eatenAt: string } =>
      typeof item?.id === "string" &&
      uuid.test(item.id) &&
      typeof item.food === "string" &&
      Number.isFinite(item.grams) &&
      item.grams > 0 &&
      typeof item.eatenAt === "string" &&
      new Date(item.eatenAt).getTime() <= Date.now() + 60_000
  );
  if (items.length === 0) return [];

  const supabase = createServiceClient();
  const [foodsRes, catalogRes] = await Promise.all([
    supabase.from("foods").select("id, name_ar, calories_per_100g"),
    supabase.from("catalog_synced").select("name, food_id"),
  ]);
  if (foodsRes.error || catalogRes.error) return [];

  const byId = new Map(foodsRes.data.map((f) => [f.id, f]));
  const byName = new Map(foodsRes.data.map((f) => [f.name_ar, f]));
  const catalog = new Map(catalogRes.data.map((c) => [c.name, c.food_id]));

  const rows = items.flatMap((item) => {
    // عبر الكتالوج أولاً: الأكلة قد يكون اسمها تغيّر في القاعدة
    const food = byId.get(catalog.get(item.food)) ?? byName.get(item.food);
    if (!food) return [];
    return {
      id: item.id,
      food_id: food.id,
      grams: item.grams,
      calories: Math.round((item.grams * food.calories_per_100g) / 100),
      eaten_at: new Date(item.eatenAt).toISOString(),
    };
  });
  if (rows.length === 0) return [];

  const { error } = await supabase
    .from("entries")
    .upsert(rows, { onConflict: "id", ignoreDuplicates: true });
  if (error) return [];

  revalidatePath("/");
  return rows.map((row) => row.id);
}
