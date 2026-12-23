// Diagnóstico: função mínima, sem imports do projeto.
// Se /api/ping responder e /api/health não, o problema está no arranque do server.ts.
export default function handler(_req: any, res: any) {
  res.status(200).json({
    ok: true,
    node: process.version,
    vercel: process.env.VERCEL ? "sim" : "nao",
    temEnv: {
      supabaseUrl: Boolean(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL),
      supabaseAnon: Boolean(process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY),
      serviceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      stripe: Boolean(process.env.STRIPE_SECRET_KEY),
      stripeWebhook: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
      gemini: Boolean(process.env.GEMINI_API_KEY || process.env.API_KEY),
      cron: Boolean(process.env.CRON_SECRET),
    },
  });
}
