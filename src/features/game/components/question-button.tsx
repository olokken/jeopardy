import { useEffect, useRef, type ComponentProps } from 'react'
import { Button } from '@/components/ui/button'
import type { Cell } from '../game'
import { preloadQuestionImage } from '../load-question-image'

type QuestionButtonProps = ComponentProps<typeof Button> & {
  code: string
  cell: Cell
  revision: string | undefined
}

export function QuestionButton({ code, cell, revision, ...props }: QuestionButtonProps) {
  const timer = useRef<number | undefined>(undefined)
  function cancel() {
    window.clearTimeout(timer.current)
    timer.current = undefined
  }
  useEffect(() => cancel, [code, cell.categoryId, cell.row, revision])

  function schedule() {
    if (!revision || timer.current !== undefined) return
    timer.current = window.setTimeout(() => {
      timer.current = undefined
      preloadQuestionImage(code, cell, revision)
    }, 150)
  }

  return (
    <Button
      {...props}
      onPointerEnter={schedule}
      onPointerLeave={cancel}
      onFocus={schedule}
      onBlur={cancel}
      onPointerDown={(event) => {
        if (event.pointerType === 'touch' && revision) {
          cancel()
          preloadQuestionImage(code, cell, revision)
        }
      }}
      onClick={(event) => {
        cancel()
        props.onClick?.(event)
      }}
    />
  )
}
