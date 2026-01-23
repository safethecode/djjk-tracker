import { createClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export async function POST(request: NextRequest) {
  try {
    if (!(supabaseUrl && supabaseServiceKey)) {
      console.error("Missing Supabase credentials");
      return NextResponse.json(
        { success: false, error: "Server configuration error" },
        { status: 500 }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { phone, otp, nickname } = await request.json();

    if (!(phone && otp)) {
      return NextResponse.json(
        { success: false, error: "전화번호와 인증번호를 입력해주세요" },
        { status: 400 }
      );
    }

    console.log("Verifying OTP for phone:", phone, "otp:", otp);

    const { data: authData, error: verifyError } =
      await supabaseAdmin.auth.verifyOtp({
        phone,
        token: otp,
        type: "sms",
      });

    if (verifyError || !authData.user) {
      console.error(
        "OTP verify error:",
        verifyError?.message,
        verifyError?.status
      );
      return NextResponse.json(
        {
          success: false,
          error: verifyError?.message || "인증번호가 올바르지 않습니다",
        },
        { status: 400 }
      );
    }

    const userId = authData.user.id;
    console.log("OTP verified, user ID:", userId);

    const { data: existingUser } = await supabaseAdmin
      .from("users")
      .select("*")
      .eq("id", userId)
      .single();

    let user;
    let isNewUser = false;

    if (existingUser) {
      user = existingUser;
      console.log("Existing user found:", user.nickname);
    } else {
      isNewUser = true;
      const generatedNickname = nickname || generateNickname();
      console.log("Creating new user with nickname:", generatedNickname);

      const { data: newUser, error: insertError } = await supabaseAdmin
        .from("users")
        .insert({
          id: userId,
          phone,
          nickname: generatedNickname,
          coins: 10_000,
        })
        .select()
        .single();

      if (insertError) {
        console.error(
          "User insert error:",
          insertError.message,
          insertError.code
        );
        return NextResponse.json(
          {
            success: false,
            error: `유저 생성에 실패했습니다: ${insertError.message}`,
          },
          { status: 500 }
        );
      }

      user = newUser;

      await supabaseAdmin.from("user_badges").insert({
        user_id: userId,
        badge_id: "newbie",
        badge_name: "신규 투자자",
        badge_icon: "🍪",
      });
    }

    const { data: badges } = await supabaseAdmin
      .from("user_badges")
      .select("*")
      .eq("user_id", userId);

    return NextResponse.json({
      success: true,
      data: {
        user: {
          id: user.id,
          phone: user.phone,
          nickname: user.nickname,
          coins: user.coins,
          createdAt: new Date(user.created_at).getTime(),
          badges: (badges || []).map((b) => ({
            id: b.badge_id,
            name: b.badge_name,
            icon: b.badge_icon,
            earnedAt: new Date(b.earned_at).getTime(),
          })),
          predictions: [],
          portfolio: [],
        },
        session: authData.session,
        isNewUser,
      },
    });
  } catch (error) {
    console.error("Verify OTP error:", error);
    return NextResponse.json(
      { success: false, error: "서버 오류가 발생했습니다" },
      { status: 500 }
    );
  }
}

function generateNickname(): string {
  const adjectives = [
    "달콤한",
    "쫀득한",
    "행복한",
    "배고픈",
    "욕심많은",
    "부자",
    "현명한",
    "럭키",
  ];
  const nouns = [
    "투자자",
    "쿠키러버",
    "미식가",
    "트레이더",
    "예측왕",
    "개미",
    "슈퍼개미",
    "큰손",
  ];
  return `${adjectives[Math.floor(Math.random() * adjectives.length)]}${nouns[Math.floor(Math.random() * nouns.length)]}${Math.floor(Math.random() * 1000)}`;
}
