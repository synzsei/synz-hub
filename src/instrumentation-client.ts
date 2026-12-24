import * as Sentry from "@sentry/nextjs";

import { reportOptions } from "@/lib/error-reports";

// By way of our own address, because ad blockers stop what goes to Sentry.
Sentry.init({ ...reportOptions, tunnel: "/api/problems" });
