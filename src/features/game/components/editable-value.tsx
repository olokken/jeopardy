import { useState, type ComponentProps, type KeyboardEvent } from 'react'
import { Input } from '@/components/ui/input'

interface EditableValueProps extends Pick<ComponentProps<'input'>, 'className' | 'maxLength'> {
  label: string
  value: string
  isValid: (value: string) => boolean
  onSave: (value: string, onSettled: () => void) => void
}

export function EditableValue({ label, value, isValid, onSave, ...props }: EditableValueProps) {
  const [draft, setDraft] = useState<string | null>(null)

  function handleBlur() {
    const newValue = draft?.trim() ?? value
    if (newValue === value || !isValid(newValue)) {
      setDraft(null)
      return
    }
    onSave(newValue, () => setDraft((current) => (current === draft ? null : current)))
  }

  function handleKeyDown({ key, currentTarget }: KeyboardEvent<HTMLInputElement>) {
    if (key === 'Enter') currentTarget.blur()
  }

  return (
    <Input
      aria-label={label}
      value={draft ?? value}
      autoComplete="off"
      onChange={({ currentTarget }) => setDraft(currentTarget.value)}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      {...props}
    />
  )
}
