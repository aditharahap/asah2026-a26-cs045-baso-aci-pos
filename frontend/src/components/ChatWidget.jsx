import { useEffect, useRef, useState } from 'react';
import { USE_API } from '../api/orderApi.js';
import { chatApi } from '../api/chatApi.js';

const QUICK_QUESTIONS = [
  'Bahan apa yang hampir habis?',
  'Harga Baso Aci Komplit berapa?',
  'Bagaimana cara membatalkan pesanan?',
];

const INITIAL_MESSAGE = {
  id: 0,
  role: 'assistant',
  text: 'Halo! Saya asisten Kedai Baso Aci Classic. Tanyakan stok, menu dan harga, resep, penjualan, atau cara memakai aplikasi.',
};

const SOURCE_LABEL = {
  'groq-api': 'Asisten AI',
  'static-fallback': 'Jawaban cadangan',
  rule: 'Jawaban sistem',
};

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [sending, setSending] = useState(false);
  const messageId = useRef(0);
  const messagesEnd = useRef(null);
  const input = useRef(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  async function send(text = question) {
    const pertanyaan = text.trim();
    if (!USE_API || sending || pertanyaan.length < 2 || pertanyaan.length > 500) return;

    const userMessage = { id: ++messageId.current, role: 'user', text: pertanyaan };
    setMessages((current) => [...current, userMessage]);
    setQuestion('');
    setSending(true);

    try {
      const answer = await chatApi.ask(pertanyaan);
      setMessages((current) => [...current, {
        id: ++messageId.current,
        role: 'assistant',
        text: answer.jawaban,
        source: answer.source,
        isFallback: answer.is_fallback,
        sources: answer.sumber ?? [],
      }]);
    } catch (error) {
      setMessages((current) => [...current, {
        id: ++messageId.current,
        role: 'assistant',
        text: `Chatbot tidak dapat menjawab saat ini. ${error.message}`,
        isError: true,
      }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="chat-widget">
      {open && (
        <section className="chat-panel" aria-label="Chat asisten kedai">
          <header className="chat-header">
            <div>
              <strong>Asisten Kedai</strong>
              <span>Baso Aci Classic</span>
            </div>
            <button type="button" className="chat-close" aria-label="Tutup chatbot"
              onClick={() => setOpen(false)}>×</button>
          </header>

          <div className="chat-messages" aria-live="polite" aria-relevant="additions text">
            {messages.map((message) => (
              <article className={`chat-message ${message.role} ${message.isError ? 'error' : ''}`}
                key={message.id}>
                <p>{message.text}</p>
                {message.role === 'assistant' && message.source && (
                  <small>{SOURCE_LABEL[message.source] ?? 'Asisten'}{message.isFallback ? ' · mode cadangan' : ''}</small>
                )}
                {message.sources?.length > 0 && (
                  <details className="chat-sources">
                    <summary>Sumber jawaban</summary>
                    {message.sources.map((source, index) => (
                      <span key={`${source.sumber}-${index}`}>{source.judul} · {source.sumber}</span>
                    ))}
                  </details>
                )}
              </article>
            ))}
            {messages.length === 1 && USE_API && (
              <div className="chat-quick-questions" aria-label="Contoh pertanyaan">
                {QUICK_QUESTIONS.map((item) => (
                  <button type="button" key={item} disabled={sending} onClick={() => send(item)}>
                    {item}
                  </button>
                ))}
              </div>
            )}
            {sending && <p className="chat-typing" role="status">Asisten sedang mengetik…</p>}
            <div ref={messagesEnd} />
          </div>

          {!USE_API && (
            <p className="chat-unavailable" role="status">
              Chatbot tersedia saat aplikasi terhubung ke back-end. Atur `VITE_API_BASE_URL` untuk mengaktifkannya.
            </p>
          )}
          <form className="chat-form" onSubmit={(event) => { event.preventDefault(); send(); }}>
            <input
              ref={input}
              value={question}
              maxLength={500}
              aria-label="Tulis pertanyaan untuk chatbot"
              placeholder="Tulis pertanyaan..."
              onChange={(event) => setQuestion(event.target.value)}
              disabled={!USE_API || sending}
            />
            <button type="submit" aria-label="Kirim pertanyaan"
              disabled={!USE_API || sending || question.trim().length < 2}>
              {sending ? '…' : 'Kirim'}
            </button>
            <small>{question.length}/500</small>
          </form>
        </section>
      )}

      <button type="button" className="chat-launcher" aria-expanded={open}
        aria-label={open ? 'Tutup asisten kedai' : 'Buka asisten kedai'}
        onClick={() => setOpen((current) => !current)}>
        <span aria-hidden="true">{open ? '×' : '💬'}</span>
        <span>{open ? 'Tutup' : 'Tanya AI'}</span>
      </button>
    </div>
  );
}
