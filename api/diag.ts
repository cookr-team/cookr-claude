// Temporário: mostra porque é que a app Express não arranca na Vercel.
export default async function handler(_req: any, res: any) {
  try {
    await import("../server");
    res.status(200).json({ ok: true, msg: "server.ts importado sem erro" });
  } catch (e: any) {
    res.status(200).json({
      ok: false,
      name: e?.name || null,
      message: e?.message || String(e),
      code: e?.code || null,
      stack: String(e?.stack || "").split("\n").slice(0, 8),
    });
  }
}
