import { NextResponse } from 'next/server';

type RouteContext = { params: Promise<{ path: string[] }> };

async function proxy(request: Request, context: RouteContext) {
  const base = process.env.CRM_API_URL;
  const apiKey = process.env.CRM_API_KEY;
  if (!base || !apiKey) {
    return NextResponse.json({ detail: 'CRM_API_URL and CRM_API_KEY must be configured in the frontend deployment environment' }, { status: 503 });
  }

  const { path } = await context.params;
  const safePath = path.map((part) => encodeURIComponent(part)).join('/');
  const incoming = new URL(request.url);
  const target = `${base.replace(/\/$/, '')}/api/${safePath}${incoming.search}`;
  const method = request.method.toUpperCase();
  const headers = new Headers({ 'X-API-Key': apiKey });
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  const idempotencyKey = request.headers.get('Idempotency-Key');
  if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey);

  try {
    const upstream = await fetch(target, {
      method,
      headers,
      body: method === 'GET' || method === 'HEAD' || method === 'DELETE' ? undefined : await request.text(),
      cache: 'no-store',
    });
    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: { 'Content-Type': upstream.headers.get('content-type') || 'application/json' },
    });
  } catch {
    return NextResponse.json({ detail: 'CRM backend is unavailable. Confirm Docker and FastAPI are running.' }, { status: 502 });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
