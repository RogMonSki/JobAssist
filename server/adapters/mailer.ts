import nodemailer from 'nodemailer'
import config from '../config.js'

export interface EmailMessage {
  to: string
  subject: string
  text: string
  html: string
}

const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email'
const REQUEST_TIMEOUT_MS = 15_000

function brevoSender(apiKey: string): (message: EmailMessage) => Promise<void> {
  const { name, email } = config.emailFrom
  const sender = name ? { name, email } : { email }

  return async (message) => {
    const res = await fetch(BREVO_SEND_URL, {
      method: 'POST',
      headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender,
        to: [{ email: message.to }],
        subject: message.subject,
        textContent: message.text,
        htmlContent: message.html,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (!res.ok) {
      const detail = await res.text().catch(() => '')
      throw new Error(`Brevo send failed: ${res.status} ${detail.slice(0, 300)}`)
    }
  }
}

function smtpSender(url: string): (message: EmailMessage) => Promise<void> {
  const transporter = nodemailer.createTransport(url)
  const { name, email } = config.emailFrom
  const from = name ? { name, address: email } : email

  return async (message) => {
    await transporter.sendMail({ from, ...message })
  }
}

const transport = config.emailTransport
const send = transport.kind === 'brevo' ? brevoSender(transport.apiKey) : smtpSender(transport.url)

export async function sendEmail(message: EmailMessage): Promise<void> {
  await send(message)
}
