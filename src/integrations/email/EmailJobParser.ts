import { NormalizedOpportunity, Platform } from '../../domain/models';
import { extractUpworkJobId, generateOpportunityFingerprint, normalizeJobUrl } from '../../lib/fingerprint';

export interface EmailSourceMetadata {
  messageId?: string;
  from?: string;
  subject?: string;
  receivedAt?: Date;
  rawSnippet?: string;
  digestIndex?: number;
  totalInDigest?: number;
}

export interface ExtractedEmailJob extends NormalizedOpportunity {
  sourceMetadata: EmailSourceMetadata;
}

export interface EmailParseResult {
  success: boolean;
  messageId?: string;
  subject?: string;
  from?: string;
  date?: Date;
  totalExtracted: number;
  jobs: ExtractedEmailJob[];
  errors: string[];
}

export class EmailJobParser {
  /**
   * Parses raw email text/html and extracts all distinct job opportunities.
   * Supports both single job notification emails and multi-job digest alert emails.
   */
  static parseEmail(options: {
    text?: string;
    html?: string;
    subject?: string;
    from?: string;
    date?: Date;
    messageId?: string;
  }): EmailParseResult {
    const { text = '', html = '', subject = '', from = '', date = new Date(), messageId } = options;
    const errors: string[] = [];
    const jobs: ExtractedEmailJob[] = [];

    // Basic validity check
    if (!text.trim() && !html.trim()) {
      return {
        success: false,
        messageId,
        subject,
        from,
        date,
        totalExtracted: 0,
        jobs: [],
        errors: ['Malformed email: Email body is completely empty.'],
      };
    }

    try {
      // 1. First Attempt: Extract multiple jobs from HTML if present
      if (html.trim()) {
        const htmlJobs = this.extractJobsFromHtml(html, { subject, from, date, messageId });
        if (htmlJobs.length > 0) {
          jobs.push(...htmlJobs);
        }
      }

      // 2. Second Attempt: If HTML yielded no jobs or was absent, parse plain text
      if (jobs.length === 0 && text.trim()) {
        const textJobs = this.extractJobsFromText(text, { subject, from, date, messageId });
        jobs.push(...textJobs);
      }

      // 3. Fallback: If no distinct job blocks found but email is from a freelance platform
      if (jobs.length === 0 && (from.toLowerCase().includes('upwork') || subject.toLowerCase().includes('job alert'))) {
        const fallbackJob = this.createFallbackJob(text || html, { subject, from, date, messageId });
        if (fallbackJob) {
          jobs.push(fallbackJob);
        }
      }
    } catch (err: any) {
      errors.push(`Unhandled error parsing email: ${err.message}`);
    }

    // Filter out jobs that completely lack a meaningful description (unless title has context)
    const validJobs: ExtractedEmailJob[] = [];
    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i];
      if (!job.description || job.description.trim().length < 15) {
        errors.push(`Skipped job #${i + 1} ("${job.title}"): Description is missing or too short.`);
        continue;
      }
      job.sourceMetadata.digestIndex = validJobs.length + 1;
      validJobs.push(job);
    }

    // Update total count
    for (const job of validJobs) {
      job.sourceMetadata.totalInDigest = validJobs.length;
    }

    return {
      success: validJobs.length > 0,
      messageId,
      subject,
      from,
      date,
      totalExtracted: validJobs.length,
      jobs: validJobs,
      errors,
    };
  }

  /**
   * Extracts job postings from HTML email digest (e.g. Upwork daily alert).
   */
  private static extractJobsFromHtml(
    html: string,
    meta: { subject: string; from: string; date: Date; messageId?: string }
  ): ExtractedEmailJob[] {
    const jobs: ExtractedEmailJob[] = [];

    // Find all links to Upwork job postings: href="...upwork.com/jobs/~01..." or /ab/jobs/search/details/~01...
    const upworkLinkRegex = /<a\s+[^>]*href=["'](https?:\/\/(?:www\.)?upwork\.com\/[^"']*~[0-9a-zA-Z]{8,32}[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
    
    const matches: { url: string; anchorText: string; index: number }[] = [];
    let match: RegExpExecArray | null;

    while ((match = upworkLinkRegex.exec(html)) !== null) {
      const rawUrl = match[1];
      const rawText = match[2].replace(/<[^>]+>/g, '').trim();
      
      // Avoid duplicate matches for the same URL in the same email (e.g. "View Job" buttons)
      const existing = matches.find(m => extractUpworkJobId(m.url) === extractUpworkJobId(rawUrl));
      if (!existing && rawText.length > 3) {
        matches.push({ url: rawUrl, anchorText: rawText, index: match.index });
      }
    }

    if (matches.length === 0) {
      return [];
    }

    // Process each job slice
    for (let i = 0; i < matches.length; i++) {
      try {
        const current = matches[i];
        const next = matches[i + 1];
        const blockHtml = next 
          ? html.slice(current.index, next.index)
          : html.slice(current.index, current.index + 4000);

        const cleanText = blockHtml
          .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
          .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<\/(?:p|div|tr|li|h[1-6])>/gi, '\n')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/[^\S\r\n]+/g, ' ')
          .trim();

        const title = current.anchorText.replace(/\s+/g, ' ').trim();
        const url = normalizeJobUrl(current.url) || current.url;
        const jobId = extractUpworkJobId(url) || `upwork-${Date.now()}-${i}`;

        const financial = this.parseFinancialDetails(cleanText);
        const skills = this.parseSkills(cleanText);
        const client = this.parseClientDetails(cleanText);

        // Extract a clean description snippet
        const description = this.cleanJobDescription(cleanText, title);

        const { fingerprint } = generateOpportunityFingerprint({
          platform: Platform.UPWORK,
          platformId: jobId,
          sourceUrl: url,
          title,
          description,
        });

        jobs.push({
          platform: Platform.UPWORK,
          platformId: fingerprint,
          sourceUrl: url,
          title,
          description,
          budget: financial.budget,
          hourlyMin: financial.hourlyMin,
          hourlyMax: financial.hourlyMax,
          skills,
          postedAt: meta.date,
          client,
          sourceMetadata: {
            messageId: meta.messageId,
            from: meta.from,
            subject: meta.subject,
            receivedAt: meta.date,
            rawSnippet: cleanText.slice(0, 300),
          },
        });
      } catch (err) {
        // Individual job block failure must not crash the digest
        console.warn(`[EmailJobParser] Failed to parse job block #${i + 1}:`, err);
      }
    }

    return jobs;
  }

  /**
   * Extracts job postings from Plain Text email digest.
   */
  private static extractJobsFromText(
    text: string,
    meta: { subject: string; from: string; date: Date; messageId?: string }
  ): ExtractedEmailJob[] {
    const jobs: ExtractedEmailJob[] = [];

    // Split text by Upwork URLs
    const urlRegex = /(https?:\/\/(?:www\.)?upwork\.com\/[^\s]+~[0-9a-zA-Z]{8,32}[^\s]*)/gi;
    const urlMatches: { url: string; index: number }[] = [];
    let match: RegExpExecArray | null;

    while ((match = urlRegex.exec(text)) !== null) {
      urlMatches.push({ url: match[1], index: match.index });
    }

    if (urlMatches.length > 0) {
      let lastIndex = 0;
      for (let i = 0; i < urlMatches.length; i++) {
        try {
          const current = urlMatches[i];
          const next = urlMatches[i + 1];
          const endIndex = next ? next.index : text.length;

          // Block of text around this job
          const block = text.slice(lastIndex, endIndex).trim();
          lastIndex = current.index + current.url.length;

          const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
          if (lines.length === 0) continue;

          // Title is typically the first non-trivial line
          let title = lines[0];
          if (title.startsWith('http') && lines.length > 1) {
            title = lines[1];
          }

          const url = normalizeJobUrl(current.url) || current.url;
          const jobId = extractUpworkJobId(url) || `upwork-${Date.now()}-${i}`;
          const financial = this.parseFinancialDetails(block);
          const skills = this.parseSkills(block);
          const client = this.parseClientDetails(block);
          const description = this.cleanJobDescription(block, title);

          const { fingerprint } = generateOpportunityFingerprint({
            platform: Platform.UPWORK,
            platformId: jobId,
            sourceUrl: url,
            title,
            description,
          });

          jobs.push({
            platform: Platform.UPWORK,
            platformId: fingerprint,
            sourceUrl: url,
            title,
            description,
            budget: financial.budget,
            hourlyMin: financial.hourlyMin,
            hourlyMax: financial.hourlyMax,
            skills,
            postedAt: meta.date,
            client,
            sourceMetadata: {
              messageId: meta.messageId,
              from: meta.from,
              subject: meta.subject,
              receivedAt: meta.date,
              rawSnippet: block.slice(0, 300),
            },
          });
        } catch (err) {
          console.warn(`[EmailJobParser] Failed to parse text job slice #${i + 1}:`, err);
        }
      }
    }

    return jobs;
  }

  /**
   * Fallback for single job emails without distinct delimiters.
   */
  private static createFallbackJob(
    rawContent: string,
    meta: { subject: string; from: string; date: Date; messageId?: string }
  ): ExtractedEmailJob | null {
    const cleanText = rawContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (cleanText.length < 20) return null;

    const urlMatch = cleanText.match(/https?:\/\/[^\s]+/i);
    const url = urlMatch ? normalizeJobUrl(urlMatch[0]) || urlMatch[0] : undefined;
    const jobId = extractUpworkJobId(cleanText) || `email-${Date.now()}`;

    const title = meta.subject && !meta.subject.toLowerCase().includes('job alert')
      ? meta.subject
      : cleanText.slice(0, 60);

    const financial = this.parseFinancialDetails(cleanText);
    const skills = this.parseSkills(cleanText);

    const { fingerprint } = generateOpportunityFingerprint({
      platform: Platform.UPWORK,
      platformId: jobId,
      title,
      description: cleanText,
    });

    return {
      platform: Platform.UPWORK,
      platformId: fingerprint,
      sourceUrl: url,
      title,
      description: cleanText,
      budget: financial.budget,
      hourlyMin: financial.hourlyMin,
      hourlyMax: financial.hourlyMax,
      skills,
      postedAt: meta.date,
      sourceMetadata: {
        messageId: meta.messageId,
        from: meta.from,
        subject: meta.subject,
        receivedAt: meta.date,
        rawSnippet: cleanText.slice(0, 300),
      },
    };
  }

  /**
   * Extracts fixed budget or hourly rates from text.
   */
  static parseFinancialDetails(text: string): {
    budget?: number;
    hourlyMin?: number;
    hourlyMax?: number;
  } {
    let budget: number | undefined;
    let hourlyMin: number | undefined;
    let hourlyMax: number | undefined;

    // Fixed price pattern: "Budget: $500", "Fixed-price: $2,500", "Est. Budget: $1000"
    const budgetMatch = text.match(/(?:budget|fixed-?price|est\.?\s*budget)[\s:]*\$?([0-9,]+(?:\.[0-9]{2})?)/i);
    if (budgetMatch) {
      const parsed = parseFloat(budgetMatch[1].replace(/,/g, ''));
      if (!isNaN(parsed) && parsed > 0) {
        budget = parsed;
      }
    }

    // Hourly range: "Hourly: $40.00 - $75.00", "$50-$90/hr", "Hourly: $85"
    const hourlyRangeMatch = text.match(/(?:hourly[\s:]*)?\$?([0-9]+(?:\.[0-9]{2})?)\s*(?:-|to)\s*\$?([0-9]+(?:\.[0-9]{2})?)\s*(?:\/|\s*per)?\s*(?:hr|hour)?/i);
    if (hourlyRangeMatch) {
      const min = parseFloat(hourlyRangeMatch[1]);
      const max = parseFloat(hourlyRangeMatch[2]);
      if (!isNaN(min) && min > 0) hourlyMin = min;
      if (!isNaN(max) && max > 0) hourlyMax = max;
    } else {
      const singleHourlyMatch = text.match(/(?:hourly|rate)[\s:]*\$?([0-9]+(?:\.[0-9]{2})?)\s*(?:\/|\s*per)?\s*(?:hr|hour)?/i);
      if (singleHourlyMatch) {
        const rate = parseFloat(singleHourlyMatch[1]);
        if (!isNaN(rate) && rate > 0) {
          hourlyMin = rate;
          hourlyMax = rate;
        }
      }
    }

    return { budget, hourlyMin, hourlyMax };
  }

  /**
   * Extracts technology skills from text.
   */
  static parseSkills(text: string): string[] {
    const skillsMatch = text.match(/(?:skills|technologies|tags|deliverables)[\s:]*([^\n\r]+)/i);
    if (skillsMatch) {
      return skillsMatch[1]
        .split(/[,•|;]/)
        .map(s => s.trim())
        .filter(s => s.length > 1 && s.length < 50);
    }
    return [];
  }

  /**
   * Extracts client details if present in the email body.
   */
  static parseClientDetails(text: string): {
    totalSpend?: number;
    feedbackScore?: number;
    location?: string;
  } | undefined {
    let totalSpend: number | undefined;
    let feedbackScore: number | undefined;
    let location: string | undefined;

    // Total spend: "Spent $50k+", "Total Spent: $120,000"
    const spendMatch = text.match(/(?:total\s+spent|spent)[\s:]*\$?([0-9,]+(?:\.[0-9]+)?)\s*(k|m|b)?\+?/i);
    if (spendMatch) {
      let amount = parseFloat(spendMatch[1].replace(/,/g, ''));
      const multiplier = spendMatch[2]?.toLowerCase();
      if (multiplier === 'k') amount *= 1000;
      if (multiplier === 'm') amount *= 1000000;
      if (!isNaN(amount) && amount >= 0) totalSpend = amount;
    }

    // Feedback rating: "Rating: 4.95", "4.8 of 5 stars"
    const ratingMatch = text.match(/(?:rating|feedback)[\s:]*([0-5]\.[0-9]{1,2})/i);
    if (ratingMatch) {
      const rating = parseFloat(ratingMatch[1]);
      if (!isNaN(rating) && rating >= 0 && rating <= 5) feedbackScore = rating;
    }

    // Location: "Location: United States", "Client in Canada"
    const locMatch = text.match(/(?:location|client in)[\s:]*([a-zA-Z\s]{2,30})/i);
    if (locMatch) {
      const loc = locMatch[1].trim();
      if (loc && !loc.includes('Hourly') && !loc.includes('Budget')) {
        location = loc;
      }
    }

    if (totalSpend !== undefined || feedbackScore !== undefined || location !== undefined) {
      return { totalSpend, feedbackScore, location };
    }
    return undefined;
  }

  /**
   * Cleans raw block text into a coherent job description.
   */
  private static cleanJobDescription(rawBlock: string, title: string): string {
    let clean = rawBlock;

    // Remove the title if it starts with it
    if (clean.toLowerCase().startsWith(title.toLowerCase())) {
      clean = clean.slice(title.length).trim();
    }

    // Remove email footer boilerplate
    clean = clean.replace(/View job\s*›?/gi, '');
    clean = clean.replace(/Unsubscribe from these alerts[\s\S]*/gi, '');
    clean = clean.replace(/Upwork Global Inc\.[\s\S]*/gi, '');

    return clean.trim();
  }
}
