import { useState } from 'react'
import { type Shipment } from '../api/client'
import { buildBookingEmail } from '../utils/bookingEmail'
import CopyButton from './CopyButton'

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
        <CopyButton text={body} label="Copy message" />
        <a className="details-panel__action" href={mailto}>
          Open in email app
        </a>
      </div>
    </div>
  )
}