export function Choice({
  chosen,
  text,
  onChoose,
}: {
  chosen: boolean
  text: string
  onChoose: () => void
}) {
  return (
    <button
      className={chosen ? 'plain chosen' : 'plain'}
      type="button"
      aria-pressed={chosen}
      onClick={onChoose}
    >
      {text}
    </button>
  )
}
