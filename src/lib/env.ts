import { z } from "zod";

/**
 * Environment validation. The app refuses to start with a bad config
 * instead of failing later in a confusing way.
 */
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20, "anon key looks too short"),
  NEXT_PUBLIC_APP_URL: z.string().url(),
  NEXT_PUBLIC_RAZORPAY_KEY_ID: z.string().optional(),
});

const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20, "service role key looks too short"),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
});

export type PublicEnv = z.infer<typeof publicSchema>;
export type ServerEnv = z.infer<typeof serverSchema>;

export function parsePublicEnv(source: Record<string, string | undefined>): PublicEnv {
  const r = publicSchema.safeParse(source);
  if (!r.success) throw new Error(formatIssues("public", r.error));
  return r.data;
}

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const r = serverSchema.safeParse(source);
  if (!r.success) throw new Error(formatIssues("server", r.error));
  return r.data;
}

function formatIssues(kind: string, err: z.ZodError): string {
  const lines = err.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
  return `Invalid ${kind} environment variables:\n${lines.join("\n")}\nSee .env.example`;
}

// NOTE: Next.js only inlines NEXT_PUBLIC_* when they are written out literally,
// so we list them one by one instead of passing process.env wholesale.
export function getPublicEnv(): PublicEnv {
  return parsePublicEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_RAZORPAY_KEY_ID: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
  });
}

/** Server-only. Never call from client components. */
export function getServerEnv(): ServerEnv {
  return parseServerEnv(process.env);
}
