import { z } from 'zod';

/** The parts of a Gemini reply the server reads, for text answers and for speech. */
export const GeminiReplySchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z
              .array(
                z.object({
                  text: z.string().optional(),
                  inlineData: z.object({ data: z.string().optional() }).optional(),
                }),
              )
              .optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

export type GeminiReply = z.infer<typeof GeminiReplySchema>;
