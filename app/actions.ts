"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServiceClient } from "@/lib/supabase";
import { logout, requireAuth } from "@/lib/auth";
import { FOOD_CATEGORIES } from "@/lib/categories";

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

// حذف الكوكي بدون جلسة صالحة لا يضر أحداً، لذا لا يحتاج requireAuth
export async function logoutAction() {
  await logout();
  redirect("/login");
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
