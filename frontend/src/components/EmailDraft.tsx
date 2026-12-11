import { useState } from 'react'
import { buildBookingEmail } from '../utils/bookingEmail'
import CopyButton from './CopyButton'
import { ApiError, sendShipmentEmail, type Shipment } from '../api/client'

type EmailDraftProps = {
  shipment: Shipment
}

//an editable email, pre-filled from the order
export default function EmailDraft({ shipment }: EmailDraftProps) {
  const draft = buildBookingEmail(shipment)
  const [to, setTo] = useState(draft.to)
  const [subject, setSubject] = useState(draft.subject)
  const [body, setBody] = useState(draft.body)

  //mailto: opens the user's email app with these filled in; special characters must be encoded
  const mailto =
    `mailto:${encodeURIComponent(to.trim())}` +
    `?subject=${encodeURIComponent(subject)}` +
    `&body=${encodeURIComponent(body)}`
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)

  async function handleSend() {
    setSending(true)
    setResult(null)
    try {
      await sendShipmentEmail(shipment.orderkey, { subject, body })
      setResult({ ok: true, text: 'Sent to the shipping list.' })
    } catch (err) {
      setResult({
        ok: false,
        text: err instanceof ApiError ? err.message : "Couldn't reach the backend.",
      })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="email-draft">
      <label className="email-draft__field">
        To
        <input
          type="email"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          placeholder="carrier@example.com"
        />
      </label>

      <label className="email-draft__field">
        Subject
        <input value={subject} onChange={(e) => setSubject(e.target.value)} />
      </label>

      <label className="email-draft__field">
        Message
        <textarea rows={14} value={body} onChange={(e) => setBody(e.target.value)} />
      </label>

      <div className="email-draft__actions">
        <div className="email-draft__secondary">
          <CopyButton text={body} label="Copy message" />
          <a className="copy-button" href={mailto}>
            Open in email app
          </a>
        </div>
        <button
          type="button"
          className="details-panel__action email-draft__send"
          onClick={handleSend}
          disabled={sending || !body.trim()}
        >
          {sending ? 'Sending…' : 'Send to shipping list'}
        </button>
      </div>

      <p className="email-draft__note">
        Send goes from Bloem's account to the approved shipping list. "To" is only used by Open in
        email app.
      </p>

      {result && (
        <p className={`email-draft__result ${result.ok ? 'is-ok' : 'is-error'}`}>{result.text}</p>
      )}
    </div>
  )
}