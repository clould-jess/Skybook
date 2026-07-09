import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class NotificationsService {
  private emailsDir = path.join(__dirname, '..', '..', 'static', 'emails');

  constructor() {
    // Ensure emails directory exists
    if (!fs.existsSync(this.emailsDir)) {
      fs.mkdirSync(this.emailsDir, { recursive: true });
    }
  }

  async sendEmail(to: string, subject: string, htmlContent: string, attachments?: { filename: string; path: string }[]) {
    console.log(`[EMAIL SENDING] to: ${to} | Subject: ${subject}`);
    
    // Save email to static HTML file so we can view it in testing
    const filename = `email-${Date.now()}-${to.replace(/[@.]/g, '_')}.html`;
    const filepath = path.join(this.emailsDir, filename);
    
    let htmlWithMetadata = `
      <div style="background: #f3f4f6; padding: 20px; font-family: sans-serif;">
        <div style="background: white; max-width: 600px; margin: 0 auto; padding: 20px; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">
          <div style="border-bottom: 2px solid #3b82f6; padding-bottom: 10px; margin-bottom: 20px;">
            <p><strong>To:</strong> ${to}</p>
            <p><strong>Subject:</strong> ${subject}</p>
            ${attachments ? `<p><strong>Attachments:</strong> ${attachments.map(a => a.filename).join(', ')}</p>` : ''}
          </div>
          <div>
            ${htmlContent}
          </div>
        </div>
      </div>
    `;

    fs.writeFileSync(filepath, htmlWithMetadata);
    console.log(`[EMAIL SENT] Preview email HTML file at: http://localhost:3001/static/emails/${filename}`);
    
    return {
      success: true,
      previewUrl: `http://localhost:3001/static/emails/${filename}`,
    };
  }
}
