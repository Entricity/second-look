// Matches a Java exception class prefix such as "java.util.concurrent.TimeoutException: ".
const JAVA_EXCEPTION_PREFIX = /^(?:[a-z_$][\w$]*\.)+[A-Z][\w$]*(?:Exception|Error):\s*/

function errorCode(error: unknown) {
  return error !== null && typeof error === 'object' && 'code' in error ? String((error as { code: unknown }).code) : ''
}

function rawMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message
  }
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message)
  }
  if (typeof error === 'string' && error.trim().length > 0) {
    return error
  }
  return ''
}

/** Error text for the UI. Mobile Wallet Adapter failures become plain English instead of Java exception text. */
export function formatError(error: unknown) {
  const code = errorCode(error)
  const message = rawMessage(error)

  if (code === 'ERROR_WALLET_NOT_FOUND') {
    return 'No Solana wallet app found on this phone. Install one (Seed Vault Wallet on Seeker, Phantom or Solflare) and try again.'
  }
  if (code === '-1') {
    return 'Your wallet declined the request.'
  }
  if (code === '-3') {
    return 'Your wallet declined to sign.'
  }
  if (code === '-4') {
    return 'Your wallet signed but could not send the transaction. Try again.'
  }
  if (code === 'ERROR_SESSION_TIMEOUT' || /TimeoutException|Timed out waiting for response/i.test(message)) {
    return 'Your wallet didn’t approve the request, or stopped responding. Try again.'
  }
  if (code === 'ERROR_SESSION_CLOSED') {
    return 'The wallet session closed before it finished. Try again.'
  }
  return message ? message.replace(JAVA_EXCEPTION_PREFIX, '') : 'Unknown error occurred'
}
