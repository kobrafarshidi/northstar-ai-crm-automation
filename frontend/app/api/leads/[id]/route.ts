import { NextResponse } from 'next/server';
type Context = { params: Promise<{ id: string }> };
async function forward(req: Request, ctx: Context, method: 'GET' | 'PATCH' | 'DELETE') {
  const base = process.env.CRM_API_URL; const key = process.env.CRM_API_KEY;
  if (!base || !key) return NextResponse.json({ detail: 'CRM_API_URL and CRM_API_KEY are not configured' }, { status: 503 });
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ detail: 'Invalid lead ID' }, { status: 400 });
  try {
    const response = await fetch(`${base.replace(/\/$/, '')}/api/leads/${id}`, {
      method, headers: { 'X-API-Key': key, ...(method === 'PATCH' ? { 'Content-Type': 'application/json' } : {}) },
      body: method === 'PATCH' ? await req.text() : undefined, cache: 'no-store',
    });
    const body = await response.text();
    return new NextResponse(body, { status: response.status, headers: { 'Content-Type': response.headers.get('content-type') || 'application/json' } });
  } catch { return NextResponse.json({ detail: 'CRM backend is unavailable' }, { status: 502 }); }
}
export async function GET(req: Request, ctx: Context) { return forward(req, ctx, 'GET'); }
export async function PATCH(req: Request, ctx: Context) { return forward(req, ctx, 'PATCH'); }
export async function DELETE(req: Request, ctx: Context) { return forward(req, ctx, 'DELETE'); }
