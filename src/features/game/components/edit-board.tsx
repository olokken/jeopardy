import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { horizontalListSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVerticalIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { Fragment, useId, useState, type ReactNode } from 'react'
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
  const contextId = useId()
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
  )
  const [drag, setDrag] = useState<{
    category: Category
    row: number | undefined
    version: number
  }>()
  const canDrag = !isSaving && dialogs.length === 0
  const canMove = canDrag && rowCount > 1
  const canMoveCategory = canDrag && categories.length > 1
  const version = game.version ?? 0

  function startDrag({ active }: DragStartEvent) {
    const category = categories.find(({ id }) => id === active.data.current?.categoryId)
    const row: unknown = active.data.current?.row
    if (category) setDrag({ category, version, row: typeof row === 'number' ? row : undefined })
  }

  function reorder(categoryId: string, toIndex: number, version: number) {
    if (!canMoveCategory || !categories[toIndex] || categories[toIndex].id === categoryId) return
    save(() => moveCategory({ data: { code, categoryId, toIndex, version } }))
  }

  function swap(categoryId: string, row: number, toRow: number, version: number) {
    if (!canMove || row === toRow || toRow < 0 || toRow >= savedRows) return
    save(() => moveQuestion({ data: { code, categoryId, row, toRow, version } }))
  }

  function endDrag({ over }: DragEndEvent) {
    setDrag(undefined)
    if (!drag || !over) return
    const { category, row, version } = drag
    if (row === undefined) {
      reorder(
        category.id,
        categories.findIndex(({ id }) => id === over.id),
        version,
      )
    } else if (over.data.current?.categoryId === category.id) {
      const toRow: unknown = over.data.current.row
      if (typeof toRow === 'number') swap(category.id, row, toRow, version)
    }
  }

  return (
    <section className="flex flex-col gap-4">
      {(categories.length > 1 || rowCount > 1) && (
        <p className="text-sm text-muted-foreground">
          {categories.length > 1 &&
            'Drag a category handle onto another heading to move the column. '}
          {rowCount > 1 &&
            'Drag a question within its category to change its points. Drop it on another question to swap them. You can also use the up and down arrow keys.'}
        </p>
      )}
      <DndContext
        id={contextId}
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={startDrag}
        onDragEnd={endDrag}
        onDragCancel={() => setDrag(undefined)}
      >
        <div className="-m-1 overflow-x-auto p-1">
          <div
            className="grid gap-2"
            style={{ gridTemplateColumns: `auto repeat(${categories.length}, minmax(10rem, 1fr))` }}
          >
            <div />
            <SortableContext items={categories} strategy={horizontalListSortingStrategy}>
              {categories.map(({ id, name, questions }, index) => (
                <CategoryHeader
                  key={id}
                  id={id}
                  name={name}
                  showHandle={categories.length > 1}
                  disabled={!canMoveCategory || drag?.row !== undefined}
                  onMove={(offset) => {
                    if (!drag) reorder(id, index + offset, version)
                  }}
                >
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
                </CategoryHeader>
              ))}
            </SortableContext>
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
                    canDrop={
                      drag?.row !== undefined &&
                      drag.category.id === category.id &&
                      drag.row !== row
                    }
                    onMove={(offset) => {
                      if (!drag) swap(category.id, row, row + offset, version)
                    }}
                    category={category}
                    row={row}
                    onOpen={() => onOpenCell({ categoryId: category.id, row })}
                  />
                ))}
              </Fragment>
            ))}
          </div>
        </div>
        <DragOverlay dropAnimation={null}>
          {drag && (
            <div className="h-full overflow-hidden rounded-md border bg-background p-2 text-sm font-medium shadow-lg">
              {drag.row === undefined
                ? drag.category.name
                : drag.category.questions[drag.row]?.question}
            </div>
          )}
        </DragOverlay>
      </DndContext>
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

interface CategoryHeaderProps {
  id: string
  name: string
  showHandle: boolean
  disabled: boolean
  onMove: (offset: number) => void
  children: ReactNode
}

function CategoryHeader({ id, name, showHandle, disabled, onMove, children }: CategoryHeaderProps) {
  const { setNodeRef, setActivatorNodeRef, listeners, transform, transition, isDragging } =
    useSortable({
      id,
      data: { categoryId: id },
      disabled: { draggable: disabled, droppable: disabled },
    })
  return (
    <div
      ref={setNodeRef}
      className="flex gap-1"
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0.25 : 1,
      }}
    >
      {showHandle && (
        <Button
          ref={setActivatorNodeRef}
          {...listeners}
          variant="ghost"
          size="icon"
          className="w-6 cursor-grab text-muted-foreground"
          aria-label={`Move category ${name}`}
          title="Drag or use the left and right arrow keys to move this category"
          disabled={disabled}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            event.preventDefault()
            onMove(event.key === 'ArrowLeft' ? -1 : 1)
          }}
        >
          <GripVerticalIcon />
        </Button>
      )}
      {children}
    </div>
  )
}

interface EditCellProps {
  code: string
  disabled: boolean
  category: Category
  row: number
  onOpen: () => void
  canMove: boolean
  canDrop: boolean
  onMove: (offset: number) => void
}

function EditCell({
  disabled,
  code,
  category,
  row,
  onOpen,
  canMove,
  canDrop,
  onMove,
}: EditCellProps) {
  const question = category.questions[row]
  const label = `${category.name} for ${getPoints(row)}`

  const id = `${category.id}:${row}`
  const data = { categoryId: category.id, row }
  const {
    setNodeRef: setDragRef,
    listeners,
    isDragging,
  } = useDraggable({
    id,
    data,
    disabled: !canMove || disabled || !question,
  })
  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id,
    data,
    disabled: disabled || !canDrop,
  })

  if (!question) {
    return (
      <Button
        ref={setDropRef}
        data-drop-target={isOver || undefined}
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
      ref={(node) => {
        setDragRef(node)
        setDropRef(node)
      }}
      {...listeners}
      data-drop-target={isOver || undefined}
      data-movable={(canMove && !disabled) || undefined}
      data-dragging={isDragging || undefined}
      onKeyDown={(event) => {
        if (!canMove || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
        event.preventDefault()
        onMove(event.key === 'ArrowUp' ? -1 : 1)
      }}
      code={code}
      cell={{ categoryId: category.id, row }}
      revision={question.imageRevision}
      variant="outline"
      aria-label={media ? `${label}, ${media.toLowerCase()}` : label}
      disabled={disabled}
      onClick={onOpen}
      className="h-auto min-h-20 data-drop-target:ring-2 data-drop-target:ring-primary/40 data-movable:cursor-grab data-dragging:opacity-25 flex-col items-start justify-start gap-1 p-2 text-left wrap-anywhere whitespace-normal"
    >
      {media && <span className="text-xs text-muted-foreground">{media}</span>}
      <span className="line-clamp-4">{question.question}</span>
      <span className="line-clamp-3 font-normal text-muted-foreground">
        {question.answer || 'Image'}
      </span>
    </QuestionButton>
  )
}
