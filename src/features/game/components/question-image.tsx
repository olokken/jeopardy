import { startTransition, useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import type { Cell, ImageSize } from '../game'
import { discardQuestionImage, loadQuestionImage } from '../load-question-image'

interface QuestionImageProps {
  alt?: string
  code: string
  cell: Cell
  display?: boolean
  enlarge?: boolean
  onLoad?: () => void
  revision: string | undefined
  size: ImageSize | undefined
  local?: { file: File; size: ImageSize } | undefined
}

export function QuestionImage({
  alt = 'Question image',
  code,
  cell: { categoryId, row },
  revision,
  size,
  local,
  display,
  enlarge,
  onLoad,
}: QuestionImageProps) {
  const [loadedUrl, setLoadedUrl] = useState<string>()
  const [url, setUrl] = useState<string>()
  const [stale, setStale] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    let source: string | undefined
    startTransition(async () => {
      try {
        const result = await (local
          ? { success: true as const, data: local.file }
          : revision && loadQuestionImage(code, { categoryId, row }, revision))
        if (!active) return
        if (!result || !result.success) {
          setStale(!!result && result.error === 'stale')
          setFailed(true)
          return
        }
        setStale(false)
        source = URL.createObjectURL(result.data)
        setUrl(source)
        setFailed(false)
      } catch {
        if (active) setFailed(true)
      }
    })
    return () => {
      active = false
      if (source) URL.revokeObjectURL(source)
    }
  }, [code, categoryId, row, revision, local, attempt])

  if (display && (stale || failed)) return <p>Could not load image.</p>
  if (stale)
    return (
      <p role="alert">
        This question changed.{' '}
        <Button type="button" onClick={() => window.location.reload()}>
          Reload board
        </Button>
      </p>
    )
  if (failed)
    return (
      <div className="text-sm">
        Could not load image.{' '}
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setFailed(false)
            setUrl(undefined)
            setAttempt(attempt + 1)
          }}
        >
          Retry
        </Button>
      </div>
    )
  const { width, height } = local?.size ?? size ?? { width: 4, height: 3 }
  const ready = !!url && loadedUrl === url
  const maxHeight = enlarge ? '55svh' : '12rem'
  const frame = (
    <span
      role={ready ? undefined : 'status'}
      aria-label={ready ? undefined : 'Loading image'}
      className="relative mx-auto block max-w-full"
      style={{
        aspectRatio: `${width} / ${height}`,
        width: `calc(${maxHeight} * ${width / height})`,
      }}
    >
      {!ready && (
        <span className="absolute inset-0 rounded-md bg-muted motion-safe:animate-pulse" />
      )}
      {url && (
        <img
          className={`absolute inset-0 size-full object-contain motion-safe:transition-opacity motion-safe:duration-150 ${ready ? 'opacity-100' : 'opacity-0'}`}
          src={url}
          alt={alt}
          onLoad={() => {
            setLoadedUrl(url)
            onLoad?.()
          }}
          onError={() => {
            if (revision && !local) discardQuestionImage(revision)
            setFailed(true)
          }}
        />
      )}
    </span>
  )
  if (display || !enlarge) return frame
  return (
    <Dialog>
      <DialogTrigger
        disabled={!url}
        className="mx-auto max-w-full cursor-zoom-in"
        aria-label="Enlarge image"
      >
        {frame}
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        className="h-dvh max-w-full rounded-none bg-black p-0 sm:max-w-full"
      >
        <DialogTitle className="sr-only">{alt}</DialogTitle>
        <DialogClose className="h-dvh w-full cursor-zoom-out" aria-label="Close image">
          <img className="size-full object-contain" src={url} alt={alt} />
        </DialogClose>
      </DialogContent>
    </Dialog>
  )
}
