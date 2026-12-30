import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { parseUploadedFile } from "@/lib/file-parser";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(
  request: Request,
  context: { params: Promise<{ docId: string }> }
) {
  try {
    const { docId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: doc } = await supabase
      .from("faq_docs")
      .select("id")
      .eq("id", docId)
      .eq("owner_id", user.id)
      .maybeSingle();

    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: "File exceeds 10 MB limit" }, { status: 400 });
    }

    const extractedText = await parseUploadedFile(file);
    if (!extractedText.trim()) {
      return NextResponse.json(
        { error: "Could not extract readable text from this file." },
        { status: 400 }
      );
    }

    const { data: source, error } = await supabase
      .from("source_materials")
      .insert({
        doc_id: docId,
        type: "file",
        title: file.name,
        extracted_text: extractedText,
        crawl_meta_json: {
          fileSize: file.size,
          mimeType: file.type,
          charCount: extractedText.length,
        },
        selected: true,
        status: "ready",
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ source });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
