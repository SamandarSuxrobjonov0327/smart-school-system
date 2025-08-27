
// src/ai/flows/attendance-reasoning.ts
'use server';

/**
 * @fileOverview A flow for reasoning about attendance records and flagging potential abuse.
 *
 * - attendanceReasoning - A function that handles the attendance reasoning process.
 * - AttendanceReasoningInput - The input type for the attendanceReasoning function.
 * - AttendanceReasoningOutput - The return type for the attendanceReasoning function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AttendanceReasoningInputSchema = z.object({
  teacherId: z.string().describe('The ID of the teacher taking attendance.'),
  studentId: z.string().describe('The ID of the student whose attendance is being recorded.'),
  lessonTime: z.string().describe('The time of the lesson for which attendance is being taken.'),
  absenceReason: z
    .string()
    .describe(
      'The reason provided by the teacher for marking the student as absent, e.g., \'Teacher not present\'.'
    ),
});
export type AttendanceReasoningInput = z.infer<typeof AttendanceReasoningInputSchema>;

const AttendanceReasoningOutputSchema = z.object({
  flagForReview: z
    .boolean()
    .describe(
      'Whether the attendance record should be flagged for admin review due to potential abuse or edge-case.  True indicates potential abuse/edge-case.'
    ),
  reasoning: z
    .string()
    .describe(
      'The LLM\'s reasoning for flagging or not flagging the attendance record for review.'
    ),
});
export type AttendanceReasoningOutput = z.infer<typeof AttendanceReasoningOutputSchema>;

export async function attendanceReasoning(input: AttendanceReasoningInput): Promise<AttendanceReasoningOutput> {
  return attendanceReasoningFlow(input);
}

const attendanceReasoningPrompt = ai.definePrompt({
  name: 'attendanceReasoningPrompt',
  input: {schema: AttendanceReasoningInputSchema},
  output: {schema: AttendanceReasoningOutputSchema},
  prompt: `You are an AI assistant helping school administrators identify potentially abusive or edge-case attendance records.

  An event has occurred related to attendance with the following details:

  - Teacher ID: {{{teacherId}}}
  - Student ID: {{{studentId}}}
  - Lesson Time: {{{lessonTime}}}
  - Reason/Event: {{{absenceReason}}}

  Your task is to determine if this event warrants flagging for administrator review.

  Key condition for flagging: The reason 'Teacher not present' is a critical event that MUST be flagged for review because it means the teacher missed their chance to take attendance.

  Analyze the 'Reason/Event' field. If it is 'Teacher not present', you MUST set 'flagForReview' to true. For other reasons, you can use your judgment, but 'Teacher not present' is a mandatory flag.

  Respond with a JSON object indicating whether the record should be flagged for review and the reasoning behind your decision. You MUST respond with valid JSON and MUST NOT include any text outside of the JSON.`,
});

const attendanceReasoningFlow = ai.defineFlow(
  {
    name: 'attendanceReasoningFlow',
    inputSchema: AttendanceReasoningInputSchema,
    outputSchema: AttendanceReasoningOutputSchema,
  },
  async input => {
    const {output} = await attendanceReasoningPrompt(input);
    return output!;
  }
);
