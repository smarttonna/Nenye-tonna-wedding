import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const expectedPin = process.env.GALLERY_PIN?.trim();
  if (!expectedPin) {
    return NextResponse.json({ unlocked: true });
  }

  try {
    const body = (await request.json()) as { pin?: string };
    if (body.pin?.trim() !== expectedPin) {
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
