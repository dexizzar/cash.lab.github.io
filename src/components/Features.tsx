const features = [
  {
    icon: (
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M13 10V3L4 14h7v7l9-11h-7z" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
    title: 'Моментальный обмен',
    desc: 'Автоматическая обработка заявок 24/7. Среднее время — 5 минут.',
    color: '#ffab40',
  },
  {
    icon: (
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
    title: 'Безопасность',
    desc: 'SSL-шифрование, верификация и защита от мошенничества.',
    color: '#00e676',
  },
  {
    icon: (
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" strokeLinecap="round"/>
      </svg>
    ),
    title: 'Живые курсы',
    desc: 'Курсы обновляются каждые 10 секунд с мировых бирж.',
    color: '#6c5ce7',
  },
  {
    icon: (
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
    title: 'Поддержка 24/7',
    desc: 'Техподдержка в Telegram. Ответим на любой вопрос.',
    color: '#00e5ff',
  },
];

export default function Features() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {features.map((f, i) => (
        <div
          key={i}
          className="group rounded-xl border border-white/5 bg-white/[0.02] p-5 hover:border-white/10 hover:bg-white/[0.04] transition-all"
        >
          <div
            className="flex h-10 w-10 items-center justify-center rounded-lg mb-3 transition-transform group-hover:scale-110"
            style={{ backgroundColor: `${f.color}15`, color: f.color }}
          >
            {f.icon}
          </div>
          <h4 className="text-sm font-semibold text-white mb-1">{f.title}</h4>
          <p className="text-xs text-gray-500 leading-relaxed">{f.desc}</p>
        </div>
      ))}
    </div>
  );
}
