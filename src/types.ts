export interface CryptoPrice {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  price_change_percentage_24h: number;
  image: string;
}

export type PaymentMethod = 'sbp' | 'card';

export type FiatCurrency = 'RUB' | 'USD' | 'EUR' | 'KZT' | 'UAH';

export type CryptoCurrency = 'BTC' | 'ETH' | 'USDT' | 'LTC' | 'XRP' | 'SOL' | 'DOGE' | 'TRX';

export interface ExchangeRate {
  [key: string]: {
    [key: string]: number;
  };
}

export interface OrderForm {
  paymentMethod: PaymentMethod;
  fiatCurrency: FiatCurrency;
  cryptoCurrency: CryptoCurrency;
  sendAmount: string;
  receiveAmount: string;
  // SBP fields
  phone: string;
  fullName: string;
  transferPhone: string;
  // Card fields
  cardNumber: string;
  cardPhone: string;
  cardFullName: string;
  // Receive fields
  walletAddress: string;
  telegram: string;
  email: string;
}
