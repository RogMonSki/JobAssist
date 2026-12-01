import nodemailer from 'nodemailer'
import config from '../config.js'

export interface EmailMessage {
  to: string
  subject: string
  text: string
  html: string
}

const transporter = nodemailer.createTransport(config.smtpUrl)

export async function sendEmail(message: EmailMessage): Promise<void> {
  await transporter.sendMail({ from: config.emailFrom, ...message })
}
