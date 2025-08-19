
import { NextRequest, NextResponse } from 'next/server';
import { linkTelegramAccount } from '@/ai/flows/link-telegram-account';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Check for a message and text in the update
    if (body.message && body.message.text && body.message.chat && body.message.chat.id) {
      const chatId = body.message.chat.id.toString();
      const studentId = body.message.text.trim();

      // We don't await this so we can respond to Telegram quickly
      linkTelegramAccount({ chatId, studentFirebaseId: studentId })
        .catch(err => {
            console.error(`[Telegram Webhook] Error processing link request for chat ${chatId}:`, err);
        });

      return NextResponse.json({ status: 'ok' });
    }

    return NextResponse.json({ status: 'no_message' }, { status: 400 });

  } catch (error) {
    console.error('[Telegram Webhook] Error parsing request:', error);
    return NextResponse.json({ status: 'error', message: 'Invalid request body' }, { status: 400 });
  }
}
