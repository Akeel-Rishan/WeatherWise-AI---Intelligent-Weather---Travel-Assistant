# Costs and limits

- **Vercel Hobby** is for personal, non-commercial use. Builds share Hobby’s applicable deployment and concurrency limits. Review usage before offering the demo publicly. [Terms](https://vercel.com/legal/terms) · [Git deployment limits](https://vercel.com/docs/git)
- **Render Free web service** has 512 MB and 0.1 CPU. Render sleeps the service after 15 minutes idle, quotes about a minute to wake, and grants 750 free instance hours per workspace per month. The local filesystem is ephemeral. Build minutes and outbound bandwidth are metered separately. [Free hosting limits](https://render.com/docs/free) · [Compute plans](https://render.com/docs/compute-plans)
- **Neon Free** currently includes 100 CU-hours and 1 GB of Postgres storage per project, with scale to zero after five minutes idle. Free PITR reaches up to six hours subject to the change-history limit. Review the console’s usage and restore window for the actual account. [Neon plans](https://neon.com/docs/introduction/plans)
- **Gemini** and **Google Maps** have independent quota and billing settings. A Render restart resets per-process AI counters. Set provider-level quotas and use the kill switch if needed.

The six-hour smoke schedule samples availability and expected wake behavior. It is deliberately infrequent and does not promise continuous uptime.
