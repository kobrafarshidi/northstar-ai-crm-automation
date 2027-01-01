import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const base = process.env.CRM_API_URL;
  const key = process.env.CRM_API_KEY;
  if (!base || !key) {
    return NextResponse.json({ detail: 'The request service is not configured.' }, { status: 503 });
  }
  try {
    const body = await request.json();
    const idempotencyKey = request.headers.get('Idempotency-Key') || crypto.randomUUID();
    const upstream = await fetch(`${base.replace(/\/$/, '')}/api/leads`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': key,
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({
        full_name: body.full_name,
        email: body.email || null,
        phone: body.phone || null,
        company: body.company || null,
        source: 'website',
        message: body.message,
      }),
      cache: 'no-store',
    });
    const raw = await upstream.text();
    return new NextResponse(raw, {
      status: upstream.status,
      headers: { 'Content-Type': upstream.headers.get('content-type') || 'application/json' },
    });
  } catch {
    return NextResponse.json({ detail: 'Could not submit the request. Please try again.' }, { status: 502 });
  }
}
