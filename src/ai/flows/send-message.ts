
'use server';

/**
 * @fileOverview A flow for sending a message to a Telegram chat.
 * 
 * - sendMessage - A function that sends a message.
 * - SendMessageInput - The input type for the sendMessage function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const SendMessageInputSchema = z.object({
  chatId: z.string().describe('The ID of the Telegram chat to send the message to.'),
  text: z.string().describe('The content of the message to send.'),
});
export type SendMessageInput = z.infer<typeof SendMessageInputSchema>;

export async function sendMessage(input: SendMessageInput): Promise<void> {
  return sendMessageFlow(input);
}

const sendMessageFlow = ai.defineFlow(
  {
    name: 'sendMessageFlow',
    inputSchema: SendMessageInputSchema,
    outputSchema: z.void(),
  },
  async ({ chatId, text }) => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) {
        console.error("Telegram bot token is not configured in .env file.");
        return;
    }
    const url = `https://api.telegram.org/bot${token}/sendMessage`;
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: text,
          parse_mode: 'Markdown',
        }),
      });

      if (!response.ok) {
        const errorBody = await response.json();
        console.error(`Failed to send message to chat ID ${chatId}. Status: ${response.status}`, errorBody);
      }

    } catch (error) {
      console.error(`Failed to send message to chat ID ${chatId}:`, error);
    }
  }
);
