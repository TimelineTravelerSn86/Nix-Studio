import { z } from 'zod';

const envSchema = z.object({
  BACKEND_URL: z.string().url().optional().or(z.literal('')),
  SITE_URL: z.string().url().optional().or(z.literal('')),
});

export type ValidatedEnv = {
  BACKEND_URL: string | undefined;
  SITE_URL: string;
  isMockMode: boolean;
};

let cached: ValidatedEnv | null = null;

export function getServerEnv(): ValidatedEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse({
    BACKEND_URL: process.env.BACKEND_URL || undefined,
    SITE_URL: process.env.SITE_URL || undefined,
  });

  if (!parsed.success) {
    console.warn('[env] Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  }

  const backendUrl =
    parsed.success && parsed.data.BACKEND_URL ? parsed.data.BACKEND_URL : undefined;
  const siteUrl =
    parsed.success && parsed.data.SITE_URL ? parsed.data.SITE_URL : 'http://localhost:3000';

  cached = {
    BACKEND_URL: backendUrl,
    SITE_URL: siteUrl,
    isMockMode: !backendUrl,
  };
  return cached;
}
