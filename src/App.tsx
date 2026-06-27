import { useState, useRef, useCallback } from 'react';
import Header from './components/Header';
import CryptoTicker from './components/CryptoTicker';
import ExchangeForm from './components/ExchangeForm';
import RatesTable from './components/RatesTable';
import Features from './components/Features';
import Modal from './components/Modal';
import { UserAgreement, AMLKYCPolicy } from './components/LegalDocs';
import { useCryptoPrices } from './hooks/useCryptoPrices';

export default function App() {
  const { prices, loading, isLive, getRate, prevPrices, countdown } = useCryptoPrices();
  const [showAgreement, setShowAgreement] = useState(false);
  const [showAML, setShowAML] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [orderActive, setOrderActive] = useState(false);
  const [pipDone, setPipDone] = useState(false);
  const [pipClosing, setPipClosing] = useState(false);
  const [pipStatus, setPipStatus] = useState('form');
  const exchangeRef = useRef<HTMLDivElement>(null);

  const handleLogoClick = useCallback(() => {
    const el = document.getElementById('exchange');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleMinimize = useCallback(() => {
    setIsMinimized(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleExpand = useCallback(() => {
    setIsMinimized(false);
    setTimeout(() => exchangeRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
  }, []);

  const handleStatusChange = useCallback((s: string) => {
    setPipStatus(s);
    if (s === 'waiting' || s === 'confirmed' || s === 'payment') {
      setOrderActive(true);
    } else {
      setOrderActive(false);
      setIsMinimized(false);
      setPipDone(false);
      setPipClosing(false);
    }
  }, []);

  const handleComplete = useCallback(() => {
    setPipDone(true);
    if (isMinimized) {
      setTimeout(() => {
        setPipClosing(true);
        setTimeout(() => {
          setIsMinimized(false);
          setPipDone(false);
          setPipClosing(false);
        }, 500);
      }, 4000);
    }
  }, [isMinimized]);

  const showPip = isMinimized && orderActive;

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white font-sans">
      {/* BG */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-[#6c5ce7]/[0.04] rounded-full blur-[120px]" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-[#a29bfe]/[0.03] rounded-full blur-[100px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-[#00e5ff]/[0.02] rounded-full blur-[150px]" />
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: `linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)`, backgroundSize: '60px 60px' }} />
      </div>

      <div className="relative z-10">
        <Header onLogoClick={handleLogoClick} />
        <CryptoTicker prices={prices} isLive={isLive} countdown={countdown} />

        <section className="relative py-12 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="text-center mb-12 sm:mb-16 animate-slide-in">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#6c5ce7]/20 bg-[#6c5ce7]/10 px-4 py-1.5 mb-6">
                <div className="h-1.5 w-1.5 rounded-full bg-[#00e676] animate-pulse" />
                <span className="text-xs font-medium text-[#a29bfe]">Автоматический обмен 24/7</span>
              </div>
              <h2 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight mb-4 sm:mb-6">
                Обменивайте крипту<br />
                <span className="bg-gradient-to-r from-[#6c5ce7] via-[#a29bfe] to-[#00e5ff] bg-clip-text text-transparent">быстро и безопасно</span>
              </h2>
              <p className="text-sm sm:text-lg text-gray-500 max-w-xl mx-auto leading-relaxed">
                RUB, USD, EUR, KZT, UAH → BTC, ETH, USDT, SOL и другие. Живые курсы, минимальные комиссии, мгновенное исполнение.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 lg:gap-8" id="exchange" ref={exchangeRef}>
              <div className="lg:col-span-3 order-1">
                <div className="rounded-2xl border border-white/5 bg-[#12121a] sm:bg-[#12121a]/80 sm:backdrop-blur-xl p-4 sm:p-8 shadow-2xl shadow-black/20 overflow-visible">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <svg className="h-5 w-5 text-[#6c5ce7]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4"/>
                      </svg>
                      Обмен валют
                    </h3>
                    {loading ? (
                      <div className="flex items-center gap-2 text-xs text-gray-600">
                        <div className="h-3 w-3 rounded-full border-2 border-[#6c5ce7]/30 border-t-[#6c5ce7] animate-spin" />
                        Загрузка...
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <div className={`h-1.5 w-1.5 rounded-full ${isLive ? 'bg-[#00e676]' : 'bg-[#ffab40]'} animate-pulse`} />
                        <span className="text-[10px] font-mono text-gray-500">{isLive ? 'LIVE' : 'CACHED'}</span>
                        <span className="text-[10px] font-mono text-gray-600">· {countdown}с</span>
                      </div>
                    )}
                  </div>

                  {/* Placeholder when minimized */}
                  {isMinimized && (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#6c5ce7]/10 border border-[#6c5ce7]/20">
                        <div className="h-5 w-5 rounded-full border-2 border-[#6c5ce7]/30 border-t-[#6c5ce7] animate-spin" />
                      </div>
                      <p className="text-sm text-gray-400 mb-1">Обмен выполняется</p>
                      <p className="text-[10px] text-gray-600 mb-4">Смотрите статус в окне справа внизу</p>
                      <button onClick={handleExpand} className="rounded-lg bg-white/5 border border-white/10 px-4 py-2 text-xs text-[#a29bfe] hover:bg-white/10 transition-all">
                        Развернуть
                      </button>
                    </div>
                  )}

                  {/* Form always renders here — hidden via CSS when minimized, so state is preserved */}
                  <div className={isMinimized ? 'hidden' : ''}>
                    <ExchangeForm
                      getRate={getRate}
                      onMinimize={handleMinimize}
                      isMinimized={isMinimized}
                      onComplete={handleComplete}
                      onStatusChange={handleStatusChange}
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-2 order-2 space-y-6" id="rates">
                <RatesTable prices={prices} prevPrices={prevPrices} />
                <Features />
              </div>
            </div>
          </div>
        </section>

        <footer className="border-t border-white/5 bg-[#0a0a0f]/90 backdrop-blur-sm">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 sm:py-12">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#6c5ce7] to-[#a29bfe]">
                  <svg className="h-4 w-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>
                  </svg>
                </div>
                <span className="text-sm font-bold text-white">cash<span className="text-[#6c5ce7]">.</span>lab</span>
              </div>
              <div className="flex items-center gap-6 text-xs text-gray-600">
                <button onClick={() => setShowAgreement(true)} className="hover:text-gray-400 transition-colors">Пользовательское соглашение</button>
                <button onClick={() => setShowAML(true)} className="hover:text-gray-400 transition-colors">Политика AML/KYC</button>
              </div>
              <p className="text-[10px] text-gray-700 font-mono">© 2026 cash.lab</p>
            </div>
          </div>
        </footer>
      </div>

      {/* ===== FLOATING PIP WINDOW ===== */}
      {showPip && (
        <div className={`fixed bottom-4 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-white/10 bg-[#12121a]/95 backdrop-blur-xl shadow-2xl shadow-black/40 overflow-hidden transition-all duration-500 ${pipClosing ? 'opacity-0 scale-90 translate-y-4' : 'opacity-100 scale-100 translate-y-0'}`}>
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/5 bg-white/[0.02]">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-[#00e676] animate-pulse" />
              <span className="text-xs font-semibold text-gray-300">Обмен в процессе</span>
            </div>
            <button onClick={handleExpand} className="flex h-6 w-6 items-center justify-center rounded hover:bg-white/5 transition-colors" title="Развернуть">
              <svg className="h-3 w-3 text-gray-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>
              </svg>
            </button>
          </div>

          {/* Content — reflects actual status */}
          {pipDone ? (
            <div className="p-6 text-center animate-slide-in">
              <div className="mb-3 flex h-12 w-12 mx-auto items-center justify-center rounded-full bg-[#00e676]/10 border border-[#00e676]/20">
                <svg className="h-6 w-6 text-[#00e676]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M20 6L9 17l-5-5"/></svg>
              </div>
              <p className="text-sm font-bold text-white mb-1">Успешно!</p>
              <p className="text-xs text-gray-400">Спасибо за обмен! 🎉</p>
            </div>
          ) : pipStatus === 'confirmed' ? (
            <div className="px-4 py-3">
              <div className="flex items-center justify-center gap-3 mb-2">
                <svg className="h-5 w-5 text-[#00e676]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M20 6L9 17l-5-5"/></svg>
                <span className="text-xs text-[#00e676] font-semibold">Оплата подтверждена</span>
              </div>
              <p className="text-[10px] text-gray-500 text-center">Отправка крипты на кошелёк...</p>
            </div>
          ) : pipStatus === 'rejected' ? (
            <div className="px-4 py-3">
              <div className="flex items-center justify-center gap-3 mb-2">
                <svg className="h-5 w-5 text-[#ff5252]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><path d="M15 9l-6 6M9 9l6 6"/></svg>
                <span className="text-xs text-[#ff5252] font-semibold">Оплата отклонена</span>
              </div>
              <p className="text-[10px] text-gray-500 text-center">Нажмите «развернуть» для деталей</p>
            </div>
          ) : (
            <div className="px-4 py-3">
              <div className="flex items-center justify-center gap-3 mb-2">
                <div className="h-5 w-5 rounded-full border-2 border-[#6c5ce7]/30 border-t-[#6c5ce7] animate-spin" />
                <span className="text-xs text-gray-300">Ожидание оператора...</span>
              </div>
              <p className="text-[10px] text-gray-600 text-center">Нажмите «развернуть» для деталей</p>
            </div>
          )}
        </div>
      )}

      <Modal open={showAgreement} onClose={() => setShowAgreement(false)} title="Пользовательское соглашение">
        <UserAgreement />
      </Modal>
      <Modal open={showAML} onClose={() => setShowAML(false)} title="Политика AML/KYC">
        <AMLKYCPolicy />
      </Modal>
    </div>
  );
}
