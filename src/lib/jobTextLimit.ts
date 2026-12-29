// True limits in code: API accepts up to 50,000 chars
// (src/app/api/opportunities/analyze/route.ts); the job-reading step
// reads the first 20,000 chars (JobIntelligenceAgent slice).
export const JOB_TEXT_MAX_CHARS = 50000;
export const JOB_TEXT_FULL_READ_CHARS = 20000;
