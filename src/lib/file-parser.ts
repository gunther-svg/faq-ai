import mammoth from "mammoth";
import { extractText } from "unpdf";

const MAX_EXTRACTED_CHARS = 40_000;

export async function parseUploadedFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());

  if (name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".markdown") || name.endsWith(".csv")) {
    return buffer.toString("utf-8").slice(0, MAX_EXTRACTED_CHARS);
  }

  if (name.endsWith(".docx")) {
    const result = await mammoth.extractRawText({ buffer });
    return (result.value || "").trim().slice(0, MAX_EXTRACTED_CHARS);
  }

  if (name.endsWith(".pdf")) {
    const uint8 = new Uint8Array(buffer);
    const { text } = await extractText(uint8, { mergePages: true });
    return (Array.isArray(text) ? text.join("\n\n") : text || "")
      .trim()
      .slice(0, MAX_EXTRACTED_CHARS);
  }

  throw new Error("Unsupported file type. Upload PDF, DOCX, TXT, or MD.");
}
