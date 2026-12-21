'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, Check, Clock, X, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

interface StudyTimerModalProps {
  isOpen: boolean;
  onClose: () => void;
  blockTitle?: string;
  defaultMinutes?: number;
  onLogMinutes?: (minutes: number, markDone: boolean) => Promise<void> | void;
}

export default function StudyTimerModal({
  isOpen,
  onClose,
  blockTitle = 'স্টাডি সেশন',
  defaultMinutes = 60,
  onLogMinutes,
}: StudyTimerModalProps) {
  const [selectedPreset, setSelectedPreset] = useState(defaultMinutes);
  const [secondsLeft, setSecondsLeft] = useState(defaultMinutes * 60);
  const [totalSecondsSpent, setTotalSecondsSpent] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [saving, setSaving] = useState(false);

  // Wall-clock refs so backgrounding/screen-lock never drifts the timer
  const endTimeRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const completedNotifiedRef = useRef(false);

  useEffect(() => {
    setSelectedPreset(defaultMinutes);
    setSecondsLeft(defaultMinutes * 60);
    setTotalSecondsSpent(0);
    setIsRunning(false);
    endTimeRef.current = null;
    lastTickRef.current = null;
    completedNotifiedRef.current = false;
  }, [defaultMinutes, isOpen]);

  useEffect(() => {
    if (!isRunning) {
      endTimeRef.current = null;
      lastTickRef.current = null;
      return;
    }

    const now = Date.now();
    endTimeRef.current = now + secondsLeft * 1000;
    lastTickRef.current = now;

    const syncClock = () => {
      const current = Date.now();
      if (lastTickRef.current !== null) {
        const deltaSec = Math.floor((current - lastTickRef.current) / 1000);
        if (deltaSec >= 1) {
          setTotalSecondsSpent((prev) => prev + deltaSec);
          lastTickRef.current += deltaSec * 1000;
        }
      }
      if (endTimeRef.current !== null) {
        const rem = Math.max(0, Math.ceil((endTimeRef.current - current) / 1000));
        setSecondsLeft(rem);
        if (rem === 0 && !completedNotifiedRef.current) {
          completedNotifiedRef.current = true;
          setIsRunning(false);
          toast.success('🎉 নির্ধারিত স্টাডি সেশন সম্পন্ন হয়েছে!');
        }
      }
    };

    const interval = setInterval(syncClock, 500);
    const onVis = () => {
      if (document.visibilityState === 'visible') syncClock();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [isRunning]);

  if (!isOpen) return null;

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const loggedMinutes = Math.max(1, Math.round(totalSecondsSpent / 60));

  const handleSaveSession = async (markDone: boolean) => {
    setIsRunning(false);
    setSaving(true);
    try {
      if (onLogMinutes) {
        await onLogMinutes(loggedMinutes, markDone);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const applyPreset = (m: number) => {
    setIsRunning(false);
    setSelectedPreset(m);
    setSecondsLeft(m * 60);
    completedNotifiedRef.current = false;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white border border-line rounded-2xl w-full max-w-sm p-6 shadow-xl relative text-ink">
        <button
          onClick={onClose}
          disabled={saving}
          className="absolute top-4 right-4 text-muted hover:text-ink p-1 rounded-lg hover:bg-primary-tint transition"
          aria-label="বন্ধ করুন"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-1.5">
          <div className="inline-flex p-3 rounded-2xl bg-primary-tint text-primary mb-1 border border-teal-200">
            <Clock className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-ink line-clamp-1">{blockTitle}</h3>
          <p className="text-xs text-muted">মনোযোগ দিয়ে পড়ুন — ট্যাব বদলালেও টাইমার সঠিক থাকবে।</p>
        </div>

        {/* Timer Display */}
        <div className="my-6 text-center">
          <div className="text-5xl font-mono font-extrabold tracking-wider text-ink">
            {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
          </div>
          <p className="text-xs text-muted mt-2">
            অতিক্রান্ত সময়: <strong className="text-ink">{Math.floor(totalSecondsSpent / 60)} মি. {totalSecondsSpent % 60} সে.</strong>
          </p>
        </div>

        {/* Quick presets */}
        <div className="flex justify-center gap-2 mb-5 text-xs">
          {[25, 45, 60, 75].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => applyPreset(m)}
              className={`px-2.5 py-1 rounded-lg border transition ${
                selectedPreset === m
                  ? 'bg-primary-tint border-primary text-primary font-semibold'
                  : 'bg-white border-line text-muted hover:text-ink hover:border-primary'
              }`}
            >
              {m} মি.
            </button>
          ))}
        </div>

        {/* Play / Pause / Reset */}
        <div className="flex items-center justify-center gap-2.5 mb-3">
          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition ${
              isRunning
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : 'bg-primary hover:bg-primary-dark text-white'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4 fill-white" />
                <span>বিরতি</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-white" />
                <span>{totalSecondsSpent > 0 ? 'চালিয়ে যান' : 'শুরু করুন'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              setSecondsLeft(selectedPreset * 60);
              setTotalSecondsSpent(0);
              completedNotifiedRef.current = false;
            }}
            className="p-2.5 rounded-xl bg-cream border border-line hover:bg-primary-tint text-ink transition"
            title="রিসেট"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Save Session Options */}
        <div className="grid grid-cols-2 gap-2 pt-3 border-t border-line">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSaveSession(false)}
            className="py-2 px-3 rounded-xl border border-line bg-cream hover:bg-primary-tint text-ink text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5 text-primary" />
            <span>সময় সেভ করুন</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSaveSession(true)}
            className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>ব্লক সম্পন্ন করুন</span>
          </button>
        </div>
      </div>
    </div>
  );
}
