import { GripVerticalIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { Fragment, useState, type DragEvent } from 'react'
import { CATEGORY_LIMITS, NAME_MAX_LENGTH, ROW_LIMITS, nameSchema } from '../../../../convex/rules'
import { Button } from '@/components/ui/button'
import { findCategory, getPoints, getRows, type Category, type Cell, type Game } from '../game'
import {
  addCategory,
  addRow,
  deleteCategory,
  deleteRow,
  moveCategory,
  moveQuestion,
  renameCategory,
} from '../game.functions'
import { pendingId, isPendingId, type Save } from '../use-save'
import { QuestionButton } from './question-button'
import { ConfirmButton } from './confirm-button'
import { EditableValue } from './editable-value'

interface EditBoardProps {
  game: Game
  save: Save
  savedRows: number
  dialogs: Cell[]
  isSaving: boolean
  onOpenCell: (cell: Cell) => void
}

export function EditBoard({
  game,
  save,
  isSaving,
  savedRows,
  dialogs,
  onOpenCell,
}: EditBoardProps) {
  const { code, categories, rowCount } = game
  const [dragged, setDragged] = useState<Cell & { version: number }>()
  const [draggedCategory, setDraggedCategory] = useState<{ categoryId: string; version: number }>()
  const [dropIndex, setDropIndex] = useState<number>()
  const canDrag = !isSaving && dialogs.length === 0
  const canMove = canDrag && rowCount > 1
  const canMoveCategory = canDrag && categories.length > 1
  const fromIndex = categories.findIndex(({ id }) => id === draggedCategory?.categoryId)

  function endCategoryDrag() {
    setDraggedCategory(undefined)
    setDropIndex(undefined)
  }

  function categoryDropProps(index: number) {
    if (!canMoveCategory || !draggedCategory || fromIndex < 0 || fromIndex === index) return
    const data = { code, ...draggedCategory, toIndex: index }
    return {
      onDragOver(event: DragEvent) {
        event.preventDefault()
        setDropIndex(index)
      },
      onDragLeave(event: DragEvent) {
        if (
          event.relatedTarget instanceof Node &&
          event.currentTarget.contains(event.relatedTarget)
        )
          return
        setDropIndex((current) => (current === index ? undefined : current))
      },
      onDrop(event: DragEvent) {
        event.preventDefault()
        endCategoryDrag()
        save(() => moveCategory({ data }))
      },
    }
  }

  function dropQuestion(toRow: number) {
    setDragged(undefined)
    if (!dragged || !canMove) return
    save(() => moveQuestion({ data: { code, ...dragged, toRow } }))
  }

  return (
    <section className="flex flex-col gap-4">
      {(categories.length > 1 || rowCount > 1) && (
        <p className="text-sm text-muted-foreground">
          {categories.length > 1 &&
            'Drag a category handle onto another heading to move the column. '}
          {rowCount > 1 &&
            'Drag a question within its category to change its points. Drop it on another question to swap them.'}
        </p>
      )}
      <div className="-m-1 overflow-x-auto p-1">
        <div
          className="grid gap-2"
          style={{ gridTemplateColumns: `auto repeat(${categories.length}, minmax(10rem, 1fr))` }}
        >
          <div />
          {categories.map(({ id, name, questions }, index) => (
            <div key={id} {...categoryDropProps(index)} className="relative flex gap-1">
              {dropIndex === index && (
                <span
                  className={`pointer-events-none absolute inset-y-0 w-1 rounded-full bg-primary ${index < fromIndex ? '-left-1' : '-right-1'}`}
                />
              )}
              {categories.length > 1 && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-6 cursor-grab text-muted-foreground"
                  aria-label={`Move category ${name}`}
                  title="Drag or use the left and right arrow keys to move this category"
                  disabled={!canMoveCategory}
                  draggable={canMoveCategory}
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = 'move'
                    event.dataTransfer.setData('application/x-jeopardy-category', id)
                    setDraggedCategory({ categoryId: id, version: game.version ?? 0 })
                  }}
                  onDragEnd={endCategoryDrag}
                  onKeyDown={(event) => {
                    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                    event.preventDefault()
                    const toIndex = index + (event.key === 'ArrowLeft' ? -1 : 1)
                    if (!categories[toIndex]) return
                    const data = { code, categoryId: id, toIndex, version: game.version ?? 0 }
                    save(() => moveCategory({ data }))
                  }}
                >
                  <GripVerticalIcon />
                </Button>
              )}
              <EditableValue
                disabled={isPendingId(id)}
                label={`Name of category ${name}`}
                value={name}
                maxLength={NAME_MAX_LENGTH}
                isValid={(value) => nameSchema.safeParse(value).success}
                onSave={(value) =>
                  save(() => renameCategory({ data: { code, categoryId: id, name: value } }), {
                    update(draft) {
                      const category = findCategory(draft, id)
                      if (category) category.name = value
                    },
                  })
                }
                className="font-medium"
              />
              <ConfirmButton
                variant="ghost"
                size="icon"
                aria-label={`Delete category ${name}`}
                disabled={isSaving || categories.length <= CATEGORY_LIMITS.min}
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
                  disabled={
                    isPendingId(category.id) ||
                    row >= savedRows ||
                    dialogs.some((cell) => cell.categoryId === category.id && cell.row === row)
                  }
                  canMove={canMove}
                  onDragStart={() =>
                    setDragged({ categoryId: category.id, row, version: game.version ?? 0 })
                  }
                  onDragEnd={() => setDragged(undefined)}
                  onDrop={
                    canMove && dragged?.categoryId === category.id && dragged.row !== row
                      ? () => dropQuestion(row)
                      : undefined
                  }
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
          onClick={() =>
            save(() => addRow({ data: { code } }), {
              update(draft) {
                draft.rowCount++
                for (const category of draft.categories) category.questions.push(null)
              },
            })
          }
        >
          <PlusIcon /> Add row
        </Button>
        <Button
          variant="outline"
          disabled={categories.length >= CATEGORY_LIMITS.max}
          onClick={() => {
            save(() => addCategory({ data: { code } }), {
              update({ categories, rowCount }) {
                categories.push({
                  id: pendingId(categories.length),
                  name: `Category ${categories.length + 1}`,
                  questions: Array.from({ length: rowCount }, () => null),
                })
              },
            })
          }}
        >
          <PlusIcon /> Add category
        </Button>
      </div>
    </section>
  )
}

interface EditCellProps {
  code: string
  disabled: boolean
  category: Category
  row: number
  onOpen: () => void
  canMove: boolean
  onDragStart: () => void
  onDragEnd: () => void
  onDrop: (() => void) | undefined
}

function EditCell({
  disabled,
  code,
  category,
  row,
  onOpen,
  canMove,
  onDragStart,
  onDragEnd,
  onDrop,
}: EditCellProps) {
  const question = category.questions[row]
  const label = `${category.name} for ${getPoints(row)}`

  const dropProps = onDrop && {
    onDragOver(event: DragEvent) {
      event.preventDefault()
    },
    onDrop(event: DragEvent) {
      event.preventDefault()
      onDrop()
    },
    'data-drop-target': true,
  }

  if (!question) {
    return (
      <Button
        {...dropProps}
        variant="outline"
        aria-label={`${label}, empty`}
        disabled={disabled}
        onClick={onOpen}
        className="h-auto min-h-20 data-drop-target:ring-2 data-drop-target:ring-primary/40 border-dashed text-muted-foreground"
      >
        <PlusIcon />
      </Button>
    )
  }

  const media =
    question.imageRevision || question.imageSize ? 'Image' : question.song ? 'Song' : null
  return (
    <QuestionButton
      {...dropProps}
      draggable={canMove && !disabled}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('application/x-jeopardy-question', label)
        onDragStart()
      }}
      onDragEnd={onDragEnd}
      code={code}
      cell={{ categoryId: category.id, row }}
      revision={question.imageRevision}
      variant="outline"
      aria-label={media ? `${label}, ${media.toLowerCase()}` : label}
      disabled={disabled}
      onClick={onOpen}
      className="h-auto min-h-20 data-drop-target:ring-2 data-drop-target:ring-primary/40 [&[draggable=true]]:cursor-grab flex-col items-start justify-start gap-1 p-2 text-left wrap-anywhere whitespace-normal"
    >
      {media && <span className="text-xs text-muted-foreground">{media}</span>}
      <span className="line-clamp-4">{question.question}</span>
      <span className="line-clamp-3 font-normal text-muted-foreground">
        {question.answer || 'Image'}
      </span>
    </QuestionButton>
  )
}
