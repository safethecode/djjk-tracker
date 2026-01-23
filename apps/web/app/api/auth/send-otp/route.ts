import { type NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export async function POST(request: NextRequest) {
  try {
    const { phone } = await request.json();

    if (!phone) {
      return NextResponse.json(
        { success: false, error: "전화번호를 입력해주세요" },
        { status: 400 }
      );
    }

    const normalizedPhone = normalizePhoneNumber(phone);

    if (!normalizedPhone) {
      return NextResponse.json(
        { success: false, error: "올바른 전화번호 형식이 아닙니다" },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin.auth.signInWithOtp({
      phone: normalizedPhone,
    });

    if (error) {
      console.error("OTP send error:", error);
      return NextResponse.json(
        {
          success: false,
          error: "인증번호 발송에 실패했습니다. 잠시 후 다시 시도해주세요.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "인증번호가 발송되었습니다",
      phone: normalizedPhone,
    });
  } catch (error) {
    console.error("Send OTP error:", error);
    return NextResponse.json(
      { success: false, error: "서버 오류가 발생했습니다" },
      { status: 500 }
    );
  }
}

function normalizePhoneNumber(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");

  if (digits.startsWith("82")) {
    return `+${digits}`;
  }
  if (digits.startsWith("010") || digits.startsWith("011")) {
    return `+82${digits.slice(1)}`;
  }
  if (digits.length === 10 || digits.length === 11) {
    return `+82${digits}`;
  }

  return null;
}
