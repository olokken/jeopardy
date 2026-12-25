import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'

async function toggleFullScreen() {
  if (document.fullscreenElement) {
    await document.exitFullscreen()
    return
  }
  await document.documentElement.requestFullscreen()
}

export function FullScreenButton() {
  const [, startToggling] = useTransition()
  const [isUnavailable, setIsUnavailable] = useState(false)

  function handleClick() {
    startToggling(async () => {
      try {
        await toggleFullScreen()
      } catch {
        setIsUnavailable(true)
      }
    })
  }

  return (
    <Button variant="ghost" disabled={isUnavailable} onClick={handleClick}>
      {isUnavailable ? 'Full screen unavailable' : 'Full screen'}
    </Button>
  )
}
