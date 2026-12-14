'use client';

import { FormEvent, useMemo, useState } from 'react';
import Link from 'next/link';
import { buildGuideReply } from '@/lib/guide-assistant.mjs';

type Message = { id: number; role: 'assistant' | 'user'; text: string; locale: string };
const LABELS: Record<string, { title: string; subtitle: string; placeholder: string; send: string; clear: string }> = {
  en: { title: 'Foresight Paths Guide', subtitle: 'Ask in your language. Answers are grounded in the current application capabilities.', placeholder: 'Ask a question about the app…', send: 'Send', clear: 'Clear conversation' },
  ar: { title: 'مرشد Foresight Paths', subtitle: 'اسأل بلغتك. الإجابات مبنية على إمكانات التطبيق الحالية.', placeholder: 'اكتب سؤالك عن التطبيق…', send: 'إرسال', clear: 'مسح المحادثة' },
  fr: { title: 'Guide Foresight Paths', subtitle: 'Posez votre question dans votre langue.', placeholder: 'Posez une question sur l’application…', send: 'Envoyer', clear: 'Effacer la conversation' },
  id: { title: 'Panduan Foresight Paths', subtitle: 'Ajukan pertanyaan dalam bahasa Anda.', placeholder: 'Tanyakan sesuatu tentang aplikasi…', send: 'Kirim', clear: 'Hapus percakapan' },
  vi: { title: 'Hướng dẫn Foresight Paths', subtitle: 'Đặt câu hỏi bằng ngôn ngữ của bạn.', placeholder: 'Đặt câu hỏi về ứng dụng…', send: 'Gửi', clear: 'Xóa cuộc trò chuyện' },
};
const SUGGESTIONS: Record<string, string[]> = {
  en: ['How do evidence labels work?', 'What can Hermes do?', 'How do I use the agent catalogue?', 'Are Pi payments enabled?'],
  ar: ['كيف تعمل تصنيفات الأدلة؟', 'ما الذي يستطيع Hermes فعله؟', 'كيف أستخدم كتالوج الوكلاء؟', 'هل مدفوعات Pi مفعلة؟'],
  fr: ['Comment fonctionnent les niveaux de preuve ?', 'Que peut faire Hermes ?', 'Comment utiliser le catalogue ?', 'Les paiements Pi sont-ils activés ?'],
  id: ['Bagaimana label bukti bekerja?', 'Apa yang dapat dilakukan Hermes?', 'Bagaimana memakai katalog agen?', 'Apakah pembayaran Pi aktif?'],
  vi: ['Nhãn bằng chứng hoạt động thế nào?', 'Hermes có thể làm gì?', 'Cách dùng danh mục tác nhân?', 'Thanh toán Pi đã bật chưa?'],
};

export default function UserGuideAssistant() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [counter, setCounter] = useState(0);
  const currentLocale = useMemo(() => messages.at(-1)?.locale || 'en', [messages]);
  const labels = LABELS[currentLocale] || LABELS.en;

  function send(value = draft) {
    const text = value.trim();
    if (!text) return;
    const response = buildGuideReply(text);
    const nextId = counter + 1;
    setCounter(nextId + 1);
    setMessages((existing) => [
      ...existing,
      { id: nextId, role: 'user', text, locale: response.locale },
      { id: nextId + 1, role: 'assistant', text: response.answer, locale: response.locale },
    ]);
    setDraft('');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send();
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-6 px-4 py-10 text-white sm:px-6">
      <header className="space-y-3">
        <Link href="/" className="text-sm text-violet-300 hover:text-violet-200">← Foresight Paths</Link>
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-violet-300">Help centre · Multilingual</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{labels.title}</h1>
        <p className="max-w-2xl text-sm leading-6 text-slate-300">{labels.subtitle}</p>
      </header>

      <section aria-label="Conversation" className="flex min-h-[420px] flex-col gap-4 rounded-2xl border border-white/10 bg-[#11111b] p-4 sm:p-6">
        {messages.length === 0 ? (
          <div className="space-y-4">
            <div className="max-w-2xl rounded-2xl rounded-tl-sm bg-violet-950/70 p-4 text-sm leading-7 text-violet-50">
              {buildGuideReply('').answer}
            </div>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.en.map((suggestion) => (
                <button key={suggestion} type="button" onClick={() => send(suggestion)} className="rounded-full border border-white/10 px-3 py-2 text-left text-xs text-slate-300 hover:border-violet-400/60 hover:text-white">
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {messages.map((message) => (
              <div key={message.id} className={message.role === 'user' ? 'ml-auto max-w-[90%] rounded-2xl rounded-tr-sm bg-white/10 p-4 text-sm leading-7 text-white' : 'max-w-[95%] rounded-2xl rounded-tl-sm bg-violet-950/70 p-4 text-sm leading-7 text-violet-50'}>
                <p className="mb-1 text-[10px] uppercase tracking-wider text-slate-400">{message.role === 'user' ? 'You' : 'Foresight Guide'} · {message.locale.toUpperCase()}</p>
                <p dir={message.locale === 'ar' ? 'rtl' : 'auto'}>{message.text}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap gap-2">
        {(SUGGESTIONS[currentLocale] || SUGGESTIONS.en).map((suggestion) => (
          <button key={suggestion} type="button" onClick={() => send(suggestion)} className="rounded-full border border-white/10 px-3 py-2 text-left text-xs text-slate-300 hover:border-violet-400/60 hover:text-white">
            {suggestion}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="flex gap-2">
        <label className="sr-only" htmlFor="guide-question">Question</label>
        <input id="guide-question" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={labels.placeholder} className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#11111b] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-violet-400" />
        <button type="submit" disabled={!draft.trim()} className="rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40">{labels.send}</button>
      </form>
      <div className="flex justify-between text-xs text-slate-500">
        <span>English · العربية · Français · Bahasa Indonesia · Tiếng Việt</span>
        <button type="button" onClick={() => { setMessages([]); setDraft(''); }} className="hover:text-slate-300">{labels.clear}</button>
      </div>
      <p className="text-xs leading-5 text-slate-500">This is an in-app capability guide, not a live financial advisor or a source-verification engine. It does not make payments, run agents, or deploy contracts.</p>
    </main>
  );
}
