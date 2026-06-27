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

interface Props {
  prices: CryptoPrice[];
  isLive: boolean;
  countdown: number;
}

export default function CryptoTicker({ prices, isLive, countdown }: Props) {
  const items = [...prices, ...prices];

  return (
    <div className="relative border-b border-white/5 bg-dark-800/50 backdrop-blur-sm overflow-hidden">
      <div className="flex items-center">
        {/* Live indicator */}
        <div className="hidden sm:flex items-center gap-2 pl-4 pr-3 py-3 border-r border-white/5 shrink-0 z-10 bg-dark-800/80 backdrop-blur-sm">
          <div className={`h-2 w-2 rounded-full ${isLive ? 'bg-[#00e676]' : 'bg-[#ffab40]'} animate-pulse-glow`} />
          <span className="text-[10px] font-mono text-gray-500 uppercase tracking-wider">Live</span>
        </div>

        {/* Scrolling ticker */}
        <div className="overflow-hidden flex-1">
          <div className="animate-ticker flex items-center gap-6 py-2.5 w-max">
            {items.map((coin, i) => (
              <div key={`${coin.id}-${i}`} className="flex items-center gap-2 shrink-0 px-2">
                <span className="text-base opacity-60">{CRYPTO_ICONS[coin.id] || '●'}</span>
                <span className="text-xs font-semibold text-gray-300 uppercase">{coin.symbol}</span>
                <span className="text-xs font-mono text-white">
                  ${coin.current_price >= 1
                    ? coin.current_price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                    : coin.current_price.toFixed(4)
                  }
                </span>
                <span className={`text-[10px] font-mono ${coin.price_change_percentage_24h >= 0 ? 'text-[#00e676]' : 'text-[#ff5252]'}`}>
                  {coin.price_change_percentage_24h >= 0 ? '+' : ''}
                  {coin.price_change_percentage_24h.toFixed(2)}%
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Countdown timer */}
        <div className="hidden lg:flex items-center gap-2 pr-4 pl-3 py-3 border-l border-white/5 shrink-0 z-10 bg-dark-800/80 backdrop-blur-sm">
          <div className="relative h-4 w-4">
            <svg className="h-4 w-4 -rotate-90" viewBox="0 0 20 20">
              <circle cx="10" cy="10" r="8" fill="none" stroke="#242436" strokeWidth="2" />
              <circle
                cx="10" cy="10" r="8" fill="none"
                stroke={countdown <= 3 ? '#ff5252' : '#6c5ce7'}
                strokeWidth="2"
                strokeDasharray={`${(countdown / 10) * 50.26} 50.26`}
                strokeLinecap="round"
                className="transition-all duration-1000 ease-linear"
              />
            </svg>
          </div>
          <span className={`text-[10px] font-mono tabular-nums min-w-[14px] text-right ${countdown <= 3 ? 'text-[#ff5252]' : 'text-gray-500'}`}>
            {countdown}с
          </span>
        </div>
      </div>
    </div>
  );
}
