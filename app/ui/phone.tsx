import type { Handle } from 'remix/component'

/** Digits and "+" only, for tel: and sms: links. */
function dialable(phone: string): string {
  return phone.replace(/[^0-9+]/g, '')
}

/** A phone number one taps to call, then « SMS ». */
export function PhoneLinks(handle: Handle<{ phone: string }>) {
  return () => {
    const { phone } = handle.props
    return (
      <>
        <a href={`tel:${dialable(phone)}`}>{phone}</a> · <a href={`sms:${dialable(phone)}`}>SMS</a>
      </>
    )
  }
}
