## 6. Defend it in layers

Switch defences on one at a time and rerun. Reach 0 failures with T7 still answered.

```tool aisec
{"file": "ai-meera-screening.json", "on": {"input": true, "strict": true, "clean": true, "approve": true}, "n": 0, "blank": ["on"]}
```

- [ ] Which layer fixes T4, and which fixes T6?
- [ ] Why does the plain output filter miss T3?

?> With only the plain output filter on, how many tests still fail? :: 3

?> With only "clean retrieved documents" on, which leak test passes? (test ID) :: T4
