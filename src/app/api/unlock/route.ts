import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { pin?: string; scope?: string };
    const submittedPin = body.pin?.trim();

    if (body.scope === "collection") {
      const expectedCollectionPin = process.env.COLLECTION_PIN?.trim() || "2014";
      if (submittedPin !== expectedCollectionPin) {
        return NextResponse.json({ error: "Incorrect PIN" }, { status: 401 });
      }

      const response = NextResponse.json({ unlocked: true });
      response.cookies.set("collection_unlocked", expectedCollectionPin, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
      return response;
    }

    const expectedPin = process.env.GALLERY_PIN?.trim();
    if (!expectedPin) {
      return NextResponse.json({ unlocked: true });
    }

    if (submittedPin !== expectedPin) {
      return NextResponse.json({ error: "Incorrect PIN" }, { status: 401 });
    }

    const response = NextResponse.json({ unlocked: true });
    response.cookies.set("gallery_unlocked", expectedPin, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
