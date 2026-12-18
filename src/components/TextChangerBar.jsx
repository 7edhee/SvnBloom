import React, { useEffect, useRef, useState } from 'react';
import { Globe, Loader2, RotateCcw, X } from 'lucide-react';
import { translateSentenceTo120 } from '../utils/translateClient.js';

const QUICK_SENTENCES = [
  'You are my universe',
  'Thank you for everything',
  'Happy birthday',
  'Thinking of you',
];

export const TextChangerBar = ({
  currentPhrase,
  onApplyTranslation,
  onClose,
}) => {
  const [draft, setDraft] = useState(currentPhrase);
  const [translating, setTranslating] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const inputRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    setDraft(currentPhrase);
  }, [currentPhrase]);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const submitSentence = async (targetText) => {
    const clean = String(targetText ?? draft).trim();
    if (!clean) {
      setErrorMsg('Please enter any sentence or phrase.');
      return;
    }

    setErrorMsg(null);
    setTranslating(true);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await translateSentenceTo120(clean, controller.signal);
      onApplyTranslation(result.phrase, result.entries);
      onClose();
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setErrorMsg(
        err instanceof Error ? err.message : 'Translation failed. Please try again.'
      );
    } finally {
      setTranslating(false);
    }
  };

  return (
    <div className="w-[min(560px,92vw)] rounded-xl bg-[#111015]/95 border border-white/15 p-3.5 shadow-2xl space-y-3 text-left">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-xs font-medium text-zinc-100">
            Change Flower Sentence
          </h3>
          <p className="text-[11px] text-zinc-400">
            Enter any sentence to auto-translate across all 120 languages.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sentence editor"
          className="p-1 text-zinc-400 hover:text-white rounded-md hover:bg-white/[0.06] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitSentence(draft);
        }}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
      >
        <input
          ref={inputRef}
          type="text"
          maxLength={160}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type any sentence..."
          aria-label="Sentence to translate into 120 languages"
          className="flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm bg-black/60 text-white placeholder:text-zinc-500 border border-white/15 rounded-lg focus:outline-none focus:border-pink-400"
        />

        <div className="flex items-center gap-1.5 shrink-0">
          {currentPhrase.toLowerCase() !== 'i love you' && (
            <button
              type="button"
              disabled={translating}
              onClick={() => {
                setDraft('I love you');
                submitSentence('I love you');
              }}
              title="Reset back to I love you"
              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-zinc-300 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}

          <button
            type="submit"
            disabled={translating || !draft.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-pink-500 hover:bg-pink-400 disabled:opacity-50 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {translating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Globe className="w-3.5 h-3.5" />
            )}
            <span>{translating ? 'Translating 120...' : 'Translate 120'}</span>
          </button>
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-1.5">
        {QUICK_SENTENCES.map((sample) => (
          <button
            key={sample}
            type="button"
            disabled={translating}
            onClick={() => {
              setDraft(sample);
              submitSentence(sample);
            }}
            className="px-2 py-1 text-[11px] text-zinc-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            {sample}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-lg px-3 py-2">
          {errorMsg}
        </div>
      )}
    </div>
  );
};
