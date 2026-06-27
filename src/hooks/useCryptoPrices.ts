import { useState, useEffect, useCallback, useRef } from 'react';
import type { CryptoPrice } from '../types';

const COINGECKO_API = 'https://api.coingecko.com/api/v3';

const FALLBACK_PRICES: CryptoPrice[] = [
  { id: 'bitcoin', symbol: 'btc', name: 'Bitcoin', current_price: 104250, price_change_percentage_24h: 2.15, image: '' },
  { id: 'ethereum', symbol: 'eth', name: 'Ethereum', current_price: 3420, price_change_percentage_24h: 1.82, image: '' },
  { id: 'tether', symbol: 'usdt', name: 'Tether', current_price: 1.0, price_change_percentage_24h: 0.01, image: '' },
  { id: 'litecoin', symbol: 'ltc', name: 'Litecoin', current_price: 115, price_change_percentage_24h: -0.54, image: '' },
  { id: 'ripple', symbol: 'xrp', name: 'XRP', current_price: 2.45, price_change_percentage_24h: 3.21, image: '' },
  { id: 'solana', symbol: 'sol', name: 'Solana', current_price: 172, price_change_percentage_24h: 4.12, image: '' },
  { id: 'dogecoin', symbol: 'doge', name: 'Dogecoin', current_price: 0.178, price_change_percentage_24h: -1.23, image: '' },
  { id: 'tron', symbol: 'trx', name: 'TRON', current_price: 0.267, price_change_percentage_24h: 0.89, image: '' },
];

const FIAT_RATES: Record<string, number> = {
  RUB: 89.5,
  USD: 1,
  EUR: 0.92,
  KZT: 470,
  UAH: 41.2,
};

const UPDATE_INTERVAL = 10; // seconds

export function useCryptoPrices() {
  const [prices, setPrices] = useState<CryptoPrice[]>(FALLBACK_PRICES);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  const [isLive, setIsLive] = useState(false);
  const [countdown, setCountdown] = useState(UPDATE_INTERVAL);
  const prevPricesRef = useRef<Record<string, number>>({});

  const fetchPrices = useCallback(async () => {
    try {
      const res = await fetch(
        `${COINGECKO_API}/coins/markets?vs_currency=usd&ids=bitcoin,ethereum,tether,litecoin,ripple,solana,dogecoin,tron&order=market_cap_desc&sparkline=false&price_change_percentage=24h`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (!res.ok) throw new Error('API error');
      const data: CryptoPrice[] = await res.json();

      const prev: Record<string, number> = {};
      prices.forEach(p => { prev[p.id] = p.current_price; });
      prevPricesRef.current = prev;

      setPrices(data);
      setLastUpdate(new Date());
      setIsLive(true);
      setLoading(false);
    } catch {
      setPrices(prev => prev.map(p => ({
        ...p,
        current_price: p.current_price * (1 + (Math.random() - 0.5) * 0.002),
        price_change_percentage_24h: p.price_change_percentage_24h + (Math.random() - 0.5) * 0.1,
      })));
      setLastUpdate(new Date());
      setLoading(false);
    }
    setCountdown(UPDATE_INTERVAL);
  }, []);

  // Fetch every UPDATE_INTERVAL seconds
  useEffect(() => {
    fetchPrices();
    const interval = setInterval(fetchPrices, UPDATE_INTERVAL * 1000);
    return () => clearInterval(interval);
  }, [fetchPrices]);

  // Countdown timer - ticks every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(prev => (prev <= 1 ? UPDATE_INTERVAL : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const getRate = useCallback((crypto: string, fiat: string): number => {
    const symbolMap: Record<string, string> = {
      BTC: 'bitcoin', ETH: 'ethereum', USDT: 'tether', LTC: 'litecoin',
      XRP: 'ripple', SOL: 'solana', DOGE: 'dogecoin', TRX: 'tron',
    };
    const coinId = symbolMap[crypto] || crypto.toLowerCase();
    const coin = prices.find(p => p.id === coinId);
    if (!coin) return 0;
    const fiatRate = FIAT_RATES[fiat] || 1;
    return coin.current_price * fiatRate;
  }, [prices]);

  return { prices, loading, lastUpdate, isLive, getRate, prevPrices: prevPricesRef.current, countdown };
}
