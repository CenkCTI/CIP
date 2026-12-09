import {frozenPost} from "@/lib/analysis/structured/visual/frozen-http";
export const runtime="nodejs";
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){return frozenPost(request,(await params).id);}
