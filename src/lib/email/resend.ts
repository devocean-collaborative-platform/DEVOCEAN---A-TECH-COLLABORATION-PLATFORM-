import { Resend } from 'resend'

const resendApiKey = process.env.RESEND_API_KEY
export const resend = resendApiKey ? new Resend(resendApiKey) : null
const FROM_EMAIL = process.env.EMAIL_FROM || 'noreply@devocean.com'
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://devocean.com'

function baseHtml(content: string): string {
  return (
    '<!DOCTYPE html>' +
    '<html lang="en">' +
    '<head><style>' +
    'body{font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;background-color:#060606;color:#ffffff;padding:20px;}' +
    '.container{max-width:600px;margin:0 auto;background-color:#111111;padding:30px;border-radius:12px;border:1px solid #333;}' +
    '.logo{color:#a352ff;font-weight:900;font-size:24px;margin-bottom:20px;text-decoration:none;display:inline-block;}' +
    '.content{line-height:1.6;font-size:16px;color:#dddddd;}' +
    'h1{font-size:20px;font-weight:800;color:#ffffff;margin-top:0;}' +
    'a.button{display:inline-block;padding:12px 24px;background-color:#a352ff;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;margin-top:20px;}' +
    '.footer{margin-top:30px;font-size:12px;color:#666666;text-align:center;}' +
    '</style></head>' +
    '<body><div class="container">' +
    '<a href="' + APP_URL + '" class="logo">DEVOCEAN</a>' +
    '<div class="content">' + content + '</div>' +
    '<div class="footer">You\'re receiving this because you have email notifications enabled on DEVOCEAN.<br>You can opt-out anytime in your account settings.</div>' +
    '</div></body></html>'
  )
}

export async function sendEmail({ to, subject, html }: { to: string; subject: string; html: string }) {
  if (!resend) {
    console.warn('Resend API key missing. Email not sent.', { to, subject })
    return
  }
  try {
    const { data, error } = await resend.emails.send({
      from: 'DEVOCEAN <' + FROM_EMAIL + '>',
      to,
      subject,
      html: baseHtml(html),
    })
    if (error) {
      console.error('Failed to send email:', error)
    }
    return data
  } catch (error) {
    console.error('Error sending email via Resend:', error)
  }
}

// Event 1: New Build Post — notify followers
export function getNewBuildPostEmailHtml(authorName: string, postTitle: string, postUrl: string): string {
  return (
    '<h1>New Build Post from ' + authorName + '</h1>' +
    '<p>' + authorName + ' just published a new update on their build feed:</p>' +
    '<p><strong>' + postTitle + '</strong></p>' +
    '<a href="' + postUrl + '" class="button">View Build Post</a>'
  )
}

// Event 2: New DM — notify receiver
export function getNewDMEmailHtml(senderName: string, messagePreview: string, chatUrl: string): string {
  const safe = messagePreview.length > 200 ? messagePreview.substring(0, 200) + '...' : messagePreview
  return (
    '<h1>New Message from ' + senderName + '</h1>' +
    '<p>' + senderName + ' sent you a direct message:</p>' +
    '<blockquote style="border-left:4px solid #a352ff;padding-left:15px;margin-left:0;font-style:italic;color:#bbb;">' +
    '"' + safe + '"' +
    '</blockquote>' +
    '<a href="' + chatUrl + '" class="button">Reply in DEVOCEAN</a>'
  )
}

// Event 3: Collaboration Request — notify receiver
export function getCollabRequestEmailHtml(senderName: string, workspaceName: string, requestUrl: string): string {
  return (
    '<h1>New Collaboration Request</h1>' +
    '<p><strong>' + senderName + '</strong> wants to collaborate with you on <strong>' + workspaceName + '</strong>.</p>' +
    '<a href="' + requestUrl + '" class="button">View Request</a>'
  )
}

// Event 4: Expertise Hub Application — notify post owner
export function getApplicationEmailHtml(applicantName: string, roleTitle: string, projectName: string, applicationUrl: string): string {
  return (
    '<h1>New Application Received</h1>' +
    '<p><strong>' + applicantName + '</strong> applied for the open role: <strong>' + roleTitle + '</strong> in your project <strong>' + projectName + '</strong>.</p>' +
    '<a href="' + applicationUrl + '" class="button">Review Application</a>'
  )
}

// Event 5: I Can Help — notify post author
export function getHelpOfferEmailHtml(helperName: string, postTitle: string, profileUrl: string): string {
  return (
    '<h1>Someone offered to help!</h1>' +
    '<p><strong>' + helperName + '</strong> clicked &quot;I Can Help&quot; on your recent build post:</p>' +
    '<p><strong>' + postTitle + '</strong></p>' +
    '<p>Reach out to them to start collaborating.</p>' +
    '<a href="' + profileUrl + '" class="button">Message ' + helperName + '</a>'
  )
}
