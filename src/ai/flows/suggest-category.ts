'use server';

/**
 * @fileOverview An AI agent that suggests spending categories for expenses.
 *
 * - suggestCategory - A function that suggests a spending category based on a description.
 * - SuggestCategoryInput - The input type for the suggestCategory function.
 * - SuggestCategoryOutput - The return type for the suggestCategory function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import {requireAiAccess} from '@/lib/server/ai-guard';

const SuggestCategoryInputSchema = z.object({
  description: z
    .string()
    .max(500)
    .describe('The description of the expense, e.g., \'Lunch at a cafe\'.'),
});
export type SuggestCategoryInput = z.infer<typeof SuggestCategoryInputSchema>;

const SuggestCategoryOutputSchema = z.object({
  category: z.string().describe('The suggested category for the expense.'),
});
export type SuggestCategoryOutput = z.infer<typeof SuggestCategoryOutputSchema>;

export async function suggestCategory(input: SuggestCategoryInput, idToken: string): Promise<SuggestCategoryOutput> {
  await requireAiAccess(idToken);
  return suggestCategoryFlow(input);
}

const prompt = ai.definePrompt({
  name: 'suggestCategoryPrompt',
  input: {schema: SuggestCategoryInputSchema},
  output: {schema: SuggestCategoryOutputSchema},
  prompt: `You are a personal finance expert. Given the description of an expense, suggest a relevant spending category.

Description: {{{description}}}

Category:`,
});

const suggestCategoryFlow = ai.defineFlow(
  {
    name: 'suggestCategoryFlow',
    inputSchema: SuggestCategoryInputSchema,
    outputSchema: SuggestCategoryOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
