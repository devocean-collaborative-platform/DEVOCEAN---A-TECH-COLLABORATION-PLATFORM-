import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://566eb726779a388146d7958831e32aa3@o4511127384752128.ingest.de.sentry.io/4511127386325072",

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: 1,

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,
});
