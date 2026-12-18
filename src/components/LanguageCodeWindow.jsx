import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';

export const LanguageCodeWindow = ({
  entries,
  activeLanguagesCount,
  isComplete,
  highlightLang,
  onSelectLanguage,
  onUserInteract,
}) => {
  const scrollContainerRef = useRef(null);
  const rowRefs = useRef({});
  const [query, setQuery] = useState('');
  const [userScrolled, setUserScrolled] = useState(false);

  const visibleCount = Math.max(1, Math.min(entries.length, activeLanguagesCount));

  const filteredEntries = useMemo(() => {
    const base = entries.slice(0, visibleCount);
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return base;
    return base.filter(
      (item) =>
        item.language.toLowerCase().includes(trimmed) ||
        item.phrase.toLowerCase().includes(trimmed)
    );
  }, [entries, visibleCount, query]);

  useEffect(() => {
    if (highlightLang !== null) {
      const targetRow = rowRefs.current[highlightLang];
      if (targetRow) {
        targetRow.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        return;
      }
    }
    if (query.trim() || userScrolled) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [visibleCount, isComplete, query, userScrolled, highlightLang]);

  useEffect(() => {
    if (activeLanguagesCount <= 2) {
      setUserScrolled(false);
    }
  }, [activeLanguagesCount]);

  return (
    <div
      onPointerDown={onUserInteract}
      className="w-[min(560px,92vw)] rounded-xl bg-[#0e0d10]/95 border border-white/10 shadow-2xl overflow-hidden text-left"
    >
      <div className="flex items-center justify-between gap-3 px-3.5 py-2 bg-[#16141a] border-b border-white/[0.08]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]/85" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]/85" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]/85" />
          </div>
          <span className="font-mono-code text-[11px] text-zinc-400 truncate">
            index.html
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {highlightLang !== null && (
            <button
              type="button"
              onClick={() => onSelectLanguage(null)}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-pink-200 bg-pink-500/20 border border-pink-400/30 rounded hover:bg-pink-500/30 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>{entries[highlightLang]?.language}</span>
              <X className="w-3 h-3" />
            </button>
          )}
          <div className="relative flex items-center">
            <Search className="w-3 h-3 text-zinc-500 absolute left-2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onFocus={onUserInteract}
              onChange={(e) => {
                onUserInteract?.();
                setQuery(e.target.value);
              }}
              placeholder="Filter 120..."
              aria-label="Filter languages"
              className="w-28 sm:w-36 pl-6 pr-2 py-0.5 text-[11px] font-mono-code bg-black/40 text-zinc-200 placeholder:text-zinc-500 border border-white/10 rounded focus:outline-none focus:border-pink-400/50"
            />
          </div>
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        onScroll={() => {
          const el = scrollContainerRef.current;
          if (!el) return;
          const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 28;
          if (!nearBottom) setUserScrolled(true);
          else setUserScrolled(false);
        }}
        className="code-scroll h-36 sm:h-40 overflow-y-auto px-3.5 py-2.5 font-mono-code text-[11px] sm:text-xs leading-[1.6]"
      >
        {filteredEntries.map((entry) => {
          const zeroIdx = entry.index - 1;
          const isSelected = highlightLang === zeroIdx;

          return (
            <button
              key={entry.index}
              ref={(el) => {
                if (el) rowRefs.current[zeroIdx] = el;
              }}
              type="button"
              onClick={() => {
                onUserInteract?.();
                onSelectLanguage(isSelected ? null : zeroIdx);
              }}
              title="Click to spotlight this language on the 3D flower"
              className={`w-full text-left flex items-baseline gap-3 px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-pink-500/20 text-white'
                  : 'hover:bg-white/[0.05] text-zinc-300'
              }`}
            >
              <span className="w-6 text-right text-zinc-600 select-none shrink-0 tabular-nums">
                {entry.index}
              </span>
              <span className="truncate">
                <span className="text-zinc-500">[</span>
                <span className="text-[#e688a8]">&apos;{entry.language}&apos;</span>
                <span className="text-zinc-500">, </span>
                <span className="text-[#f3b6cb]">&apos;{entry.phrase}&apos;</span>
                <span className="text-zinc-500">],</span>
              </span>
            </button>
          );
        })}

        {isComplete && !query.trim() && (
          <div className="flex items-baseline gap-3 px-1.5 py-0.5 text-zinc-500">
            <span className="w-6 text-right text-zinc-600 select-none shrink-0 tabular-nums">
              121
            </span>
            <span>
              // 120 lines. one flower. go to sleep.
              <span className="inline-block w-1.5 h-3.5 ml-1.5 align-middle bg-zinc-400/80" />
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
