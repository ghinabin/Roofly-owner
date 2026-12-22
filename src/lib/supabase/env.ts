// Public connection details for the "roofly" Supabase project.
// Both values are safe to ship to the browser (the database rules protect the data).
// Environment variables override them, e.g. on Vercel or for another project.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://qhvdjwtnmbvzwuhwnmfs.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_m8XOOvFDBJnF4haMhnSrPg_YrLIcfeS";
