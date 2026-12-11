import { useState } from 'react'

type CopyButtonProps = {
  text: string
  label?: string
}

//copies text to the clipboard and briefly shows "Copied" as confirmation
export default function CopyButton({ text, label = 'Copy' }: CopyButtonProps) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <button type="button" className="copy-button" onClick={handleCopy} disabled={!text}>
      {copied ? 'Copied' : label}
    </button>
  )
}