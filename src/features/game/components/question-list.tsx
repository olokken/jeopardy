import type { Question } from '../game'

export function QuestionList({ questions }: { questions: Question[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Questions ({questions.length})</h2>
      {questions.length === 0 ? (
        <p className="text-muted-foreground">No questions yet. Add the first one above.</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {questions.map(({ id, question, answer }) => (
            <li key={id} className="rounded-lg border p-4 wrap-anywhere whitespace-pre-wrap">
              <p className="font-medium">{question}</p>
              <p className="text-muted-foreground">{answer}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
