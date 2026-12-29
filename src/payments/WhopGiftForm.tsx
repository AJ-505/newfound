import { useState } from 'react'
import { useAction } from 'convex/react'
import { api } from '../../convex/_generated/api'
import {
  koboFromUsdCents,
  parseUsdCents,
  showNaira,
  showUsd,
  WHOP_GIFT_DEFAULT,
  WHOP_GIFT_MAX_CENTS,
  WHOP_GIFT_MIN_CENTS,
  WHOP_GIFT_PRESETS,
  whopGiftCharge,
} from '../../convex/money'
import { FORM } from '#/gifts/copy'
import { Choice } from './Choice'
import { useCheckout } from './useCheckout'
import type { GiftTarget } from './GiftForm'

type Kind = 'tip' | 'personal'

export function WhopGiftForm({
  creator,
  test,
  referrer,
}: {
  creator: GiftTarget
  test: boolean
  referrer?: string
}) {
  const startWhopGift = useAction(api.payments.startWhopGift)
  const [kind, setKind] = useState<Kind>('tip')
  const [amount, setAmount] = useState(WHOP_GIFT_DEFAULT)
  const [workId, setWorkId] = useState(creator.works[0]?.id ?? '')
  const [forName, setForName] = useState('')
  const [greeting, setGreeting] = useState('')
  const [showName, setShowName] = useState(false)
  const [wallName, setWallName] = useState('')
  const personal = kind === 'personal' && creator.works.length > 0
  const canGiftWork = creator.works.length > 0
  const cents = parseUsdCents(amount)
  const quote =
    cents !== null &&
    cents >= WHOP_GIFT_MIN_CENTS &&
    cents <= WHOP_GIFT_MAX_CENTS
      ? whopGiftCharge(cents)
      : null
  const naira = quote ? showNaira(koboFromUsdCents(quote.giftCents)) : null
  const { busy, error, pay } = useCheckout(() =>
    startWhopGift({
      creatorId: creator.id,
      kind: personal ? 'personal' : 'tip',
      amount,
      ...(personal ? { workId, forName, greeting } : {}),
      ...(showName ? { publicName: wallName } : {}),
      ...(referrer ? { referrer } : {}),
    }),
  )

  return (
    <form
      className="studio-form"
      onSubmit={(event) => {
        event.preventDefault()
        void pay()
      }}
    >
      {canGiftWork ? (
        <div className="choices">
          <Choice
            chosen={!personal}
            text={FORM.cashChoice}
            onChoose={() => setKind('tip')}
          />
          <Choice
            chosen={personal}
            text={FORM.workChoice}
            onChoose={() => setKind('personal')}
          />
        </div>
      ) : null}
      <p className="studio-lead">
        {personal
          ? FORM.personalLead(creator.name)
          : FORM.tipLead(creator.name)}
      </p>
      {personal ? (
        <>
          <label>
            <span>Work</span>
            <select
              value={workId}
              onChange={(event) => setWorkId(event.target.value)}
            >
              {creator.works.map((work) => (
                <option key={work.id} value={work.id}>
                  {work.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Who is it for?</span>
            <input
              value={forName}
              maxLength={60}
              required
              onChange={(event) => setForName(event.target.value)}
            />
          </label>
          <label>
            <span>Greeting</span>
            <textarea
              value={greeting}
              maxLength={300}
              rows={3}
              onChange={(event) => setGreeting(event.target.value)}
            />
          </label>
        </>
      ) : null}
      <div className="choices">
        {WHOP_GIFT_PRESETS.map((value) => (
          <Choice
            key={value}
            chosen={amount === value}
            text={`$${value}`}
            onChoose={() => setAmount(value)}
          />
        ))}
      </div>
      <label>
        <span>{FORM.whopAmountLabel}</span>
        <input
          value={amount}
          inputMode="decimal"
          required
          aria-describedby={quote ? 'whop-quote' : undefined}
          onChange={(event) => setAmount(event.target.value)}
        />
      </label>
      <p className="form-note">
        {naira
          ? FORM.whopAmountHelper(naira)
          : FORM.whopRange(
              showUsd(WHOP_GIFT_MIN_CENTS),
              showUsd(WHOP_GIFT_MAX_CENTS),
            )}
      </p>
      {quote ? (
        <p className="form-note" id="whop-quote" aria-live="polite">
          {FORM.giftBreakdown(
            showUsd(quote.giftCents),
            showUsd(quote.platformCents),
            showUsd(quote.feeCents),
            showUsd(quote.chargeCents),
          )}
        </p>
      ) : null}
      <label className="check">
        <input
          type="checkbox"
          checked={showName}
          onChange={(event) => setShowName(event.target.checked)}
        />
        <span>{FORM.nameLabel}</span>
      </label>
      <p className="form-note">{FORM.nameHelper(creator.name)}</p>
      {showName ? (
        <label>
          <span>{FORM.nameFieldLabel}</span>
          <input
            value={wallName}
            minLength={2}
            maxLength={24}
            required
            placeholder={FORM.namePlaceholder}
            onChange={(event) => setWallName(event.target.value)}
          />
        </label>
      ) : null}
      <p className="form-note">{FORM.share(creator.name)}</p>
      <p className="form-note">{FORM.whopLead}</p>
      {test ? <p className="test-note">{FORM.whopTestNote}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
      <div className="actions">
        <button className="main-action" type="submit" disabled={busy}>
          {busy
            ? FORM.whopBusy
            : FORM.whopSubmit(quote ? showUsd(quote.chargeCents) : '')}
        </button>
      </div>
    </form>
  )
}
