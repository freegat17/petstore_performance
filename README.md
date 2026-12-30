# JPetStore performance tests (Grafana k6)

Practice project against the OctoPerf JPetStore demo.

| Script | Journey |
|---|---|
| `browse-flow.js` | login, Fish, product, item |
| `purchase-flow.js` | login, Cats, product, add to cart, quantity 3, pay, main page |

## Run

    k6 run -e PETSTORE_USER=... -e PETSTORE_PASSWORD=... browse-flow.js

Add `-e VUS=5` for a load run. The default is a 1-user smoke test.
On the public demo the load is capped at 5 users. Every purchase iteration creates an order.

## Load test from GitHub

**Actions** -> **k6 load test** -> **Run workflow**, then enter the number of users (1-1000, default 1).
Both scripts run against a throwaway copy of [mybatis/jpetstore-6](https://github.com/mybatis/jpetstore-6)
started inside the job, so the public demo gets no load. The results describe that copy
on a GitHub runner, not the demo site.

The same form sets the stage times (`30s`, `2m` and so on). They are ignored with 1 user.
The job stops after 30 minutes, so keep the total below that.

| Field | Default | Script variable |
|---|---|---|
| ramp-up | 30s | `RAMP_UP` |
| browse: full load | 2m | `HOLD` |
| purchase: full load | 1m | `HOLD` |
| ramp-down | 10s | `RAMP_DOWN` |

## Thresholds

- failed requests < 1%
- p95 response time < 1500 ms
- checks > 99%

## Recorded results (December 2026, Grafana Cloud k6, 100 VUs)

| Script | Requests | p95 | HTTP failures |
|---|---|---|---|
| browse | 8160 | 116 ms | 0 |
| purchase | 4620 | 117 ms | 0 |

The breaking point was not searched for, and all users shared one account.
Do not repeat this load on the public demo.
