"use server";

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import {requireAiAccess} from '@/lib/server/ai-guard';

const ChatInputSchema = z.object({
  message: z.string().max(2000),
  history: z.array(z.object({
    role: z.enum(["user", "model"]),
    content: z.string(),
  })).optional(),
  spendingData: z.string().max(50000).optional(),
});

const ChatOutputSchema = z.object({
  response: z.string(),
});

export async function chatWithAI(input: z.infer<typeof ChatInputSchema>, idToken: string) {
  await requireAiAccess(idToken);
  return chatFlow(input);
}

const chatFlow = ai.defineFlow(
  {
    name: 'chatFlow',
    inputSchema: ChatInputSchema,
    outputSchema: ChatOutputSchema,
  },
  async (input) => {
    const prompt = `You are SpendWise AI, a helpful personal finance assistant. 
    Use the following monthly spending totals to answer the user's questions if relevant. 
    Be concise, friendly, and professional. 
    You only see monthly totals per category, not individual transactions. If a question needs those, say so.
    
    Spending Data: ${input.spendingData || "No data available."}
    
    User Message: ${input.message}`;

    // Using the default model (Gemini 3.1 Flash-Lite) configured in genkit.ts
    const { text } = await ai.generate({
      prompt: prompt,
    });

    return { response: text };
  }
);
