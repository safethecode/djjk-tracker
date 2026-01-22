import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function POST(request: NextRequest) {
  try {
    const { phone, otp, nickname } = await request.json();

    if (!phone || !otp) {
      return NextResponse.json(
        { success: false, error: '전화번호와 인증번호를 입력해주세요' },
        { status: 400 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    const { data: authData, error: verifyError } = await supabase.auth.verifyOtp({
      phone,
      token: otp,
      type: 'sms',
    });

    if (verifyError || !authData.user) {
      console.error('OTP verify error:', verifyError);
      return NextResponse.json(
        { success: false, error: '인증번호가 올바르지 않습니다' },
        { status: 400 }
      );
    }

    const userId = authData.user.id;

    const { data: existingUser } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();

    let user;
    let isNewUser = false;

    if (existingUser) {
      user = existingUser;
    } else {
      isNewUser = true;
      const generatedNickname = nickname || generateNickname();

      const { data: newUser, error: insertError } = await supabase
        .from('users')
        .insert({
          id: userId,
          phone,
          nickname: generatedNickname,
          coins: 10000,
        })
        .select()
        .single();

      if (insertError) {
        console.error('User insert error:', insertError);
        return NextResponse.json(
          { success: false, error: '유저 생성에 실패했습니다' },
          { status: 500 }
        );
      }

      user = newUser;

      await supabase.from('user_badges').insert({
        user_id: userId,
        badge_id: 'newbie',
        badge_name: '신규 투자자',
        badge_icon: '🍪',
      });
    }

    const { data: badges } = await supabase
      .from('user_badges')
      .select('*')
      .eq('user_id', userId);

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
    console.error('Verify OTP error:', error);
    return NextResponse.json(
      { success: false, error: '서버 오류가 발생했습니다' },
      { status: 500 }
    );
  }
}

function generateNickname(): string {
  const adjectives = ['달콤한', '쫀득한', '행복한', '배고픈', '욕심많은', '부자', '현명한', '럭키'];
  const nouns = ['투자자', '쿠키러버', '미식가', '트레이더', '예측왕', '개미', '슈퍼개미', '큰손'];
  return `${adjectives[Math.floor(Math.random() * adjectives.length)]}${nouns[Math.floor(Math.random() * nouns.length)]}${Math.floor(Math.random() * 1000)}`;
}
