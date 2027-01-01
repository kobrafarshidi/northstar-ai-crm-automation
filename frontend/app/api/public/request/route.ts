
import { NextResponse } from 'next/server';
export async function POST(request:Request){
 const base=process.env.CRM_API_URL; const apiKey=process.env.CRM_API_KEY;
 if(!base||!apiKey)return NextResponse.json({detail:'CRM_API_URL and CRM_API_KEY are not configured.'},{status:503});
 let body:any; try{body=await request.json();}catch{return NextResponse.json({detail:'Invalid JSON body.'},{status:400});}
 // Honeypot field: bots fill this hidden field; silently accept without creating a lead.
 if(typeof body.website==='string'&&body.website.trim())return NextResponse.json({accepted:true},{status:202});
 const full_name=String(body.full_name||'').trim(); const message=String(body.message||'').trim(); const email=String(body.email||'').trim();
 if(full_name.length<2||!message)return NextResponse.json({detail:'Name and message are required.'},{status:422});
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return NextResponse.json({detail:'Please enter a valid email address.'},{status:422});
 try{const upstream=await fetch(`${base.replace(/\/$/,'')}/api/leads`,{method:'POST',headers:{'Content-Type':'application/json','X-API-Key':apiKey,'Idempotency-Key':`web-${crypto.randomUUID()}`},body:JSON.stringify({full_name,email:email||null,phone:String(body.phone||'').trim()||null,company:String(body.company||'').trim()||null,source:'website',message}),cache:'no-store'});const text=await upstream.text();return new NextResponse(text,{status:upstream.status,headers:{'Content-Type':upstream.headers.get('content-type')||'application/json'}});}catch{return NextResponse.json({detail:'CRM backend is unavailable.'},{status:502});}
}
