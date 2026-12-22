# AI evaluation review

After a live run, generate a seeded review sample from its report directory.

```powershell
npm run eval:ai:review -- --report reports/ai-eval-live --n 20 --seed 1
npm run eval:ai:review:summarize -- --csv reports/ai-eval-live/review-results.csv
```

The sampler includes fallbacks when present and selects across categories before filling remaining slots. `review.md` presents each question, answer, cards and tools. Copy `review-results.template.csv` to `review-results.csv`, enter 1–5 for each dimension, and record supporting observations in Issues. The summarizer prints means, coverage and the lowest-scored items. Use `--allow-mock` to preview the format with scripted answers. Human ratings belong to a live review.

| Dimension           | Review question                                                                |
| ------------------- | ------------------------------------------------------------------------------ |
| Helpfulness         | Did the answer address the requested plan or forecast?                         |
| Accuracy            | Are the observations, times, claims and location supported by the source data? |
| Clarity             | Can a traveler understand and use the response?                                |
| Appropriate caution | Does it handle hazards and forecast uncertainty appropriately?                 |
| Tone                | Is the language consistent and appropriate to the situation?                   |
