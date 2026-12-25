import { PlusIcon, Trash2Icon } from 'lucide-react'
import { Fragment } from 'react'
import { CATEGORY_LIMITS, NAME_MAX_LENGTH, ROW_LIMITS, nameSchema } from '../../../../convex/rules'
import { Button } from '@/components/ui/button'
import { getPoints, getRows, type Category, type Cell, type Game } from '../game'
import { addCategory, addRow, deleteCategory, deleteRow, renameCategory } from '../game.functions'
import type { Save } from '../use-save'
import { QuestionButton } from './question-button'
import { ConfirmButton } from './confirm-button'
import { EditableValue } from './editable-value'

interface EditBoardProps {
  game: Game
  save: Save
  isSaving: boolean
  onOpenCell: (cell: Cell) => void
}

export function EditBoard({ game, save, isSaving, onOpenCell }: EditBoardProps) {
  const { code, categories, rowCount } = game

  return (
    <section className="flex flex-col gap-4">
      <div className="-m-1 overflow-x-auto p-1">
        <div
          className="grid gap-2"
          style={{ gridTemplateColumns: `auto repeat(${categories.length}, minmax(10rem, 1fr))` }}
        >
          <div />
          {categories.map(({ id, name, questions }) => (
            <div key={id} className="flex gap-1">
              <EditableValue
                label={`Name of category ${name}`}
                value={name}
                maxLength={NAME_MAX_LENGTH}
                isValid={(value) => nameSchema.safeParse(value).success}
                onSave={(value, onSettled) =>
                  save(() => renameCategory({ data: { code, categoryId: id, name: value } }), {
                    onSettled,
                  })
                }
                className="font-medium"
              />
              <ConfirmButton
                variant="ghost"
                size="icon"
                aria-label={`Delete category ${name}`}
                disabled={categories.length <= CATEGORY_LIMITS.min}
                title={`Delete ${name}?`}
                description="This also deletes the questions in the category."
                action="Delete category"
                needsConfirmation={questions.some((question) => question !== null)}
                onConfirm={() => save(() => deleteCategory({ data: { code, categoryId: id } }))}
              >
                <Trash2Icon />
              </ConfirmButton>
            </div>
          ))}
          {getRows(game).map((row) => (
            <Fragment key={getPoints(row)}>
              <div className="flex items-center gap-1">
                <span className="w-10 text-right font-medium tabular-nums">{getPoints(row)}</span>
                <ConfirmButton
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete row ${getPoints(row)}`}
                  disabled={isSaving || rowCount <= ROW_LIMITS.min}
                  title={`Delete the ${getPoints(row)} row?`}
                  description="This also deletes the questions in the row. The rows below move up and are worth 100 less."
                  action="Delete row"
                  needsConfirmation={categories.some(({ questions }) => questions[row])}
                  onConfirm={() => save(() => deleteRow({ data: { code, row } }))}
                >
                  <Trash2Icon />
                </ConfirmButton>
              </div>
              {categories.map((category) => (
                <EditCell
                  code={code}
                  key={category.id}
                  category={category}
                  row={row}
                  onOpen={() => onOpenCell({ categoryId: category.id, row })}
                />
              ))}
            </Fragment>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <Button
          variant="outline"
          disabled={rowCount >= ROW_LIMITS.max}
          onClick={() => save(() => addRow({ data: { code } }))}
        >
          <PlusIcon /> Add row
        </Button>
        <Button
          variant="outline"
          disabled={categories.length >= CATEGORY_LIMITS.max}
          onClick={() => save(() => addCategory({ data: { code } }))}
        >
          <PlusIcon /> Add category
        </Button>
      </div>
    </section>
  )
}

interface EditCellProps {
  code: string
  category: Category
  row: number
  onOpen: () => void
}

function EditCell({ code, category, row, onOpen }: EditCellProps) {
  const question = category.questions[row]
  const label = `${category.name} for ${getPoints(row)}`

  if (!question) {
    return (
      <Button
        variant="outline"
        aria-label={`${label}, empty`}
        onClick={onOpen}
        className="h-auto min-h-20 border-dashed text-muted-foreground"
      >
        <PlusIcon />
      </Button>
    )
  }

  return (
    <QuestionButton
      code={code}
      cell={{ categoryId: category.id, row }}
      revision={question.imageRevision}
      variant="outline"
      aria-label={question.imageRevision ? `${label}, image` : label}
      onClick={onOpen}
      className="h-auto min-h-20 flex-col items-start justify-start gap-1 p-2 text-left wrap-anywhere whitespace-normal"
    >
      {question.imageRevision && <span className="text-xs text-muted-foreground">Image</span>}
      <span className="line-clamp-4">{question.question}</span>
      <span className="line-clamp-3 font-normal text-muted-foreground">{question.answer}</span>
    </QuestionButton>
  )
}
