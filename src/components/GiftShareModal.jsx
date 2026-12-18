import React, { useEffect, useState } from 'react';
import { Check, Copy, Globe, Loader2, Sparkles, X } from 'lucide-react';
import { copyGiftShareLink } from '../utils/giftLink.js';
import { translateSentenceTo120 } from '../utils/translateClient.js';

export const GiftShareModal = ({
  isOpen,
  onClose,
  species,
  paletteId,
  customHex,
  fontId,
  bloom,
  currentPhrase,
  currentEntries,
  giftTo,
  giftFrom,
  giftNote,
  onApplyGiftConfig,
  onPreviewUnboxing,
}) => {
  const [draftPhrase, setDraftPhrase] = useState(currentPhrase);
  const [draftTo, setDraftTo] = useState(giftTo);
  const [draftFrom, setDraftFrom] = useState(giftFrom);
  const [draftNote, setDraftNote] = useState(giftNote);
  const [translating, setTranslating] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [copied, setCopied] = useState(false);
  const [translatedPhraseKey, setTranslatedPhraseKey] = useState(currentPhrase.trim().toLowerCase());
  const [cachedEntries, setCachedEntries] = useState(currentEntries);

  useEffect(() => {
    if (isOpen) {
      setDraftPhrase(currentPhrase);
      setDraftTo(giftTo);
      setDraftFrom(giftFrom);
      setDraftNote(giftNote);
      setCachedEntries(currentEntries);
      setTranslatedPhraseKey(currentPhrase.trim().toLowerCase());
      setErrorMsg(null);
    }
  }, [isOpen, currentPhrase, currentEntries, giftTo, giftFrom, giftNote]);

  if (!isOpen) return null;

  const handleTranslateAndApply = async () => {
    const clean = draftPhrase.trim() || 'I love you';
    setErrorMsg(null);

    if (clean.toLowerCase() === translatedPhraseKey && cachedEntries.length === 120) {
      onApplyGiftConfig({
        phrase: clean,
        entries: cachedEntries,
        to: draftTo.trim(),
        from: draftFrom.trim(),
        note: draftNote.trim(),
      });
      return cachedEntries;
    }

    setTranslating(true);
    try {
      const result = await translateSentenceTo120(clean);
      setCachedEntries(result.entries);
      setTranslatedPhraseKey(result.phrase.toLowerCase());
      onApplyGiftConfig({
        phrase: result.phrase,
        entries: result.entries,
        to: draftTo.trim(),
        from: draftFrom.trim(),
        note: draftNote.trim(),
      });
      return result.entries;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Translation failed. Try again.');
      return null;
    } finally {
      setTranslating(false);
    }
  };

  const handleCopyLink = async () => {
    const entries = await handleTranslateAndApply();
    if (!entries) return;

    const cleanPhrase = draftPhrase.trim() || 'I love you';
    const { url, copied: didCopy } = await copyGiftShareLink({
      species,
      paletteId,
      customHex,
      fontId,
      bloom,
      phrase: cleanPhrase,
      to: draftTo.trim(),
      from: draftFrom.trim(),
      note: draftNote.trim(),
      translations: entries.map((e) => e.phrase),
    });

    window.history.replaceState(null, '', url);

    if (didCopy) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      setErrorMsg('Gift parameters updated in your browser address bar.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gift-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#111015] border border-white/15 p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="gift-modal-title" className="font-display text-lg font-semibold text-white">
              Personalize &amp; Share Gift
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Translate your message across 120 languages and share a personalized 3D flower link.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close gift editor"
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="gift-phrase" className="block text-xs font-medium text-zinc-300 mb-1">
              Flower sentence (translated into 120 languages)
            </label>
            <input
              id="gift-phrase"
              type="text"
              maxLength={160}
              value={draftPhrase}
              onChange={(e) => setDraftPhrase(e.target.value)}
              placeholder="I love you"
              className="w-full px-3 py-2 text-sm bg-black/50 text-white placeholder:text-zinc-500 border border-white/15 rounded-lg focus:outline-none focus:border-pink-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="gift-to" className="block text-xs font-medium text-zinc-300 mb-1">
                Recipient (optional)
              </label>
              <input
                id="gift-to"
                type="text"
                maxLength={32}
                value={draftTo}
                onChange={(e) => setDraftTo(e.target.value)}
                placeholder="For Maya"
                className="w-full px-3 py-2 text-sm bg-black/50 text-white placeholder:text-zinc-500 border border-white/15 rounded-lg focus:outline-none focus:border-pink-400"
              />
            </div>
            <div>
              <label htmlFor="gift-from" className="block text-xs font-medium text-zinc-300 mb-1">
                From (optional)
              </label>
              <input
                id="gift-from"
                type="text"
                maxLength={32}
                value={draftFrom}
                onChange={(e) => setDraftFrom(e.target.value)}
                placeholder="Alex"
                className="w-full px-3 py-2 text-sm bg-black/50 text-white placeholder:text-zinc-500 border border-white/15 rounded-lg focus:outline-none focus:border-pink-400"
              />
            </div>
          </div>

          <div>
            <label htmlFor="gift-note" className="block text-xs font-medium text-zinc-300 mb-1">
              Dedication note (optional)
            </label>
            <textarea
              id="gift-note"
              rows={2}
              maxLength={140}
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              placeholder="Write a short note that appears with the bloom..."
              className="w-full px-3 py-2 text-sm bg-black/50 text-white placeholder:text-zinc-500 border border-white/15 rounded-lg focus:outline-none focus:border-pink-400 resize-none"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-lg px-3 py-2">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={translating}
            onClick={async () => {
              const ok = await handleTranslateAndApply();
              if (ok) {
                onClose();
                onPreviewUnboxing?.();
              }
            }}
            className="text-xs text-zinc-400 hover:text-zinc-200 underline underline-offset-4 disabled:opacity-50 cursor-pointer"
          >
            Preview Unboxing
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={translating}
              onClick={async () => {
                const ok = await handleTranslateAndApply();
                if (ok) onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-50 text-zinc-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {translating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Globe className="w-3.5 h-3.5" />
              )}
              <span>{translating ? 'Translating 120...' : 'Apply'}</span>
            </button>

            <button
              type="button"
              disabled={translating}
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-pink-500 hover:bg-pink-400 disabled:opacity-50 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5" />
              ) : translating ? (
                <Sparkles className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'Link Copied' : 'Copy Gift Link'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
