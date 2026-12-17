import { NextResponse } from "next/server";
import { connectDb } from "../../../../lib/db";
import { auth } from "../../../../lib/auth";
import BengaliWordSource from "../../../../lib/models/BengaliWordsOrigin";

// Correct GET
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await connectDb();
  try {
    const word = await BengaliWordSource.findById(id);
    if (!word) return NextResponse.json({ error: "Word not found" }, { status: 404 });
    return NextResponse.json(word);
  } catch {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }
}

// Correct PUT
const EDITABLE_FIELDS = ["banglaWord", "sourceLanguage", "meaning", "exam", "examTags"] as const;

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  const email = session?.user?.email?.toLowerCase().trim();
  if (!email) {
    return NextResponse.json({ error: "লগইন আবশ্যক" }, { status: 401 });
  }
  await connectDb();
  try {
    const word = await BengaliWordSource.findById(id);
    if (!word) return NextResponse.json({ error: "Word not found" }, { status: 404 });

    const isAdmin = String((session?.user as any)?.role || "").toUpperCase() === "ADMIN";
    if (word.userEmail !== email && !isAdmin) {
      return NextResponse.json({ error: "এই শব্দটি সম্পাদনার অনুমতি নেই" }, { status: 403 });
    }

    const data = await req.json();
    const update: Record<string, unknown> = {};
    for (const field of EDITABLE_FIELDS) {
      if (data[field] !== undefined) update[field] = data[field];
    }
    if (Object.keys(update).length === 0) {
      return NextResponse.json({ error: "কোনো বৈধ তথ্য পাওয়া যায়নি" }, { status: 400 });
    }

    const updatedWord = await BengaliWordSource.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!updatedWord) return NextResponse.json({ error: "Word not found" }, { status: 404 });
    return NextResponse.json(updatedWord);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}

// Correct DELETE
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  const email = session?.user?.email?.toLowerCase().trim();
  if (!email) {
    return NextResponse.json({ error: "লগইন আবশ্যক" }, { status: 401 });
  }
  await connectDb();
  try {
    const word = await BengaliWordSource.findById(id);
    if (!word) return NextResponse.json({ error: "Word not found" }, { status: 404 });

    const isAdmin = String((session?.user as any)?.role || "").toUpperCase() === "ADMIN";
    if (word.userEmail !== email && !isAdmin) {
      return NextResponse.json({ error: "এই শব্দটি মুছে ফেলার অনুমতি নেই" }, { status: 403 });
    }

    const deletedWord = await BengaliWordSource.findByIdAndDelete(id);
    if (!deletedWord) return NextResponse.json({ error: "Word not found" }, { status: 404 });
    return NextResponse.json({ message: "Word deleted successfully" });
  } catch {
    return NextResponse.json({ error: "Delete failed" }, { status: 400 });
  }
}
