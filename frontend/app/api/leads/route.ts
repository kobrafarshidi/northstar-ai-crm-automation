import { NextResponse } from 'next/server';

function configError() {
  if (!process.env.CRM_API_URL || !process.env.CRM_API_KEY) {
    return NextResponse.json({ detail: 'CRM_API_URL and CRM_API_KEY are not configured' }, { status: 503 });
  }
  return null;
}

export async function GET(req: Request) {
  const error = configError(); if (error) return error;
  const url = new URL(req.url);
  try {
    const response = await fetch(`${process.env.CRM_API_URL!.replace(/\/$/, '')}/api/leads${url.search}`, {
      headers: { 'X-API-Key': process.env.CRM_API_KEY! }, cache: 'no-store',
    });
    return NextResponse.json(await response.json(), { status: response.status });
  } catch { return NextResponse.json({ detail: 'CRM backend is unavailable' }, { status: 502 }); }
}

export async function POST(req: Request) {
  const error = configError(); if (error) return error;
  try {
    const response = await fetch(`${process.env.CRM_API_URL!.replace(/\/$/, '')}/api/leads`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-API-Key': process.env.CRM_API_KEY! },
      body: await req.text(),
    });
    return NextResponse.json(await response.json(), { status: response.status });
  } catch { return NextResponse.json({ detail: 'CRM backend is unavailable' }, { status: 502 }); }
}
