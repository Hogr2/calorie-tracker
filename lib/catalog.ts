import "server-only";
import type { createServiceClient } from "@/lib/supabase";
import { FOODS } from "@/data/foods";

// ينسخ أكلات data/foods.ts الجديدة إلى Supabase مرة واحدة لكل أكلة.
// أي خطأ هنا غير قاتل: التطبيق يكمل بالأكلات الموجودة في القاعدة.
export async function syncCatalog(
  supabase: ReturnType<typeof createServiceClient>
): Promise<void> {
  const { data: synced, error } = await supabase
    .from("catalog_synced")
    .select("name");
  if (error) return;

  const known = new Set(synced.map((row) => row.name));
  const missing = FOODS.filter((food) => !known.has(food.name));
  if (missing.length === 0) return;

  // حجز الأسماء أولاً: فتحتان متزامنتان لا تضيفان الأكلة مرتين
  const { data: claimed, error: claimError } = await supabase
    .from("catalog_synced")
    .upsert(
      missing.map((food) => ({ name: food.name })),
      { onConflict: "name", ignoreDuplicates: true }
    )
    .select("name");
  if (claimError || claimed.length === 0) return;
  const names = claimed.map((row) => row.name as string);
  const mine = missing.filter((food) => names.includes(food.name));

  try {
    const existing = await supabase.from("foods").select("id, name_ar");
    if (existing.error) throw existing.error;
    const ids = new Map<string, string>(
      existing.data.map((row) => [row.name_ar, row.id])
    );

    const fresh = mine.filter((food) => !ids.has(food.name));
    if (fresh.length > 0) {
      const inserted = await supabase
        .from("foods")
        .insert(
          fresh.map((food) => ({
            name_ar: food.name,
            category: food.category,
            calories_per_100g: food.kcal,
            is_estimate: food.estimate,
          }))
        )
        .select("id, name_ar");
      if (inserted.error) throw inserted.error;
      for (const row of inserted.data) ids.set(row.name_ar, row.id);

      const portions = await supabase.from("portions").insert(
        fresh.map((food) => ({
          food_id: ids.get(food.name),
          label: food.portion,
          grams: food.grams,
        }))
      );
      if (portions.error) console.error("catalog:", portions.error.message);
    }

    await supabase
      .from("catalog_synced")
      .upsert(mine.map((food) => ({ name: food.name, food_id: ids.get(food.name) })));
  } catch (cause) {
    console.error("catalog:", cause);
    // فك الحجز حتى تُعاد المحاولة عند الفتح التالي
    await supabase.from("catalog_synced").delete().in("name", names);
  }
}
