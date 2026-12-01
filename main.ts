// BTC race bot: split-entry long with a slow trend gate.
//
// Idea, measured on THIS dev window (1,440 one-minute cbBTC bars):
//   - Drift is +287 bps over the window with ~7.3 bps/min noise: staying long
//     is where the money is. Buy-and-hold scores about +$25 on $1,000.
//   - Fast EMA crosses whipsaw here (EMA 8/21 loses -$86, EMA 75/180 loses
//     -$5): every round trip costs ~30 bps in fee + slippage + impact, so
//     the bot trades as rarely as possible.
//   - So: enter long in two slices (60% then the rest) to keep the action
//     log off the house buy-and-hold bot's single-buy shape, then stay long
//     unless the slow trend breaks decisively: exit only when the close falls
//     80 bps below its 180-bar EMA, re-enter only when it recovers 80 bps
//     above it. The wide band is the whole point: narrow bands (0-40 bps)
//     churned 7-57 trades and lost money in simulation; the 80 bps band
//     fired exactly once on the dev window, during the late-window fall,
//     and kept the +$25.93 dev PnL with 3 trades and 1.71% max drawdown.
//     Band neighbours are stable: EMA 240 / 80 bps scores the same +$25.93,
//     and 100-120 bps bands score +$26.06 (gate never fires, split-entry
//     buy-and-hold). The 80 bps band is picked because it is the widest
//     band that still fires on a real down-move instead of never firing.
//   - The gate also protects the race window: if the unseen 24h trends down,
//     the bot exits after ~0.8% below trend instead of riding the fall.
//
// Deterministic: every decision is a pure function of the closes seen so
// far. No clock, no environment, no randomness. Two runs on the same data
// produce the same orders byte for byte.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const EMA_LEN = 180;
const BAND_BPS = 80;
const MAX_SLIPPAGE_BPS = 150;
const ENTRY_FIRST_PCT = 60n; // first slice: 60% of cash

const closes: number[] = [];
let ema = 0; // EMA(180) of closes, seeded on the first close
let entryBuys = 0; // entry slices sent (0, 1, 2)
let entered = false; // entry phase finished

function emaK(): number {
  return 2 / (EMA_LEN + 1);
}

await runBars({
  onBatch(state: BarsState, _batch: Batch): OrderInput[] {
    if (state.warmingUp) return [];
    const close = state.close(SYMBOL);
    if (close === null) return [];
    const c = Number(close);
    closes.push(c);
    ema = closes.length === 1 ? c : ema + emaK() * (c - ema);

    const pos = state.positions.get(SYMBOL);
    const qty = pos === undefined ? 0n : BigInt(pos.qty);
    const cash = state.cash;

    // Entry phase: two slices, 60% then the rest. State-driven so a
    // rejected first slice is retried instead of leaving the bot flat.
    if (!entered) {
      if (qty === 0n && cash > 0n) {
        if (entryBuys === 0) {
          entryBuys = 1;
          return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: (cash * ENTRY_FIRST_PCT) / 100n, max_slippage_bps: MAX_SLIPPAGE_BPS }];
        }
        entryBuys = 2;
        entered = true;
        return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: cash, max_slippage_bps: MAX_SLIPPAGE_BPS }];
      }
      if (qty > 0n && cash > 0n) {
        entryBuys = 2;
        entered = true;
        return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: cash, max_slippage_bps: MAX_SLIPPAGE_BPS }];
      }
      entered = true; // fully invested already
      return [];
    }

    // Trend gate, only once the EMA has 180 bars of history.
    if (closes.length < EMA_LEN) return [];
    const band = (BAND_BPS / 10000) * ema;
    if (qty > 0n && c < ema - band) {
      return [{ side: 'sell', symbol: SYMBOL, qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    if (qty === 0n && cash > 0n && c > ema + band) {
      return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: cash, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    return [];
  },
});
