# Monitoring the demo

- Open Render → Logs and Metrics. Search startup logs by commit and instance, then a request using X-Request-Id. Check repeated restarts, sustained memory near the plan limit, API latency, 429s and upstream errors. Rate-limit validation should use normal traffic from two clients with no raw addresses in the app log.
- Open Neon → Monitoring and Usage. Track compute hours, DB size, connection pressure, readiness query latency and restore history. Check whether unexpected traffic prevents scale-to-zero.
- Open Google AI Studio and Maps Platform for model quotas, errors, request counts and any enabled billing budgets. Disable AI in configuration during a cost incident. Browser Maps keys are referrer-restricted and subject to separate quotas.
- In GitHub, check deployment summaries and the synthetic monitor. Two consecutive failed synthetic checks open or update a tracking issue. Six-hour cadence allows cold starts and accepts up to 120 seconds to wake. Frequent uptime polling can prevent a free instance from sleeping and change observed latency and costs.
- Optional Vercel analytics can monitor warm navigations after checking the plan and privacy settings. Record time to the selected-location hero, request success fraction and the number of samples. One synthetic pass does not establish 95% reliability.
