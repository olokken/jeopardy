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
import {
  arrayMove,
  horizontalListSortingStrategy,
  SortableContext,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVerticalIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { Fragment, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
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
import type { EditorSave } from '../use-editor-save'
import { QuestionButton } from './question-button'
import { ConfirmButton } from './confirm-button'
import { EditableValue } from './editable-value'

type BoardAnimation =
  | { type: 'question'; from: string; to: string; delta?: DragEndEvent['delta'] }
  | { type: 'category'; positions: Map<HTMLElement, number> }

function cellId(categoryId: string, row: number) {
  return `${categoryId}:${row}`
}

interface EditBoardProps {
  game: Game
  save: EditorSave
  onOpenCell: (cell: Cell) => void
}

export function EditBoard({ game, save, onOpenCell }: EditBoardProps) {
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
  const canMove = rowCount > 1
  const canMoveCategory = categories.length > 1
  const version = game.version ?? 0
  const grid = useRef<HTMLDivElement>(null)
  const animation = useRef<BoardAnimation | null>(null)

  useLayoutEffect(() => {
    const action = animation.current
    if (!action || !grid.current) return
    animation.current = null
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const timing = { duration: 150, easing: 'ease-out' }
    if (action.type === 'category') {
      if (reducedMotion) return
      for (const [cell, left] of action.positions) {
        const offset = left - cell.offsetLeft
        if (offset)
          cell.animate?.([{ transform: `translateX(${offset}px)` }, { transform: 'none' }], timing)
      }
      return
    }
    const cells = Array.from(grid.current.querySelectorAll<HTMLButtonElement>('[data-cell]'))
    const source = cells.find((cell) => cell.dataset.cell === action.from)
    const target = cells.find((cell) => cell.dataset.cell === action.to)
    if (!source || !target) return
    if (!action.delta) target.focus()
    if (reducedMotion) return
    const offset = source.offsetTop - target.offsetTop
    const { x, y } = action.delta ?? { x: 0, y: 0 }
    target.animate?.(
      [{ transform: `translate(${x}px,${offset + y}px)` }, { transform: 'none' }],
      timing,
    )
    source.animate?.([{ transform: `translateY(${-offset}px)` }, { transform: 'none' }], timing)
  }, [version])

  function startDrag({ active }: DragStartEvent) {
    const category = categories.find(({ id }) => id === active.data.current?.categoryId)
    const row: unknown = active.data.current?.row
    if (category) setDrag({ category, version, row: typeof row === 'number' ? row : undefined })
  }

  function reorder(categoryId: string, toIndex: number) {
    if (!canMoveCategory || !categories[toIndex] || categories[toIndex].id === categoryId) return
    const cells = grid.current?.querySelectorAll<HTMLElement>('[data-cell]')
    if (cells)
      animation.current = {
        type: 'category',
        positions: new Map(Array.from(cells, (cell) => [cell, cell.offsetLeft])),
      }
    save((version) => moveCategory({ data: { code, categoryId, toIndex, version } }), {
      update(draft) {
        const from = draft.categories.findIndex((category) => category.id === categoryId)
        draft.categories = arrayMove(draft.categories, from, toIndex)
      },
    })
  }

  function swap(categoryId: string, row: number, toRow: number, delta?: DragEndEvent['delta']) {
    if (!canMove || row === toRow || toRow < 0 || toRow >= rowCount) return
    animation.current = {
      type: 'question',
      from: cellId(categoryId, row),
      to: cellId(categoryId, toRow),
      ...(delta && { delta }),
    }
    save((version) => moveQuestion({ data: { code, categoryId, row, toRow, version } }), {
      update(draft) {
        const questions = findCategory(draft, categoryId)?.questions
        if (!questions) return
        const current = questions[row] ?? null
        questions[row] = questions[toRow] ?? null
        questions[toRow] = current
      },
    })
  }

  function endDrag({ over, delta }: DragEndEvent) {
    setDrag(undefined)
    if (!drag || !over || drag.version !== version) return
    const { category, row } = drag
    if (row === undefined) {
      reorder(
        category.id,
        categories.findIndex(({ id }) => id === over.id),
      )
    } else if (over.data.current?.categoryId === category.id) {
      const toRow: unknown = over.data.current.row
      if (typeof toRow === 'number') swap(category.id, row, toRow, delta)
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
            ref={grid}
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
                    if (!drag) reorder(id, index + offset)
                  }}
                >
                  <EditableValue
                    label={`Name of category ${name}`}
                    value={name}
                    maxLength={NAME_MAX_LENGTH}
                    isValid={(value) => nameSchema.safeParse(value).success}
                    onSave={(value) =>
                      save(
                        (version) =>
                          renameCategory({ data: { code, categoryId: id, name: value, version } }),
                        {
                          update(draft) {
                            const category = findCategory(draft, id)
                            if (category) category.name = value
                          },
                        },
                      )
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
                    onConfirm={() =>
                      save(
                        (version) => deleteCategory({ data: { code, categoryId: id, version } }),
                        {
                          update(draft) {
                            draft.categories = draft.categories.filter(
                              (category) => category.id !== id,
                            )
                          },
                        },
                      )
                    }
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
                    disabled={rowCount <= ROW_LIMITS.min}
                    title={`Delete the ${getPoints(row)} row?`}
                    description="This also deletes the questions in the row. The rows below move up and are worth 100 less."
                    action="Delete row"
                    needsConfirmation={categories.some(({ questions }) => questions[row])}
                    onConfirm={() =>
                      save((version) => deleteRow({ data: { code, row, version } }), {
                        update(draft) {
                          draft.rowCount--
                          for (const category of draft.categories) category.questions.splice(row, 1)
                        },
                      })
                    }
                  >
                    <Trash2Icon />
                  </ConfirmButton>
                </div>
                {categories.map((category) => (
                  <EditCell
                    code={code}
                    key={category.id}
                    canMove={canMove}
                    canDrop={
                      drag?.row !== undefined &&
                      drag.category.id === category.id &&
                      drag.row !== row
                    }
                    onMove={(offset) => {
                      if (!drag) swap(category.id, row, row + offset)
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
            save((version) => addRow({ data: { code, version } }), {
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
            const categoryId = crypto.randomUUID()
            save((version) => addCategory({ data: { code, version, categoryId } }), {
              update({ categories, rowCount }) {
                categories.push({
                  id: categoryId,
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
  category: Category
  row: number
  onOpen: () => void
  canMove: boolean
  canDrop: boolean
  onMove: (offset: number) => void
}

function EditCell({ code, category, row, onOpen, canMove, canDrop, onMove }: EditCellProps) {
  const question = category.questions[row]
  const label = `${category.name} for ${getPoints(row)}`

  const id = cellId(category.id, row)
  const data = { categoryId: category.id, row }
  const {
    setNodeRef: setDragRef,
    listeners,
    isDragging,
  } = useDraggable({
    id,
    data,
    disabled: !canMove || !question,
  })
  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id,
    data,
    disabled: !canDrop,
  })

  if (!question) {
    return (
      <Button
        ref={setDropRef}
        data-drop-target={isOver || undefined}
        variant="outline"
        aria-label={`${label}, empty`}
        data-cell={id}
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
      data-movable={canMove || undefined}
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
      data-cell={id}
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
