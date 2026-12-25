import { useRouter } from '@tanstack/react-router'
import { useRef, useState, useTransition, type SubmitEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { newQuestionSchema } from '../game'
import { addQuestion } from '../game.functions'

export function AddQuestionForm({ code }: { code: string }) {
  const router = useRouter()
  const questionRef = useRef<HTMLTextAreaElement>(null)
  const [error, setError] = useState<string>()
  const [isSaving, startSaving] = useTransition()

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const newQuestion = newQuestionSchema.safeParse(Object.fromEntries(new FormData(form)))
    if (!newQuestion.success) {
      setError(newQuestion.error.issues[0]?.message)
      return
    }

    setError(undefined)
    startSaving(async () => {
      try {
        const result = await addQuestion({ data: { code, ...newQuestion.data } })
        if (!result.success) {
          setError('This game no longer exists.')
          return
        }
        form.reset()
        questionRef.current?.focus()
        await router.invalidate()
      } catch {
        setError('Could not save the question. Try again.')
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="question">Question</Label>
        <Textarea ref={questionRef} id="question" name="question" required maxLength={500} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="answer">Answer</Label>
        <Input id="answer" name="answer" required maxLength={500} autoComplete="off" />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={isSaving} className="self-start">
        {isSaving ? 'Adding…' : 'Add question'}
      </Button>
    </form>
  )
}
