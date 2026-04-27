# Benchmarks

Performance targets from the technical PRD:

| Scenario | Target |
|----------|--------|
| Remote skill search | \< 3 seconds (warm network) |
| Install + adapter write | \< 5 seconds (local disk) |
| `/help` topic render | \< 200 ms |

Automated benchmark harnesses are not yet checked into this repository; CI primarily enforces correctness, coverage, and static analysis gates.
