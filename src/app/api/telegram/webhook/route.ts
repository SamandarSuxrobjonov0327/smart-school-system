
import { NextRequest, NextResponse } from 'next/server';
import { linkTelegramAccount } from '@/ai/flows/link-telegram-account';
import { sendMessage } from '@/ai/flows/send-message';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (body.message && body.message.text && body.message.chat && body.message.chat.id) {
      const chatId = body.message.chat.id.toString();
      const text = body.message.text.trim();

      if (text === '/start') {
        const welcomeMessage = "Assalomu alaykum! Zukko maktabi botiga xush kelibsiz. Bildirishnomalarni yoqish uchun, iltimos, farzandingizga maktab tomonidan berilgan unikal ID raqamini yuboring.";
        sendMessage({ chatId, text: welcomeMessage }).catch(err => {
            console.error(`[Telegram Webhook] Error sending welcome message to chat ${chatId}:`, err);
        });
      } else {
        linkTelegramAccount({ chatId, studentFirebaseId: text })
          .catch(err => {
              console.error(`[Telegram Webhook] Error processing link request for chat ${chatId}:`, err);
          });
      }

      return NextResponse.json({ status: 'ok' });
    }

    return NextResponse.json({ status: 'no_message' }, { status: 400 });

  } catch (error) {
    console.error('[Telegram Webhook] Error parsing request:', error);
    return NextResponse.json({ status: 'error', message: 'Invalid request body' }, { status: 400 });
  }
}
