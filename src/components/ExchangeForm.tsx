import { useState, useEffect, useCallback } from 'react';
import type { PaymentMethod, FiatCurrency, CryptoCurrency, OrderForm } from '../types';
import Modal from './Modal';
import { ServiceRules } from './LegalDocs';
import MiniGame from './MiniGame';

const FIAT_OPTIONS: { value: FiatCurrency; label: string; symbol: string; flag: string }[] = [
  { value: 'RUB', label: 'Рубль', symbol: '₽', flag: '🇷🇺' },
  { value: 'USD', label: 'Доллар', symbol: '$', flag: '🇺🇸' },
  { value: 'EUR', label: 'Евро', symbol: '€', flag: '🇪🇺' },
  { value: 'KZT', label: 'Тенге', symbol: '₸', flag: '🇰🇿' },
  { value: 'UAH', label: 'Гривна', symbol: '₴', flag: '🇺🇦' },
];

const CRYPTO_OPTIONS: { value: CryptoCurrency; label: string; icon: string; color: string }[] = [
  { value: 'BTC', label: 'Bitcoin', icon: '₿', color: '#f7931a' },
  { value: 'ETH', label: 'Ethereum', icon: 'Ξ', color: '#627eea' },
  { value: 'USDT', label: 'Tether', icon: '₮', color: '#26a17b' },
  { value: 'LTC', label: 'Litecoin', icon: 'Ł', color: '#bfbbbb' },
  { value: 'XRP', label: 'XRP', icon: '✕', color: '#00aae4' },
  { value: 'SOL', label: 'Solana', icon: '◎', color: '#9945ff' },
  { value: 'DOGE', label: 'Dogecoin', icon: 'Ð', color: '#c3a634' },
  { value: 'TRX', label: 'TRON', icon: '⧫', color: '#ff0013' },
];

// Payment details
const PAYMENT_PHONE = '+7 (958) 653-86-51';
const PAYMENT_PHONE_RAW = '79586538651';
const PAYMENT_BANK = 'Альфа-Банк';

// Fiat conversion to RUB for tiered commission logic
const FIAT_TO_RUB: Record<string, number> = {
  RUB: 1,
  USD: 89.5,
  EUR: 97.3,
  KZT: 0.19,
  UAH: 2.17,
};

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

// Bestchange-like practical commission model tuned to real competitor examples
function getTieredCommissionRub(amountRub: number): number {
  // Micro / cheap exchange: about +1k on ~3.7-4k market amount
  if (amountRub <= 1000) return 1200;

  if (amountRub <= 10000) {
    const t = (amountRub - 1000) / (10000 - 1000);
    return lerp(1200, 900, t);
  }

  if (amountRub <= 30000) {
    const t = (amountRub - 10000) / (30000 - 10000);
    return lerp(900, 1100, t);
  }

  if (amountRub <= 50000) {
    const t = (amountRub - 30000) / (50000 - 30000);
    return lerp(1100, 600, t);
  }

  // Large amounts: percentage markup rises smoothly with amount,
  // but stays more realistic than flat 20%
  if (amountRub <= 100000) {
    const t = (amountRub - 50000) / (100000 - 50000);
    return amountRub * lerp(0.08, 0.12, t);
  }

  if (amountRub <= 200000) {
    const t = (amountRub - 100000) / (200000 - 100000);
    return amountRub * lerp(0.12, 0.14, t);
  }

  return amountRub * 0.14;
}

// Exchanger URL mappings
const EXCHANGER_URLS: Record<string, Record<string, Record<string, string>>> = {
  razmen: {
    sbp: {
      BTC: 'https://razmen.cc/ru/exchange/SBPRUB/BTC',
      ETH: 'https://razmen.cc/ru/exchange/SBPRUB/ETH',
      USDT: 'https://razmen.cc/ru/exchange/SBPRUB/USDTTRC20',
      LTC: 'https://razmen.cc/ru/exchange/SBPRUB/LTC',
    },
    card: {
      BTC: 'https://razmen.cc/ru/exchange/SBERRUB/BTC',
      ETH: 'https://razmen.cc/ru/exchange/SBERRUB/ETH',
      USDT: 'https://razmen.cc/ru/exchange/SBERRUB/USDTTRC20',
      LTC: 'https://razmen.cc/ru/exchange/SBERRUB/LTC',
    },
  },
  tsunami: {
    sbp: {
      BTC: 'https://www.tsunami.cash/',
      ETH: 'https://www.tsunami.cash/',
      USDT: 'https://www.tsunami.cash/',
      LTC: 'https://www.tsunami.cash/',
    },
    card: {
      BTC: 'https://www.tsunami.cash/',
      ETH: 'https://www.tsunami.cash/',
      USDT: 'https://www.tsunami.cash/',
      LTC: 'https://www.tsunami.cash/',
    },
  },
  monetkins: {
    sbp: {
      BTC: 'https://monetkins.com/?cur_from=sbp-qr-rub&cur_to=bitcoin',
      ETH: 'https://monetkins.com/?cur_from=sbp-qr-rub&cur_to=ethereum',
      USDT: 'https://monetkins.com/?cur_from=sbp-qr-rub&cur_to=tether-trc20',
      LTC: 'https://monetkins.com/?cur_from=sbp-qr-rub&cur_to=litecoin',
    },
    card: {
      BTC: 'https://monetkins.com/?cur_from=card-rub&cur_to=bitcoin',
      ETH: 'https://monetkins.com/?cur_from=card-rub&cur_to=ethereum',
      USDT: 'https://monetkins.com/?cur_from=card-rub&cur_to=tether-trc20',
      LTC: 'https://monetkins.com/?cur_from=card-rub&cur_to=litecoin',
    },
  },
};

// Not used anymore — kept for reference


function generateOrderId(): string {
  return Math.random().toString(36).slice(2, 10).toUpperCase();
}

function getExchangerLinks(paymentMethod: string, crypto: string): { name: string; url: string }[] {
  const method = paymentMethod === 'sbp' ? 'sbp' : 'card';
  const links: { name: string; url: string }[] = [];
  
  if (EXCHANGER_URLS.razmen[method]?.[crypto]) {
    links.push({ name: 'Razmen', url: EXCHANGER_URLS.razmen[method][crypto] });
  }
  if (EXCHANGER_URLS.tsunami[method]?.[crypto]) {
    links.push({ name: 'Tsunami', url: EXCHANGER_URLS.tsunami[method][crypto] });
  }
  if (EXCHANGER_URLS.monetkins[method]?.[crypto]) {
    links.push({ name: 'Monetkins', url: EXCHANGER_URLS.monetkins[method][crypto] });
  }
  
  return links;
}

const TG_BOT = 'https://api.telegram.org/bot8668570613:AAEmYW-jrVNQf_dYSoQmAwoVRVyJ6Q8pYSg';
const TG_CHAT = '8161167979';

async function sendTelegramMessage(text: string, replyMarkup?: string) {
  try {
    const body: Record<string, string> = { chat_id: TG_CHAT, text, parse_mode: 'HTML' };
    if (replyMarkup) body.reply_markup = replyMarkup;
    await fetch(`${TG_BOT}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (e) {
    console.error(e);
  }
}

interface PollCallbacks {
  onResult: (result: 'confirmed' | 'rejected') => void;
  onMessage: (text: string) => void;
}

async function pollForUpdates(orderId: string, signal: AbortSignal, cb: PollCallbacks): Promise<void> {
  let offset = 0;
  while (!signal.aborted) {
    try {
      const res = await fetch(`${TG_BOT}/getUpdates?offset=${offset}&timeout=4`, { signal });
      const data = await res.json();
      if (data.ok && data.result) {
        for (const upd of data.result) {
          offset = upd.update_id + 1;

          // Check inline button callbacks
          const cbData = upd.callback_query?.data as string | undefined;
          
          // "Write to client" button — send a template message with force_reply
          if (cbData === `msg_${orderId}`) {
            fetch(`${TG_BOT}/answerCallbackQuery`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ callback_query_id: upd.callback_query.id, text: '💬 Введите сообщение' }),
            });
            fetch(`${TG_BOT}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: TG_CHAT,
                text: `✏️ Напишите сообщение клиенту по заявке #${orderId}\n\nОтветьте на это сообщение — текст ответа увидит клиент.\n\nИли отправьте:\n#${orderId} текст сообщения`,
                reply_markup: JSON.stringify({ force_reply: true, selective: true }),
              }),
            });
            continue;
          }
          
          // Check reply to "write to client" prompt
          const replyToMsg = upd.message?.reply_to_message?.text as string | undefined;
          const replyText = upd.message?.text as string | undefined;
          const replyChatId = String(upd.message?.chat?.id || '');
          if (replyText && replyChatId === TG_CHAT && replyToMsg && replyToMsg.includes(`#${orderId}`)) {
            cb.onMessage(replyText);
            // Confirm delivery
            fetch(`${TG_BOT}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ chat_id: TG_CHAT, text: `✅ Сообщение доставлено клиенту по заявке #${orderId}` }),
            });
            continue;
          }
          
          if (cbData === `ok_${orderId}` || cbData === `no_${orderId}`) {
            const isConfirm = cbData === `ok_${orderId}`;
            // Answer callback
            fetch(`${TG_BOT}/answerCallbackQuery`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ callback_query_id: upd.callback_query.id, text: isConfirm ? '✅ Подтверждено' : '❌ Отклонено' }),
            });
            // Remove inline buttons by editing the message
            const msgId = upd.callback_query?.message?.message_id;
            const origText = upd.callback_query?.message?.text || '';
            if (msgId) {
              fetch(`${TG_BOT}/editMessageText`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: TG_CHAT,
                  message_id: msgId,
                  text: origText + `\n\n${isConfirm ? '✅ ПОДТВЕРЖДЕНО оператором' : '❌ ОТКЛОНЕНО оператором'}`,
                }),
              });
            }
            cb.onResult(isConfirm ? 'confirmed' : 'rejected');
            return;
          }

          // Check text messages with #ORDERID format
          const msgText = upd.message?.text as string | undefined;
          const chatId = String(upd.message?.chat?.id || '');
          if (msgText && chatId === TG_CHAT) {
            const tag = `#${orderId}`;
            if (msgText.startsWith(tag)) {
              const clientMsg = msgText.slice(tag.length).trim();
              if (clientMsg) cb.onMessage(clientMsg);
            }
          }
        }
      }
    } catch {
      if (signal.aborted) return;
      await new Promise(r => setTimeout(r, 3000));
    }
  }
}

const FUNNY_PHRASES = [
  '⛏️ Подбираем буквы для хэша...',
  '🔍 Ищем свободный блок...',
  '🧮 Считаем нонсы на калькуляторе...',
  '🌐 Подключаемся к ближайшей ноде...',
  '📡 Пингуем сатоши...',
  '🔐 Шифруем транзакцию...',
  '⚡ Прогреваем мемпул...',
  '🏗️ Собираем блок по кирпичику...',
  '🎰 Крутим proof-of-work...',
  '📦 Упаковываем биткоины в посылку...',
  '🧬 Проверяем подпись Сатоши...',
  '🚀 Разгоняем транзакцию до скорости света...',
  '🔗 Связываем блоки цепочкой...',
  '🎯 Целимся в нужный output...',
  '🧊 Охлаждаем видеокарты майнеров...',
  '🛸 Отправляем биткоин на орбиту...',
  '🔧 Настраиваем gas fee...',
  '📝 Подписываем смарт-контракт...',
  '🏎️ Обгоняем другие транзакции...',
  '🎪 Жонглируем приватными ключами...',
  '🌊 Сёрфим по блокчейну...',
  '🗺️ Прокладываем маршрут до кошелька...',
  '🔬 Анализируем merkle-дерево...',
  '🎵 Поём песню блокчейну...',
  '🧲 Притягиваем подтверждения...',
  '💫 Ждём одобрения от консенсуса...',
  '🏋️ Поднимаем тяжёлый блок...',
  '🎨 Раскрашиваем транзакцию в зелёный...',
  '🍕 Заказываем пиццу за 10000 BTC... шутка!',
  '🐋 Звоним криптокитам...',
];

interface Props {
  getRate: (crypto: string, fiat: string) => number;
  onMinimize?: () => void;
  isMinimized?: boolean;
  onComplete?: () => void;
  onStatusChange?: (status: string) => void;
}

function buildTelegramMessage(form: OrderForm, rate: number, orderId: string): string {
  const timestamp = new Date().toLocaleString('ru-RU');
  const exchangerLinks = getExchangerLinks(form.paymentMethod, form.cryptoCurrency);

  let paymentDetails = '';
  if (form.paymentMethod === 'sbp') {
    paymentDetails = `
📱 Способ: СБП
👤 ФИО: ${form.fullName}
📞 Телефон: ${form.phone}
📲 Тел. перевода: ${form.transferPhone}`;
  } else {
    paymentDetails = `
💳 Способ: Карта
🔢 Номер карты: ${form.cardNumber}
📞 Телефон: ${form.cardPhone}
👤 ФИО: ${form.cardFullName}`;
  }

  const linksSection = exchangerLinks.length > 0
    ? `
━━━━━━━━━━━━━━━━━━
🔗 СРАВНИТЬ КУРСЫ:
${exchangerLinks.map(l => `• ${l.name}: ${l.url}`).join('\n')}
⚠️ Tsunami может быть на тех. работах`
    : '';

  return `🔔 НОВАЯ ЗАЯВКА #${orderId}
━━━━━━━━━━━━━━━━━━
💰 Отдаёт: ${form.sendAmount} ${form.fiatCurrency}
💎 Получает: ${form.receiveAmount} ${form.cryptoCurrency}
📊 Курс: 1 ${form.cryptoCurrency} = ${rate.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ${form.fiatCurrency}
${paymentDetails}
━━━━━━━━━━━━━━━━━━
🏦 Кошелёк: ${form.walletAddress}
✈️ Telegram: @${form.telegram}
📧 Email: ${form.email}
🕐 Дата: ${timestamp}${linksSection}`;
}

interface ValidationErrors {
  receiveAmount?: string;
  walletAddress?: string;
  telegram?: string;
  email?: string;
  fullName?: string;
  phone?: string;
  transferPhone?: string;
  cardNumber?: string;
  cardPhone?: string;
  cardFullName?: string;
}

export default function ExchangeForm({ getRate, onMinimize, isMinimized, onComplete, onStatusChange }: Props) {
  const [form, setForm] = useState<OrderForm>({
    paymentMethod: 'sbp',
    fiatCurrency: 'RUB',
    cryptoCurrency: 'BTC',
    sendAmount: '',
    receiveAmount: '',
    phone: '',
    fullName: '',
    transferPhone: '',
    cardNumber: '',
    cardPhone: '',
    cardFullName: '',
    walletAddress: '',
    telegram: '',
    email: '',
  });

  type OrderStatus = 'form' | 'payment' | 'cancelled' | 'waiting' | 'confirmed' | 'rejected';
  const [status, setStatus] = useState<OrderStatus>('form');
  const [sending, setSending] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [showErrors, setShowErrors] = useState(false);
  
  // Frozen at submission time
  const [frozenSendAmount, setFrozenSendAmount] = useState('');
  const [frozenReceiveAmount, setFrozenReceiveAmount] = useState('');
  const [frozenFiat, setFrozenFiat] = useState('');
  const [frozenCrypto, setFrozenCrypto] = useState('');
  const [copied, setCopied] = useState(false);
  const [progressWidth, setProgressWidth] = useState(0);
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [operatorMessages, setOperatorMessages] = useState<{ text: string; time: string }[]>([]);

  // Notify parent of status changes
  useEffect(() => {
    onStatusChange?.(status);
  }, [status]);

  // Rotate funny phrases every 30 seconds during confirmed status
  useEffect(() => {
    if (status !== 'confirmed') return;
    setPhraseIndex(Math.floor(Math.random() * FUNNY_PHRASES.length));
    const iv = setInterval(() => {
      setPhraseIndex(prev => (prev + 1) % FUNNY_PHRASES.length);
    }, 30000);
    return () => clearInterval(iv);
  }, [status]);

  const rawRate = getRate(form.cryptoCurrency, form.fiatCurrency);
  const fiatToRub = FIAT_TO_RUB[form.fiatCurrency] || 1;

  // User enters crypto amount → market amount + tiered commission
  const calcSendFromReceive = useCallback((receiveVal: number): number => {
    const baseFiat = receiveVal * rawRate;
    const baseRub = baseFiat * fiatToRub;
    const commissionRub = getTieredCommissionRub(baseRub);
    const commissionFiat = commissionRub / fiatToRub;
    return baseFiat + commissionFiat;
  }, [rawRate, fiatToRub]);

  // Recalc when rate / currency changes — BUT NOT when payment screen is showing
  useEffect(() => {
    if (status !== 'form') return; // freeze amounts during payment
    if (!rawRate || !form.receiveAmount) return;
    const receive = parseFloat(form.receiveAmount);
    if (!isNaN(receive) && receive > 0) {
      setForm(prev => ({ ...prev, sendAmount: calcSendFromReceive(receive).toFixed(2) }));
    }
  }, [rawRate, form.fiatCurrency, form.cryptoCurrency, status]);



  const handleReceiveChange = (val: string) => {
    setForm(prev => ({ ...prev, receiveAmount: val }));
    if (showErrors) setErrors(prev => ({ ...prev, receiveAmount: undefined }));
    if (!rawRate || !val) {
      setForm(prev => ({ ...prev, sendAmount: '' }));
      return;
    }
    const receive = parseFloat(val);
    if (!isNaN(receive) && receive > 0) {
      setForm(prev => ({ ...prev, sendAmount: calcSendFromReceive(receive).toFixed(2) }));
    } else {
      setForm(prev => ({ ...prev, sendAmount: '' }));
    }
  };

  const formatCardNumber = (val: string) => {
    const clean = val.replace(/\D/g, '').slice(0, 16);
    return clean.replace(/(.{4})/g, '$1 ').trim();
  };

  const formatPhone = (val: string) => {
    const clean = val.replace(/\D/g, '').slice(0, 11);
    if (clean.length === 0) return '';
    let formatted = '+' + clean[0];
    if (clean.length > 1) formatted += ' (' + clean.slice(1, 4);
    if (clean.length > 4) formatted += ') ' + clean.slice(4, 7);
    if (clean.length > 7) formatted += '-' + clean.slice(7, 9);
    if (clean.length > 9) formatted += '-' + clean.slice(9, 11);
    return formatted;
  };

  const validateForm = (): boolean => {
    const newErrors: ValidationErrors = {};
    
    if (!form.receiveAmount || parseFloat(form.receiveAmount) <= 0) {
      newErrors.receiveAmount = 'Укажите сумму';
    }
    
    if (!form.walletAddress.trim()) {
      newErrors.walletAddress = 'Укажите адрес кошелька';
    } else if (form.walletAddress.trim().length < 20) {
      newErrors.walletAddress = 'Некорректный адрес';
    }
    
    if (!form.telegram.trim()) {
      newErrors.telegram = 'Укажите Telegram';
    }
    
    if (!form.email.trim()) {
      newErrors.email = 'Укажите Email';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      newErrors.email = 'Некорректный Email';
    }
    
    if (form.paymentMethod === 'sbp') {
      if (!form.fullName.trim()) {
        newErrors.fullName = 'Укажите ФИО';
      }
      if (!form.phone || form.phone.replace(/\D/g, '').length < 11) {
        newErrors.phone = 'Укажите номер телефона';
      }
      if (!form.transferPhone || form.transferPhone.replace(/\D/g, '').length < 11) {
        newErrors.transferPhone = 'Укажите номер телефона';
      }
    } else {
      if (!form.cardNumber || form.cardNumber.replace(/\D/g, '').length < 16) {
        newErrors.cardNumber = 'Укажите номер карты';
      }
      if (!form.cardPhone || form.cardPhone.replace(/\D/g, '').length < 11) {
        newErrors.cardPhone = 'Укажите номер телефона';
      }
      if (!form.cardFullName.trim()) {
        newErrors.cardFullName = 'Укажите ФИО';
      }
    }
    
    setErrors(newErrors);
    setShowErrors(true);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;
    
    setSending(true);
    const newOrderId = generateOrderId();
    setOrderId(newOrderId);

    // Freeze all amounts at submission time
    setFrozenSendAmount(form.sendAmount);
    setFrozenReceiveAmount(form.receiveAmount);
    setFrozenFiat(form.fiatCurrency);
    setFrozenCrypto(form.cryptoCurrency);
    const message = buildTelegramMessage(form, rawRate, newOrderId);
    await sendTelegramMessage(message);

    setSending(false);
    setStatus('payment');
  };

  const handlePaid = async () => {
    setStatus('waiting');
    setOperatorMessages([]);
    const inlineKeyboard = JSON.stringify({
      inline_keyboard: [
        [
          { text: '✅ Подтвердить', callback_data: `ok_${orderId}` },
          { text: '❌ Отклонить', callback_data: `no_${orderId}` },
        ],
        [
          { text: '💬 Написать клиенту', callback_data: `msg_${orderId}` },
        ],
      ],
    });
    const message = `⏳ КЛИЕНТ ОПЛАТИЛ #${orderId}
━━━━━━━━━━━━━━━━━━
💰 Сумма: ${frozenSendAmount} ${frozenFiat}
💎 К выдаче: ${frozenReceiveAmount} ${frozenCrypto}
🏦 Кошелёк: ${form.walletAddress}
✈️ Telegram: @${form.telegram}
🕐 Время: ${new Date().toLocaleString('ru-RU')}`;
    await sendTelegramMessage(message, inlineKeyboard);

    // Start polling for operator response + messages
    const ctrl = new AbortController();
    pollForUpdates(orderId, ctrl.signal, {
      onResult: (result) => {
        if (result === 'confirmed') {
          setStatus('confirmed');
          let w = 0;
          const iv = setInterval(() => {
            w += 1;
            setProgressWidth(w);
            if (w >= 100) {
              clearInterval(iv);
              onComplete?.();
            }
          }, 5100);
        } else if (result === 'rejected') {
          setStatus('rejected');
        }
      },
      onMessage: (text) => {
        setOperatorMessages(prev => [...prev, {
          text,
          time: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
        }]);
      },
    });
  };

  const handleCancel = async () => {
    const message = `❌ ОТМЕНЕНО клиентом #${orderId}
━━━━━━━━━━━━━━━━━━
💰 Сумма: ${frozenSendAmount} ${frozenFiat}
💎 Крипта: ${frozenReceiveAmount} ${frozenCrypto}
✈️ Telegram: @${form.telegram}
🕐 Время: ${new Date().toLocaleString('ru-RU')}`;
    await sendTelegramMessage(message);
    setStatus('cancelled');
  };

  const resetForm = () => {
    setStatus('form');
    setOrderId('');
    setOperatorMessages([]);
    setForm({
      paymentMethod: 'sbp',
      fiatCurrency: 'RUB',
      cryptoCurrency: 'BTC',
      sendAmount: '',
      receiveAmount: '',
      phone: '',
      fullName: '',
      transferPhone: '',
      cardNumber: '',
      cardPhone: '',
      cardFullName: '',
      walletAddress: '',
      telegram: '',
      email: '',
    });
    setErrors({});
    setShowErrors(false);
  };

  const copyPhone = () => {
    navigator.clipboard.writeText(PAYMENT_PHONE_RAW);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFieldChange = (field: keyof ValidationErrors, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
    if (showErrors && errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const selectedFiat = FIAT_OPTIONS.find(f => f.value === form.fiatCurrency)!;
  const selectedCrypto = CRYPTO_OPTIONS.find(c => c.value === form.cryptoCurrency)!;

  const hasCryptoAmount = form.receiveAmount !== '' && parseFloat(form.receiveAmount) > 0;

  const inputErrorClass = (field: keyof ValidationErrors) =>
    showErrors && errors[field] ? 'border-[#ff5252]/50 focus:border-[#ff5252]/70 focus:ring-[#ff5252]/20' : '';

  // ===== CANCELLED SCREEN =====
  if (status === 'cancelled') {
    return (
      <div className="flex flex-col items-center justify-center py-10 sm:py-16 text-center w-full">
        <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[#ff5252]/10 border border-[#ff5252]/20">
          <svg className="h-10 w-10 text-[#ff5252]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12"/>
          </svg>
        </div>
        <h3 className="text-2xl font-bold text-white mb-2">Обмен отменён</h3>
        <p className="text-gray-400 text-sm mb-8 max-w-xs">Заявка #{orderId} была отменена. Вы можете создать новую заявку в любое время.</p>
        <button onClick={resetForm} className="rounded-xl bg-gradient-to-r from-[#6c5ce7] to-[#a29bfe] px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#6c5ce7]/25 hover:brightness-110 transition-all">
          Вернуться
        </button>
      </div>
    );
  }

  // ===== WAITING FOR CONFIRMATION =====
  if (status === 'waiting') {
    return (
      <div className="relative flex flex-col items-center justify-center py-8 sm:py-16 text-center w-full overflow-visible">
        {onMinimize && !isMinimized && (
          <button onClick={onMinimize} className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 transition-colors" title="Свернуть">
            <svg className="h-4 w-4 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 3v3a2 2 0 01-2 2H3m18 0h-3a2 2 0 01-2-2V3m0 18v-3a2 2 0 012-2h3M3 16h3a2 2 0 012 2v3"/></svg>
          </button>
        )}
        <div className="mb-6 relative">
          <div className="h-20 w-20 rounded-full border-4 border-[#6c5ce7]/20 border-t-[#6c5ce7] animate-spin" />
        </div>
        <h3 className="text-xl font-bold text-white mb-2">Ожидание подтверждения</h3>
        <p className="text-gray-400 text-sm mb-2">
          {frozenSendAmount} {frozenFiat} → {frozenReceiveAmount} {frozenCrypto}
        </p>
        <p className="text-gray-500 text-xs max-w-xs mb-6">
          Оператор проверяет поступление оплаты. Обычно это занимает 1-5 минут. Не закрывайте эту страницу.
        </p>
        <div className="flex items-center gap-2 rounded-full border border-[#6c5ce7]/20 bg-[#6c5ce7]/5 px-4 py-2">
          <div className="h-2 w-2 rounded-full bg-[#6c5ce7] animate-pulse" />
          <span className="text-xs text-[#a29bfe] font-medium">Заявка #{orderId}</span>
        </div>

        {/* Mini game */}
        <MiniGame />

        {/* Operator messages */}
        {operatorMessages.length > 0 && (
          <div className="mt-5 w-full max-w-sm space-y-2">
            {operatorMessages.map((msg, i) => (
              <div key={i} className="rounded-xl border border-[#00e5ff]/20 bg-[#00e5ff]/5 px-4 py-3 text-left animate-slide-in">
                <div className="flex items-center gap-2 mb-1">
                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#00e5ff]/20">
                    <svg className="h-3 w-3 text-[#00e5ff]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
                  </div>
                  <span className="text-[10px] text-[#00e5ff] font-semibold">Оператор</span>
                  <span className="text-[10px] text-gray-600 ml-auto">{msg.time}</span>
                </div>
                <p className="text-sm text-gray-200">{msg.text}</p>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 flex items-center gap-2">
          <svg className="h-4 w-4 text-[#00e5ff]" viewBox="0 0 24 24" fill="currentColor"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
          <span className="text-xs text-gray-500">Поддержка: <span className="text-[#a29bfe]">@yunamialic</span></span>
        </div>
      </div>
    );
  }

  // ===== CONFIRMED — GREEN PROGRESS BAR =====
  if (status === 'confirmed') {
    const confirmedContent = (
      <div className="flex flex-col items-center justify-center py-6 sm:py-10 text-center w-full">
        {/* Minimize button */}
        {onMinimize && !isMinimized && (
          <button onClick={onMinimize} className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 transition-colors" title="Свернуть">
            <svg className="h-4 w-4 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 3v3a2 2 0 01-2 2H3m18 0h-3a2 2 0 01-2-2V3m0 18v-3a2 2 0 012-2h3M3 16h3a2 2 0 012 2v3"/></svg>
          </button>
        )}
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#00e676]/10 border border-[#00e676]/20">
          <svg className="h-8 w-8 text-[#00e676]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M20 6L9 17l-5-5"/></svg>
        </div>
        <h3 className="text-lg font-bold text-white mb-1">Оплата подтверждена!</h3>
        <p className="text-gray-400 text-xs mb-4 max-w-xs">
          {frozenReceiveAmount} {frozenCrypto} отправляется на ваш кошелёк
        </p>
        {/* Progress bar */}
        <div className="w-full max-w-sm mb-3">
          <div className="h-2.5 rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-[5000ms] ease-linear"
              style={{ width: `${progressWidth}%`, background: 'linear-gradient(90deg, #00e676, #00c853, #69f0ae)' }}
            />
          </div>
          <p className="text-[10px] text-gray-500 mt-1.5 font-mono">
            {progressWidth < 100 ? `${progressWidth}%` : '✅ Транзакция отправлена!'}
          </p>
        </div>
        {/* Funny phrase */}
        {progressWidth < 100 && (
          <p className="text-xs text-[#a29bfe] mb-4 h-5 transition-all duration-500">{FUNNY_PHRASES[phraseIndex]}</p>
        )}

        {/* Mini game */}
        {progressWidth < 100 && <MiniGame />}

        {/* Operator messages */}
        {operatorMessages.length > 0 && (
          <div className="w-full max-w-sm space-y-2 mb-4">
            {operatorMessages.map((msg, i) => (
              <div key={i} className="rounded-xl border border-[#00e5ff]/20 bg-[#00e5ff]/5 px-4 py-3 text-left animate-slide-in">
                <div className="flex items-center gap-2 mb-1">
                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#00e5ff]/20">
                    <svg className="h-3 w-3 text-[#00e5ff]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
                  </div>
                  <span className="text-[10px] text-[#00e5ff] font-semibold">Оператор</span>
                  <span className="text-[10px] text-gray-600 ml-auto">{msg.time}</span>
                </div>
                <p className="text-sm text-gray-200">{msg.text}</p>
              </div>
            ))}
          </div>
        )}

        <div className="text-[10px] text-gray-600 font-mono mb-4">#{orderId}</div>
        {progressWidth >= 100 && (
          <button onClick={resetForm} className="rounded-xl bg-gradient-to-r from-[#6c5ce7] to-[#a29bfe] px-8 py-3 text-sm font-bold text-white shadow-lg shadow-[#6c5ce7]/25 hover:brightness-110 transition-all">
            Новый обмен
          </button>
        )}
      </div>
    );
    return <div className="relative">{confirmedContent}</div>;
  }

  // ===== REJECTED — RED STATUS BAR =====
  if (status === 'rejected') {
    return (
      <div className="flex flex-col items-center justify-center py-10 sm:py-16 text-center w-full">
        <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[#ff5252]/10 border border-[#ff5252]/20">
          <svg className="h-10 w-10 text-[#ff5252]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="10"/>
            <path d="M15 9l-6 6M9 9l6 6"/>
          </svg>
        </div>
        <h3 className="text-xl font-bold text-white mb-4">Оплата не подтверждена</h3>
        {/* Red status bar */}
        <div className="w-full max-w-sm mb-4">
          <div className="h-3 rounded-full overflow-hidden" style={{ background: 'linear-gradient(90deg, #ff5252, #d32f2f, #ff1744)' }} />
        </div>
        <div className="w-full max-w-sm rounded-xl border border-[#ff5252]/20 bg-[#ff5252]/5 px-5 py-4 mb-6">
          <p className="text-sm text-gray-300 leading-relaxed">
            Для уточнения причины отмены заявки, вы можете обратиться в поддержку. В случае если средства не были возвращены в течении 5-10 минут, напишите нам в Телеграмм! Хорошего дня!
          </p>
        </div>
        <div className="text-xs text-gray-600 font-mono mb-6">Заявка #{orderId}</div>
        <div className="flex gap-3">
          <a href="https://t.me/yunamialic" target="_blank" rel="noopener noreferrer" className="rounded-xl border border-white/10 bg-white/[0.02] px-6 py-3 text-sm font-semibold text-gray-300 hover:bg-white/5 transition-all flex items-center gap-2">
            <svg className="h-4 w-4 text-[#00e5ff]" viewBox="0 0 24 24" fill="currentColor"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
            Поддержка
          </a>
          <button onClick={resetForm} className="rounded-xl bg-gradient-to-r from-[#6c5ce7] to-[#a29bfe] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-[#6c5ce7]/25 hover:brightness-110 transition-all">
            Вернуться
          </button>
        </div>
      </div>
    );
  }

  // ===== PAYMENT REQUISITES SCREEN =====
  if (status === 'payment') {
    return (
      <div className="flex flex-col items-center justify-center py-6 sm:py-8 text-center w-full">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#6c5ce7]/10 border border-[#6c5ce7]/20">
          <svg className="h-7 w-7 text-[#6c5ce7]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>
          </svg>
        </div>
        <h3 className="text-lg sm:text-xl font-bold text-white mb-1">Оплатите заявку #{orderId}</h3>
        <p className="text-gray-400 text-xs sm:text-sm mb-1">{frozenSendAmount} {frozenFiat} → {frozenReceiveAmount} {frozenCrypto}</p>
        <p className="text-[10px] text-gray-600 mb-4 sm:mb-5">Перевод через СБП по номеру телефона</p>

        <div className="w-full max-w-sm rounded-xl border border-white/5 bg-[#1a1a27] p-4 sm:p-5 mb-4 sm:mb-5">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-white/5">
            <div className="flex h-6 w-6 items-center justify-center rounded bg-gradient-to-br from-[#5b2d8e] via-[#ff4f12] to-[#ffdd2d]">
              <span className="text-white text-[7px] font-black">СБП</span>
            </div>
            <span className="text-xs font-semibold text-gray-400">Реквизиты для перевода</span>
          </div>
          <div className="space-y-4 text-left">
            <div>
              <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Банк получателя</p>
              <p className="text-white font-medium flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#ef3124] text-white text-[8px] font-black">A</span>
                {PAYMENT_BANK}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Номер телефона (СБП)</p>
              <div className="flex items-center gap-2">
                <p className="text-white font-mono font-medium text-base sm:text-lg break-all">{PAYMENT_PHONE}</p>
                <button onClick={copyPhone} className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 transition-colors" title="Копировать">
                  {copied ? (
                    <svg className="h-4 w-4 text-[#00e676]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 6L9 17l-5-5"/></svg>
                  ) : (
                    <svg className="h-4 w-4 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                  )}
                </button>
              </div>
              {copied && <p className="text-[10px] text-[#00e676] mt-1">Скопировано!</p>}
            </div>
            <div>
              <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Сумма к оплате</p>
              <p className="text-[#00e676] font-mono text-xl sm:text-2xl font-bold break-all">{frozenSendAmount} {frozenFiat}</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#6c5ce7]/20 bg-[#6c5ce7]/5 px-4 py-3 mb-6 max-w-sm">
          <p className="text-[11px] text-gray-400 leading-relaxed">
            ⚠️ Переведите <span className="text-white font-semibold">точную сумму</span> через <span className="text-white font-semibold">СБП</span> по номеру телефона на {PAYMENT_BANK}.
            После оплаты нажмите «Я оплатил». Крипта поступит на кошелёк в течение 5-30 минут.
          </p>
        </div>

        <div className="flex gap-3 w-full max-w-sm">
          <button onClick={handleCancel} className="flex-1 rounded-xl border border-white/10 bg-white/[0.02] py-3.5 text-sm font-semibold text-gray-400 hover:bg-white/5 hover:text-white transition-all">Отмена</button>
          <button onClick={handlePaid} className="flex-1 rounded-xl bg-gradient-to-r from-[#00e676] to-[#00c853] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#00e676]/25 hover:shadow-xl hover:shadow-[#00e676]/30 hover:brightness-110 transition-all flex items-center justify-center gap-2">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 6L9 17l-5-5"/></svg>
            Я оплатил
          </button>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <svg className="h-4 w-4 text-[#00e5ff]" viewBox="0 0 24 24" fill="currentColor"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
          <span className="text-xs text-gray-500">Поддержка: <span className="text-[#a29bfe]">@yunamialic</span></span>
        </div>
      </div>
    );
  }

  // ===== MAIN FORM =====
  return (
    <div className="space-y-6">

      {/* ===== ПОЛУЧАЕТЕ (crypto) — FIRST ===== */}
      <div className="rounded-2xl border border-white/5 bg-white/[0.02] overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-3 border-b border-white/5 bg-white/[0.01]">
          <svg className="h-4 w-4 text-[#00e676]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 19V5M5 12l7 7 7-7"/>
          </svg>
          <span className="text-sm font-semibold text-gray-300">Получаете</span>
        </div>
        <div className="p-5 space-y-4">
          {/* Crypto amount + selector */}
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-[10px] font-medium text-gray-600 uppercase tracking-wider mb-1.5">Сумма</label>
              <input
                type="number"
                value={form.receiveAmount}
                onChange={e => handleReceiveChange(e.target.value)}
                placeholder="0.00000000"
                className={`w-full rounded-lg border border-white/5 bg-white/[0.03] px-4 py-3 text-[#00e676] font-mono text-lg placeholder:text-gray-700 focus:border-[#00e676]/30 focus:outline-none focus:ring-1 focus:ring-[#00e676]/20 transition-all ${inputErrorClass('receiveAmount')}`}
              />
              {showErrors && errors.receiveAmount && <p className="text-[10px] text-[#ff5252] mt-1">{errors.receiveAmount}</p>}
            </div>
            <div className="w-36 sm:w-44">
              <label className="block text-[10px] font-medium text-gray-600 uppercase tracking-wider mb-1.5">Крипто</label>
              <div className="relative">
                <select
                  value={form.cryptoCurrency}
                  onChange={e => setForm(prev => ({ ...prev, cryptoCurrency: e.target.value as CryptoCurrency }))}
                  className="w-full appearance-none rounded-lg border border-white/5 bg-white/[0.03] px-4 py-3 text-white font-semibold text-sm focus:border-[#6c5ce7]/50 focus:outline-none focus:ring-1 focus:ring-[#6c5ce7]/30 transition-all cursor-pointer"
                >
                  {CRYPTO_OPTIONS.map(c => (
                    <option key={c.value} value={c.value} className="bg-[#1a1a27]">
                      {c.icon} {c.label}
                    </option>
                  ))}
                </select>
                <svg className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-600 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 9l6 6 6-6"/>
                </svg>
              </div>
            </div>
          </div>

          {/* Wallet + Telegram */}
          <div className="space-y-3">
            <div>
              <label className="block text-[10px] font-medium text-gray-600 uppercase tracking-wider mb-1.5">
                Адрес {selectedCrypto.label} кошелька
              </label>
              <input
                type="text"
                value={form.walletAddress}
                onChange={e => handleFieldChange('walletAddress', e.target.value)}
                placeholder={form.cryptoCurrency === 'BTC' ? 'bc1q...' : form.cryptoCurrency === 'ETH' ? '0x...' : 'Адрес кошелька'}
                className={`w-full rounded-lg border border-white/5 bg-white/[0.03] px-4 py-2.5 text-white text-sm font-mono placeholder:text-gray-700 focus:border-[#6c5ce7]/50 focus:outline-none focus:ring-1 focus:ring-[#6c5ce7]/30 transition-all ${inputErrorClass('walletAddress')}`}
              />
              {showErrors && errors.walletAddress && <p className="text-[10px] text-[#ff5252] mt-1">{errors.walletAddress}</p>}
            </div>
            <div>
              <label className="block text-[10px] font-medium text-gray-600 uppercase tracking-wider mb-1.5">Ваш Telegram</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#00e5ff] text-sm">@</span>
                <input
                  type="text"
                  value={form.telegram}
                  onChange={e => handleFieldChange('telegram', e.target.value)}
                  placeholder="username"
                  className={`w-full rounded-lg border border-white/5 bg-white/[0.03] pl-8 pr-4 py-2.5 text-white text-sm placeholder:text-gray-700 focus:border-[#6c5ce7]/50 focus:outline-none focus:ring-1 focus:ring-[#6c5ce7]/30 transition-all ${inputErrorClass('telegram')}`}
                />
              </div>
              {showErrors && errors.telegram && <p className="text-[10px] text-[#ff5252] mt-1">{errors.telegram}</p>}
            </div>
          </div>
        </div>
      </div>

      {/* ===== ОТДАЁТЕ (fiat) — SECOND ===== */}
      {hasCryptoAmount && (
        <>
          {/* Swap arrow */}
          <div className="flex items-center justify-center -my-2 relative z-10 animate-slide-in">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#1a1a27] shadow-xl">
              <svg className="h-5 w-5 text-[#6c5ce7]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4"/>
              </svg>
            </div>
          </div>

          <div className="rounded-2xl border border-white/5 bg-white/[0.02] overflow-hidden animate-slide-in">
            <div className="flex items-center gap-2 px-5 py-3 border-b border-white/5 bg-white/[0.01]">
              <svg className="h-4 w-4 text-[#ff5252]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 5v14M5 12l7-7 7 7"/>
              </svg>
              <span className="text-sm font-semibold text-gray-300">Отдаёте</span>
            </div>
            <div className="p-5 space-y-4">
              {/* Fiat amount (readonly) + currency */}
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-[10px] font-medium text-gray-600 uppercase tracking-wider mb-1.5">Сумма</label>
                  <input
                    type="text"
                    value={form.sendAmount}
                    readOnly
                    placeholder="—"
                    className="w-full rounded-lg border border-white/5 bg-white/[0.02] px-4 py-3 text-white font-mono text-lg placeholder:text-gray-700 cursor-default select-none opacity-90"
                  />
                </div>
                <div className="w-36 sm:w-44">
                  <label className="block text-[10px] font-medium text-gray-600 uppercase tracking-wider mb-1.5">Валюта</label>
                  <div className="relative">
                    <select
                      value={form.fiatCurrency}
                      onChange={e => setForm(prev => ({ ...prev, fiatCurrency: e.target.value as FiatCurrency }))}
                      className="w-full appearance-none rounded-lg border border-white/5 bg-white/[0.03] px-4 py-3 text-white font-semibold text-sm focus:border-[#6c5ce7]/50 focus:outline-none focus:ring-1 focus:ring-[#6c5ce7]/30 transition-all cursor-pointer"
                    >
                      {FIAT_OPTIONS.map(f => (
                        <option key={f.value} value={f.value} className="bg-[#1a1a27]">
                          {f.symbol} {f.label}
                        </option>
                      ))}
                    </select>
                    <svg className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-600 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M6 9l6 6 6-6"/>
                    </svg>
                  </div>
                </div>
              </div>

              {/* Payment method selector */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Способ оплаты</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setForm(prev => ({ ...prev, paymentMethod: 'sbp' as PaymentMethod }))}
                    className={`relative flex items-center gap-3 rounded-xl border px-4 py-3.5 transition-all ${
                      form.paymentMethod === 'sbp'
                        ? 'border-[#6c5ce7]/50 bg-[#6c5ce7]/10 shadow-lg shadow-[#6c5ce7]/5'
                        : 'border-white/5 bg-white/[0.02] hover:border-white/10 hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${form.paymentMethod === 'sbp' ? 'bg-[#6c5ce7]/20' : 'bg-white/5'}`}>
                      <svg className="h-5 w-5 text-[#6c5ce7]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="5" y="2" width="14" height="20" rx="2"/>
                        <path d="M12 18h.01"/>
                      </svg>
                    </div>
                    <div className="text-left">
                      <div className="text-sm font-semibold text-white">СБП</div>
                      <div className="text-[10px] text-gray-500">Быстрый перевод</div>
                    </div>
                    {form.paymentMethod === 'sbp' && (
                      <div className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#6c5ce7]" />
                    )}
                  </button>
                  <button
                    onClick={() => setForm(prev => ({ ...prev, paymentMethod: 'card' as PaymentMethod }))}
                    className={`relative flex items-center gap-3 rounded-xl border px-4 py-3.5 transition-all ${
                      form.paymentMethod === 'card'
                        ? 'border-[#6c5ce7]/50 bg-[#6c5ce7]/10 shadow-lg shadow-[#6c5ce7]/5'
                        : 'border-white/5 bg-white/[0.02] hover:border-white/10 hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${form.paymentMethod === 'card' ? 'bg-[#6c5ce7]/20' : 'bg-white/5'}`}>
                      <svg className="h-5 w-5 text-[#a29bfe]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="1" y="4" width="22" height="16" rx="2"/>
                        <path d="M1 10h22"/>
                      </svg>
                    </div>
                    <div className="text-left">
                      <div className="text-sm font-semibold text-white">Карта</div>
                      <div className="text-[10px] text-gray-500">Visa / MasterCard / Мир</div>
                    </div>
                    {form.paymentMethod === 'card' && (
                      <div className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#6c5ce7]" />
                    )}
                  </button>
                </div>
              </div>

              {/* Payment method fields */}
              {form.paymentMethod === 'sbp' ? (
                <div className="space-y-3 animate-slide-in">
                  <div>
                    <label className="block text-[10px] font-medium text-gray-600 uppercase tracking-wider mb-1.5">ФИО отправителя</label>
                    <input
                      type="text"
                      value={form.fullName}
                      onChange={e => handleFieldChange('fullName', e.target.value)}
                      placeholder="Иванов Иван Иванович"
                      className={`w-full rounded-lg border border-white/5 bg-white/[0.03] px-4 py-2.5 text-white text-sm placeholder:text-gray-700 focus:border-[#6c5ce7]/50 focus:outline-none focus:ring-1 focus:ring-[#6c5ce7]/30 transition-all ${inputErrorClass('fullName')}`}
                    />
                    {showErrors && errors.fullName && <p className="text-[10px] text-[#ff5252] mt-1">{errors.fullName}</p>}
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-gray-600 uppercase tracking-wider mb-1.5">Номер телефона</label>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={e => handleFieldChange('phone', formatPhone(e.target.value))}
                      placeholder="+7 (999) 123-45-67"
                      className={`w-full rounded-lg border border-white/5 bg-white/[0.03] px-4 py-2.5 text-white text-sm font-mono placeholder:text-gray-700 focus:border-[#6c5ce7]/50 focus:outline-none focus:ring-1 focus:ring-[#6c5ce7]/30 transition-all ${inputErrorClass('phone')}`}
                    />
                    {showErrors && errors.phone && <p className="text-[10px] text-[#ff5252] mt-1">{errors.phone}</p>}
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-gray-600 uppercase tracking-wider mb-1.5">Телефон, с которого будет перевод</label>
                    <input
                      type="tel"
                      value={form.transferPhone}
                      onChange={e => handleFieldChange('transferPhone', formatPhone(e.target.value))}
                      placeholder="+7 (999) 123-45-67"
                      className={`w-full rounded-lg border border-white/5 bg-white/[0.03] px-4 py-2.5 text-white text-sm font-mono placeholder:text-gray-700 focus:border-[#6c5ce7]/50 focus:outline-none focus:ring-1 focus:ring-[#6c5ce7]/30 transition-all ${inputErrorClass('transferPhone')}`}
                    />
                    {showErrors && errors.transferPhone && <p className="text-[10px] text-[#ff5252] mt-1">{errors.transferPhone}</p>}
                  </div>
                </div>
              ) : (
                <div className="space-y-3 animate-slide-in">
                  <div>
                    <label className="block text-[10px] font-medium text-gray-600 uppercase tracking-wider mb-1.5">Номер карты</label>
                    <input
                      type="text"
                      value={form.cardNumber}
                      onChange={e => handleFieldChange('cardNumber', formatCardNumber(e.target.value))}
                      placeholder="0000 0000 0000 0000"
                      maxLength={19}
                      className={`w-full rounded-lg border border-white/5 bg-white/[0.03] px-4 py-2.5 text-white text-sm font-mono placeholder:text-gray-700 focus:border-[#6c5ce7]/50 focus:outline-none focus:ring-1 focus:ring-[#6c5ce7]/30 transition-all tracking-widest ${inputErrorClass('cardNumber')}`}
                    />
                    {showErrors && errors.cardNumber && <p className="text-[10px] text-[#ff5252] mt-1">{errors.cardNumber}</p>}
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-gray-600 uppercase tracking-wider mb-1.5">Номер телефона</label>
                    <input
                      type="tel"
                      value={form.cardPhone}
                      onChange={e => handleFieldChange('cardPhone', formatPhone(e.target.value))}
                      placeholder="+7 (999) 123-45-67"
                      className={`w-full rounded-lg border border-white/5 bg-white/[0.03] px-4 py-2.5 text-white text-sm font-mono placeholder:text-gray-700 focus:border-[#6c5ce7]/50 focus:outline-none focus:ring-1 focus:ring-[#6c5ce7]/30 transition-all ${inputErrorClass('cardPhone')}`}
                    />
                    {showErrors && errors.cardPhone && <p className="text-[10px] text-[#ff5252] mt-1">{errors.cardPhone}</p>}
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-gray-600 uppercase tracking-wider mb-1.5">ФИО владельца карты</label>
                    <input
                      type="text"
                      value={form.cardFullName}
                      onChange={e => handleFieldChange('cardFullName', e.target.value)}
                      placeholder="Иванов Иван Иванович"
                      className={`w-full rounded-lg border border-white/5 bg-white/[0.03] px-4 py-2.5 text-white text-sm placeholder:text-gray-700 focus:border-[#6c5ce7]/50 focus:outline-none focus:ring-1 focus:ring-[#6c5ce7]/30 transition-all ${inputErrorClass('cardFullName')}`}
                    />
                    {showErrors && errors.cardFullName && <p className="text-[10px] text-[#ff5252] mt-1">{errors.cardFullName}</p>}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Rate info */}
      <div className="rounded-xl border border-white/5 bg-white/[0.02] px-5 py-3">
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-500">Курс</span>
          <span className="font-mono text-gray-300">
            1 {selectedCrypto.label} ≈ {rawRate.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} {selectedFiat.symbol}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs mt-1.5">
          <span className="text-gray-500">Комиссия сервиса</span>
          <span className="font-mono text-[#00e676]">1.5%</span>
        </div>
      </div>

      {/* Email + Submit */}
      <div>
        <label className="block text-[10px] font-medium text-gray-600 uppercase tracking-wider mb-1.5">Ваш Email</label>
        <input
          type="email"
          value={form.email}
          onChange={e => handleFieldChange('email', e.target.value)}
          placeholder="your@email.com"
          className={`w-full rounded-lg border border-white/5 bg-white/[0.03] px-4 py-2.5 text-white text-sm placeholder:text-gray-700 focus:border-[#6c5ce7]/50 focus:outline-none focus:ring-1 focus:ring-[#6c5ce7]/30 transition-all ${inputErrorClass('email')}`}
        />
        {showErrors && errors.email && <p className="text-[10px] text-[#ff5252] mt-1">{errors.email}</p>}
      </div>

      <button
        onClick={handleSubmit}
        disabled={sending}
        className="w-full rounded-xl bg-gradient-to-r from-[#6c5ce7] to-[#a29bfe] py-4 text-base font-bold text-white shadow-lg shadow-[#6c5ce7]/25 hover:shadow-xl hover:shadow-[#6c5ce7]/30 hover:brightness-110 active:brightness-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {sending ? (
          <>
            <div className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
            Отправка...
          </>
        ) : (
          <>
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Создать заявку
          </>
        )}
      </button>

      <p className="text-center text-[10px] text-gray-600">
        Нажимая кнопку, вы соглашаетесь с{' '}
        <button onClick={() => setShowRules(true)} className="text-[#a29bfe] hover:underline">правилами сервиса</button>
        {' '}• Данные заявки будут отправлены оператору в Telegram
      </p>

      <Modal open={showRules} onClose={() => setShowRules(false)} title="Правила сервиса cash.lab">
        <ServiceRules />
      </Modal>
    </div>
  );
}
