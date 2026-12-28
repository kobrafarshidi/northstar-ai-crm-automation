import { NextResponse } from 'next/server';

export async function GET() {
  const base = process.env.CRM_API_URL;
  const key = process.env.CRM_API_KEY;
  if (!base || !key) return NextResponse.json({ detail: 'CRM_API_URL and CRM_API_KEY are not configured' }, { status: 503 });
  try {
    const response = await fetch(`${base.replace(/\/$/, '')}/api/dashboard`, {
      headers: { 'X-API-Key': key }, cache: 'no-store',
    });
    return NextResponse.json(await response.json(), { status: response.status });
  } catch {
    return NextResponse.json({ detail: 'CRM backend is unavailable' }, { status: 502 });
  }
}
