import { z } from 'zod'

export const CATEGORY_LIMITS = { min: 1, max: 6 }
export const ROW_LIMITS = { min: 1, max: 10 }
export const TEAM_LIMITS = { min: 2, max: 6 }
export const TEXT_MAX_LENGTH = 500
export const NAME_MAX_LENGTH = 40

export const nameSchema = z.string().trim().min(1).max(NAME_MAX_LENGTH)
export const scoreSchema = z.int().min(-1_000_000).max(1_000_000)
const timeSchema = z
  .string()
  .trim()
  .regex(/^\d{1,2}:[0-5]\d$/, 'Enter times as mm:ss.')
  .transform((time) => time.padStart(5, '0'))

export const songSchema = z
  .object({
    trackId: z.string().regex(/^[a-zA-Z0-9]{22}$/, 'Enter a Spotify track link.'),
    start: timeSchema,
    end: timeSchema,
  })
  .refine(({ start, end }) => end > start, 'End time must be after start time.')

export const questionSchema = z.object({
  song: songSchema.exactOptional(),
  question: z.string().trim().min(1, 'Enter a question.').max(TEXT_MAX_LENGTH),
  answer: z.string().trim().min(1, 'Enter an answer.').max(TEXT_MAX_LENGTH),
})
