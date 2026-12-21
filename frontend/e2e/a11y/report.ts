import type { Reporter } from '@playwright/test/reporter';
import { generateReport } from '../../scripts/a11y-report.mjs';

export default class AuditReporter implements Reporter {
  async onEnd() {
    await generateReport(process.env.AUDIT_RUN ?? 'latest', process.env.AUDIT_RUN_ID);
  }
}
