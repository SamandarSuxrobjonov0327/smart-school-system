
'use server';

/**
 * @fileOverview A flow for linking a parent's Telegram chat ID to a student's account.
 * 
 * - linkTelegramAccount - Handles the logic of finding a student by Firebase ID and updating their record with a Telegram chat ID.
 * - LinkTelegramAccountInput - The input type for the flow.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { collection, query, where, getDocs, doc, updateDoc, limit } from "firebase/firestore";
import { db } from '@/lib/firebase';
import { sendMessage } from './send-message';
import { capitalizeWords } from '@/lib/utils';
import type { Student } from '@/lib/types';


const LinkTelegramAccountInputSchema = z.object({
  chatId: z.string().describe('The ID of the Telegram chat from the parent.'),
  studentFirebaseId: z.string().describe("The student's Firebase document ID provided by the parent."),
});
export type LinkTelegramAccountInput = z.infer<typeof LinkTelegramAccountInputSchema>;

export async function linkTelegramAccount(input: LinkTelegramAccountInput): Promise<void> {
  return linkTelegramAccountFlow(input);
}

const linkTelegramAccountFlow = ai.defineFlow(
  {
    name: 'linkTelegramAccountFlow',
    inputSchema: LinkTelegramAccountInputSchema,
    outputSchema: z.void(),
  },
  async ({ chatId, studentFirebaseId }) => {
    try {
        const studentRef = doc(db, "students", studentFirebaseId);
        const studentDoc = await getDoc(studentRef);

        if (studentDoc.exists()) {
            const student = studentDoc.data() as Student;
            
            await updateDoc(studentRef, {
                telegramChatId: chatId
            });

            const studentName = `${capitalizeWords(student.firstName)} ${capitalizeWords(student.lastName)}`;
            const successMessage = `Rahmat! Siz farzandingiz ${studentName} uchun bildirishnomalarni muvaffaqiyatli yoqdingiz. Endi davomat haqida xabarlar shu yerga keladi.`;
            await sendMessage({ chatId, text: successMessage });

        } else {
            const errorMessage = `Kechirasiz, bu ID bilan o'quvchi topilmadi. Iltimos, maktab ma'muriyati tomonidan berilgan ID'ni tekshirib, qayta urinib ko'ring.`;
            await sendMessage({ chatId, text: errorMessage });
        }
    } catch (error) {
      console.error(`Failed to link Telegram account for chat ID ${chatId} and student ID ${studentFirebaseId}:`, error);
      const errorMessage = `Kechirasiz, texnik xatolik yuz berdi. Iltimos, birozdan so'ng qayta urinib ko'ring.`;
      try {
        await sendMessage({ chatId, text: errorMessage });
      } catch (sendError) {
        console.error(`Failed to send error message to chat ID ${chatId}:`, sendError);
      }
    }
  }
);
