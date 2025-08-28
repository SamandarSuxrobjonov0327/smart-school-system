
'use server';

/**
 * @fileOverview A flow for creating notifications in Firestore.
 *
 * - createNotification - A function that handles creating a notification.
 * - CreateNotificationInput - The input type for the createNotification function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

const CreateNotificationInputSchema = z.object({
  title: z.string().describe('The title of the notification.'),
  description: z.string().describe('The detailed description of the notification.'),
  type: z.enum(['alert', 'info', 'request']).describe('The type of the notification, which affects its presentation.'),
  userId: z.string().optional().nullable().describe("The ID of the user to whom this notification is targeted."),
  targetRole: z.enum(['teacher', 'parent']).optional().describe("The role to target if userId is null."),
  metadata: z.object({
      teacherId: z.string().optional(),
      classId: z.string().optional(),
      date: z.string().optional(), // YYYY-MM-DD
      period: z.number().optional(),
      subject: z.string().optional(),
      missedSalary: z.number().optional(),
  }).optional()
});
export type CreateNotificationInput = z.infer<typeof CreateNotificationInputSchema>;

export async function createNotification(input: CreateNotificationInput): Promise<void> {
  return createNotificationFlow(input);
}

const createNotificationFlow = ai.defineFlow(
  {
    name: 'createNotificationFlow',
    inputSchema: CreateNotificationInputSchema,
    outputSchema: z.void(),
  },
  async (input) => {
    try {
        const notificationData: any = {
            ...input,
            read: false,
            createdAt: serverTimestamp(),
        };

        if (input.userId === undefined) {
            notificationData.userId = null;
        }

        await addDoc(collection(db, "notifications"), notificationData);
    } catch (error) {
        console.error("Error creating notification: ", error);
        // Optionally re-throw or handle the error as needed
    }
  }
);
