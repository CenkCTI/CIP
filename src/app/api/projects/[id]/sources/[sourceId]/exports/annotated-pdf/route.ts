import { NextResponse } from "next/server";
import { generateAnnotatedSourcePdf, SourcePdfExportError } from "@/lib/collection/pdf-export";

export const runtime="nodejs";

export async function POST(_request:Request,{params}:{params:Promise<{id:string;sourceId:string}>}){
  const {id,sourceId}=await params;
  try{
    const assetId = new URL(_request.url).searchParams.get("asset") ?? undefined;
    if (assetId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(assetId)) return NextResponse.json({error:"Geçersiz dosya kimliği."},{status:400});
    const result=await generateAnnotatedSourcePdf(id,sourceId,assetId);
    return new NextResponse(result.bytes,{headers:{
      "Content-Type":"application/pdf",
      "Content-Disposition":`attachment; filename="${result.filename}"`,
      "X-CITEM-Export-SHA256":result.sha256,
      "Cache-Control":"private, no-store",
    }});
  }catch(error){
    if(error instanceof SourcePdfExportError)return NextResponse.json({error:error.message},{status:error.status});
    return NextResponse.json({error:"İşaretli PDF çıktısı üretilemedi."},{status:500});
  }
}
