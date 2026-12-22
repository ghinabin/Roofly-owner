import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_KEY } from "./env";
import { createDemoClient, isDemo } from "../demo-client";

export function createClient() {
  if (isDemo()) return createDemoClient() as unknown as ReturnType<typeof createBrowserClient>;
  return createBrowserClient(SUPABASE_URL, SUPABASE_KEY);
}
