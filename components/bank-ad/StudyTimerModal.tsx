'use client';

import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, Check, Clock, X } from 'lucide-react';
import { toast } from 'sonner';

interface StudyTimerModalProps {
  isOpen: boolean;
  onClose: () => void;
  blockTitle?: string;
  defaultMinutes?: number;
  onLogMinutes?: (minutes: number) => void;
}

export default function StudyTimerModal({
  isOpen,
  onClose,
  blockTitle = 'স্টাডি সেশন',
  defaultMinutes = 60,
  onLogMinutes,
}: StudyTimerModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(defaultMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [totalSecondsSpent, setTotalSecondsSpent] = useState(0);

  useEffect(() => {
    setSecondsLeft(defaultMinutes * 60);
    setTotalSecondsSpent(0);
    setIsRunning(false);
  }, [defaultMinutes, isOpen]);

  useEffect(() => {
    let interval: any = null;
    if (isRunning) {
      interval = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            setIsRunning(false);
            toast.success('🎉 স্টাডি সেশন সম্পন্ন হয়েছে!');
            return 0;
          }
          return prev - 1;
        });
        setTotalSecondsSpent((prev) => prev + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isRunning]);

  if (!isOpen) return null;

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const loggedMinutes = Math.max(1, Math.round(totalSecondsSpent / 60));

  const handleFinish = () => {
    setIsRunning(false);
    if (onLogMinutes) {
      onLogMinutes(loggedMinutes);
    }
    toast.success(`সেশন সম্পন্ন! ${loggedMinutes} মিনিট লগ করা হয়েছে।`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white border border-line rounded-2xl w-full max-w-sm p-6 shadow-xl relative text-ink">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-muted hover:text-ink p-1 rounded-lg hover:bg-primary-tint transition"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-2">
          <div className="inline-flex p-3 rounded-2xl bg-primary-tint text-primary mb-1 border border-teal-200">
            <Clock className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-ink line-clamp-1">{blockTitle}</h3>
          <p className="text-xs text-muted">নিবিষ্ট চিত্তে প্রস্তুতি নিন, কোনো বিভ্রান্তি ছাড়া।</p>
        </div>

        {/* Timer Display */}
        <div className="my-8 text-center">
          <div className="text-5xl font-mono font-extrabold tracking-wider text-ink">
            {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
          </div>
          <p className="text-xs text-muted mt-2">
            অতিক্রান্ত হয়েছে: {Math.floor(totalSecondsSpent / 60)} মিনিট {totalSecondsSpent % 60} সেকেন্ড
          </p>
        </div>

        {/* Quick presets */}
        <div className="flex justify-center gap-2 mb-6 text-xs">
          {[25, 45, 60, 75].map((m) => (
            <button
              key={m}
              onClick={() => {
                setIsRunning(false);
                setSecondsLeft(m * 60);
              }}
              className={`px-2.5 py-1 rounded-lg border transition ${
                defaultMinutes === m
                  ? 'bg-primary-tint border-primary text-primary font-semibold'
                  : 'bg-white border-line text-muted hover:text-ink hover:border-primary'
              }`}
            >
              {m}মি
            </button>
          ))}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => setIsRunning(!isRunning)}
            className={`flex-1 py-3 px-4 rounded-xl font-semibold flex items-center justify-center gap-2 transition ${
              isRunning
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : 'bg-primary hover:bg-primary-dark text-white'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4 fill-white" />
                <span>পজ</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-white" />
                <span>শুরু করুন</span>
              </>
            )}
          </button>

          <button
            onClick={() => {
              setIsRunning(false);
              setSecondsLeft(defaultMinutes * 60);
              setTotalSecondsSpent(0);
            }}
            className="p-3 rounded-xl bg-cream border border-line hover:bg-primary-tint text-ink transition"
            title="রিসেট"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={handleFinish}
            className="p-3 rounded-xl bg-primary-tint hover:bg-primary border border-teal-200 text-primary hover:text-white transition"
            title="লগ করুন ও শেষ করুন"
          >
            <Check className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
