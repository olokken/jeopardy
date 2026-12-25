import { Link } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'

export function DisplayLink({ code }: { code: string }) {
  return (
    <Button asChild variant="outline">
      <Link to="/games/$code/display" params={{ code }} target="_blank" rel="noopener noreferrer">
        Open display
      </Link>
    </Button>
  )
}
