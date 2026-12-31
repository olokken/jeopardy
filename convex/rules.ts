import { z } from 'zod'

export const ADMIN_PAGE_SIZE = 20
export const CATEGORY_LIMITS = { min: 1, max: 6 }
export const ROW_LIMITS = { min: 1, max: 10 }
export const TEAM_LIMITS = { min: 2, max: 6 }
export const TEXT_MAX_LENGTH = 500
export const NAME_MAX_LENGTH = 40

export function isQuestionLocked(questions: ({ isUsed: boolean } | null)[], row: number) {
  return (
    questions[row]?.isUsed === false &&
    questions.some((question, index) => index < row && question?.isUsed === false)
  )
}

export const nameSchema = z.string().trim().min(1).max(NAME_MAX_LENGTH)
export const scoreSchema = z.int().min(-1_000_000).max(1_000_000)

const songSchema = z.object({
  trackId: z.string().regex(/^[a-zA-Z0-9]{22}$/, 'Enter a Spotify track link.'),
})

export const questionFieldsSchema = z.object({
  song: songSchema.exactOptional(),
  question: z.string().trim().max(TEXT_MAX_LENGTH),
  answer: z.string().trim().max(TEXT_MAX_LENGTH),
})

export function willHaveImage(hasSavedImage: boolean, change: object | null | undefined) {
  return change === undefined ? hasSavedImage : change !== null
}

export const questionSchema = questionFieldsSchema
  .extend({ hasImage: z.boolean(), hasAnswerImage: z.boolean() })
  .refine(
    ({ answer, hasAnswerImage }) => answer.length > 0 || hasAnswerImage,
    'Enter an answer or add an answer image.',
  )
  .refine(
    ({ question, hasImage, song }) => question.length > 0 || hasImage || !!song,
    'Enter a question, add an image, or add a song.',
  )
