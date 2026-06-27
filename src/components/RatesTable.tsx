import type { CryptoPrice } from '../types';

const CRYPTO_ICONS: Record<string, string> = {
  bitcoin: '₿',
  ethereum: 'Ξ',
  tether: '₮',
  litecoin: 'Ł',
  ripple: '✕',
  solana: '◎',
  dogecoin: 'Ð',
  tron: '⧫',
};

const CRYPTO_COLORS: Record<string, string> = {
  bitcoin: '#f7931a',
  ethereum: '#627eea',
  tether: '#26a17b',
  litecoin: '#bfbbbb',
  ripple: '#00aae4',
  solana: '#9945ff',
  dogecoin: '#c3a634',
  tron: '#ff0013',
};

const RUB_RATE = 89.5;

interface Props {
  prices: CryptoPrice[];
  prevPrices: Record<string, number>;
}

export default function RatesTable({ prices, prevPrices }: Props) {
  return (
    <div className="rounded-2xl border border-white/5 bg-white/[0.02] overflow-hidden">
      <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-300 flex items-center gap-2">
          <svg className="h-4 w-4 text-[#6c5ce7]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
          </svg>
          Курсы криптовалют
        </h3>
        <span className="text-[10px] text-gray-600 font-mono">обновление: 10 сек</span>
      </div>

      <div className="divide-y divide-white/5">
        {prices.map(coin => {
          const prev = prevPrices[coin.id];
          const changed = prev && Math.abs(prev - coin.current_price) > 0.001;
          const up = prev ? coin.current_price > prev : false;
          const rubPrice = coin.current_price * RUB_RATE;

          return (
            <div
              key={coin.id}
              className={`flex items-center justify-between px-5 py-3.5 hover:bg-white/[0.02] transition-all ${
                changed ? (up ? 'bg-[#00e676]/[0.03]' : 'bg-[#ff5252]/[0.03]') : ''
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-lg"
                  style={{ backgroundColor: `${CRYPTO_COLORS[coin.id]}15`, color: CRYPTO_COLORS[coin.id] }}
                >
                  {CRYPTO_ICONS[coin.id] || '●'}
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">{coin.name}</div>
                  <div className="text-[10px] text-gray-500 uppercase font-mono">{coin.symbol}</div>
                </div>
              </div>

              <div className="text-right">
                <div className="text-sm font-mono text-white">
                  ${coin.current_price >= 1
                    ? coin.current_price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                    : coin.current_price.toFixed(4)
                  }
                </div>
                <div className="text-[10px] font-mono text-gray-500">
                  ≈ {rubPrice.toLocaleString('ru-RU', { maximumFractionDigits: 0 })} ₽
                </div>
              </div>

              <div className={`text-right text-xs font-mono min-w-[60px] ${
                coin.price_change_percentage_24h >= 0 ? 'text-[#00e676]' : 'text-[#ff5252]'
              }`}>
                {coin.price_change_percentage_24h >= 0 ? '▲' : '▼'}{' '}
                {Math.abs(coin.price_change_percentage_24h).toFixed(2)}%
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
