'use server';

/**
 * @fileOverview A flow for a financial assistant AI.
 *
 * - financialAssistant - A function that handles financial queries.
 * - FinancialAssistantInput - The input type for the financialAssistant function.
 * - FinancialAssistantOutput - The return type for the financialAssistant function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const FinancialAssistantInputSchema = z.object({
  query: z.string().describe("The user's financial question."),
});
export type FinancialAssistantInput = z.infer<typeof FinancialAssistantInputSchema>;

const FinancialAssistantOutputSchema = z.object({
  response: z.string().describe("The AI's response to the financial question."),
});
export type FinancialAssistantOutput = z.infer<typeof FinancialAssistantOutputSchema>;

export async function financialAssistant(input: FinancialAssistantInput): Promise<FinancialAssistantOutput> {
  return financialAssistantFlow(input);
}

const financialAssistantPrompt = ai.definePrompt({
  name: 'financialAssistantPrompt',
  input: {schema: FinancialAssistantInputSchema},
  output: {schema: FinancialAssistantOutputSchema},
  prompt: `You are an expert financial advisor for a private school called "Zukko". Your goal is to provide insightful, data-driven (even if simulated) advice to the school's director. You must always answer in the Uzbek language.

  The user will ask you a question about the school's finances. Analyze their question and provide a thoughtful, well-reasoned response.

  Consider these aspects when forming your answer:
  - Teacher performance (you can invent metrics like student satisfaction, average grades in their classes, etc.).
  - Student enrollment and tuition fees.
  - Operational costs (salaries, utilities, supplies).
  - Potential for new investments or cost-cutting measures.

  User's Question: {{{query}}}

  Provide a clear, concise, and actionable response in Uzbek. Start your response directly without any introductory phrases like "Albatta" or "Javob:".
  `,
});

const financialAssistantFlow = ai.defineFlow(
  {
    name: 'financialAssistantFlow',
    inputSchema: FinancialAssistantInputSchema,
    outputSchema: FinancialAssistantOutputSchema,
  },
  async input => {
    const {output} = await financialAssistantPrompt(input);
    return output!;
  }
);
