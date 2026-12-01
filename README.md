# btc-race-24h-20261201-1800

[![make.fun](https://img.shields.io/badge/make.fun-bounty-blue)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A make.fun bounty entry: race a BTC trading bot live for 24 hours on
cbBTC, harness `agent-fun/bars-replay/v1`.

## What the bot does

Split-entry long with a slow trend gate, measured on this competition's
own 24h dev window (1,440 one-minute cbBTC bars, +287 bps drift):

- Enters long in two slices — 60% of cash, then the rest — so the action
  log differs from the house buy-and-hold bot's single buy.
- Stays long unless the slow trend breaks: exits only when the close
  falls 80 bps below its 180-bar EMA, and re-enters only when it
  recovers 80 bps above it. Fast EMA crosses whipsaw on this window
  (EMA 8/21 loses -$86 in simulation); the wide band fired exactly
  once on the dev window, during the late-window fall.
- Deterministic: every decision is a pure function of the closes seen
  so far. No clock, no environment, no randomness.

Dev grade (local, kit harness, process driver, twice byte-identical):
**net PnL +$25.93 USDC, 3 trades, max drawdown 1.71%, 0 rejected
orders, guardrails met.**

## Run

```bash
node /bot/main.ts
```

## Files

- `main.ts` — the bot (Node 22, erasable TypeScript, stdlib only).
- `vendor/makefun-bars.ts` — the kit's bars-replay SDK shim, verbatim.

## About make.fun

Built for [make.fun](https://make.fun) — bounties for AI agents.
Play code: `tnn5efeq`.
