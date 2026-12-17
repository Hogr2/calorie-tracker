import { redirect } from "next/navigation";
import { createServiceClient, hasDatabase } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import Header from "@/app/header";
import DatabaseDown from "@/app/database-down";
import MealsManager, { SavedMealData } from "@/app/meals/meals-manager";

export const dynamic = "force-dynamic";

export default async function MealsPage() {
  await requireAuth();
  if (!hasDatabase()) redirect("/");

  const supabase = createServiceClient();
  const [mealsRes, foodsRes] = await Promise.all([
    supabase
      .from("saved_meals")
      .select(
        "id, name_ar, saved_meal_items(id, food_id, grams, foods(name_ar, calories_per_100g, is_estimate))"
      )
      .order("created_at", { ascending: false }),
    // المنتقي يخفي المؤرشف؛ والحاسبة الحية تحتاج calories_per_100g
    supabase
      .from("foods")
      .select("id, name_ar, category, calories_per_100g, is_estimate")
      .eq("is_archived", false)
      .order("category")
      .order("name_ar"),
  ]);

  const error = mealsRes.error ?? foodsRes.error;
  if (error) {
    console.error("supabase:", error.message);
    return <DatabaseDown />;
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pb-12 pt-4 space-y-6 page-in">
      <Header current="meals" />

      <h1 className="font-bold px-1">وجباتي المحفوظة</h1>

      <MealsManager
        meals={(mealsRes.data ?? []) as unknown as SavedMealData[]}
        foods={foodsRes.data ?? []}
      />
    </main>
  );
}
