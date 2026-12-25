import { z } from 'zod'

export const gameCodeSchema = z.string().trim().toUpperCase().length(6)

export const newQuestionSchema = z.object({
  question: z.string().trim().min(1, 'Enter a question.').max(500),
  answer: z.string().trim().min(1, 'Enter an answer.').max(500),
})

export interface Question {
  id: string
  question: string
  answer: string
}

export interface Game {
  code: string
  questions: Question[]
}
