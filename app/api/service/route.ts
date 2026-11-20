import {NextRequest,NextResponse} from 'next/server';
// The service speaks private stdio; there is no Python network endpoint.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const {Bridge}=require('../../../desktop/bridge.cjs');
export const runtime='nodejs';
const state=globalThis as typeof globalThis & {chessBridge?:InstanceType<typeof Bridge>};
export async function POST(req:NextRequest){
 const host=req.headers.get('host')||'';
 const hostname=host.startsWith('[')?host.split(']')[0]+']':host.split(':')[0];
 if(!['localhost','127.0.0.1','[::1]'].includes(hostname))return NextResponse.json({error:'Loopback requests only.'},{status:403});
 const origin=req.headers.get('origin');
 if(origin&&new URL(origin).host!==req.headers.get('host'))return NextResponse.json({error:'Cross-origin requests are denied.'},{status:403});
 if(!req.headers.get('content-type')?.startsWith('application/json'))return NextResponse.json({error:'JSON required.'},{status:415});
 if(Number(req.headers.get('content-length')||0)>25000000)return NextResponse.json({error:'Request too large.'},{status:413});
 try{const {method,params}=await req.json();state.chessBridge??=new Bridge();const result=await state.chessBridge!.request(method,params);return NextResponse.json({result});}
 catch(error){return NextResponse.json({error:(error as Error).message},{status:503});}
}
