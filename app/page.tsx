import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export default async function Home() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );

  const { data, error } = await supabase.from("foo").select("*");

  if (error) {
    return <pre>Error: {error.message}</pre>;
  }

  return <pre>{JSON.stringify(data, null, 2)}</pre>;
}
