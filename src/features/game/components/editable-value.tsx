import type { ComponentProps, FocusEvent, KeyboardEvent } from 'react'
import { Input } from '@/components/ui/input'

interface EditableValueProps extends Pick<
  ComponentProps<'input'>,
  'className' | 'maxLength' | 'inputMode'
> {
  label: string
  value: string
  isValid: (value: string) => boolean
  onSave: (value: string) => void
}

export function EditableValue({ label, value, isValid, onSave, ...props }: EditableValueProps) {
  function handleBlur({ currentTarget }: FocusEvent<HTMLInputElement>) {
    const newValue = currentTarget.value.trim()
    if (newValue === value) return
    if (!isValid(newValue)) {
      currentTarget.value = value
      return
    }
    onSave(newValue)
  }

  function handleKeyDown({ key, currentTarget }: KeyboardEvent<HTMLInputElement>) {
    if (key === 'Enter') currentTarget.blur()
  }

  return (
    <Input
      key={value}
      aria-label={label}
      defaultValue={value}
      autoComplete="off"
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      {...props}
    />
  )
}
