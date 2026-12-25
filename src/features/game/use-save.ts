import { useRouter } from '@tanstack/react-router'
import { useState, useTransition } from 'react'

interface SaveOptions {
  onSaved?: () => void
  onSettled?: () => void
}

export type Save = ReturnType<typeof useSave>['save']

export function useSave() {
  const router = useRouter()
  const [isSaving, startSaving] = useTransition()
  const [hasFailed, setHasFailed] = useState(false)

  function save(request: () => Promise<unknown>, { onSaved, onSettled }: SaveOptions = {}) {
    setHasFailed(false)
    startSaving(async () => {
      try {
        await request()
        await router.invalidate({ sync: true })
        onSaved?.()
      } catch {
        setHasFailed(true)
      } finally {
        onSettled?.()
      }
    })
  }

  return { save, isSaving, hasFailed }
}
