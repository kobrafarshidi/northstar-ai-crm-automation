import { NextResponse } from 'next/server';
type Context = { params: Promise<{ id: string }> };
export async function POST(req: Request, ctx: Context) {
  const base = process.env.CRM_API_URL; const key = process.env.CRM_API_KEY;
  if (!base || !key) return NextResponse.json({ detail: 'CRM_API_URL and CRM_API_KEY are not configured' }, { status: 503 });
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ detail: 'Invalid lead ID' }, { status: 400 });
  try {
    const response = await fetch(`${base.replace(/\/$/, '')}/api/leads/${id}/analysis`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-API-Key': key }, body: await req.text(),
    });
    return NextResponse.json(await response.json(), { status: response.status });
  } catch { return NextResponse.json({ detail: 'CRM backend is unavailable' }, { status: 502 }); }
}
