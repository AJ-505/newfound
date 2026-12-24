import { useState } from 'react'
import { errorText } from '#/shell/errors'

export function useCheckout(start: () => Promise<{ url: string }>) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pay = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const { url } = await start()
      window.location.assign(url)
    } catch (caught) {
      setError(errorText(caught))
      setBusy(false)
    }
  }
  return { busy, error, pay }
}
