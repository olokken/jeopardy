import { useRouter } from '@tanstack/react-router'
import { useState, useTransition } from 'react'

export type Save = ReturnType<typeof useSave>['save']

export function useSave() {
  const router = useRouter()
  const [isSaving, startSaving] = useTransition()
  const [hasFailed, setHasFailed] = useState(false)

  function save(request: () => Promise<unknown>, onSaved?: () => void) {
    setHasFailed(false)
    startSaving(async () => {
      try {
        await request()
        await router.invalidate()
        onSaved?.()
      } catch {
        setHasFailed(true)
      }
    })
  }

  return { save, isSaving, hasFailed }
}
