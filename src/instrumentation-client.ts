import * as Sentry from "@sentry/nextjs";

import { reportOptions } from "@/lib/error-reports";

Sentry.init(reportOptions);
