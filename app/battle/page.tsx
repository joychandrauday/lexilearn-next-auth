'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import {
  TrophyOutlined,
  ThunderboltOutlined,
  FireOutlined,
  ClockCircleOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
  UserOutlined,
  TeamOutlined,
  CopyOutlined,
  ArrowRightOutlined,
  ReloadOutlined,
  BookOutlined,
  SafetyCertificateOutlined,
  RobotOutlined,
  CrownOutlined,
  ShareAltOutlined,
} from '@ant-design/icons';
import { Tag, Spin, Input, Button, Modal, Progress } from 'antd';

interface IDuelQuestion {
  questionId?: string;
  questionText: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  subject: string;
  topic?: string;
  examTag: string;
}

interface IDuelAnswer {
  questionIndex: number;
  selectedOption: string;
  timeSpentSeconds: number;
  isCorrect: boolean;
  pointsEarned: number;
}

interface IDuelPlayer {
  email: string;
  name: string;
  image?: string;
  score: number;
  isReady: boolean;
  isFinished: boolean;
  answers: IDuelAnswer[];
}

interface IQuizDuel {
  _id: string;
  roomCode: string;
  challenger: IDuelPlayer;
  opponent?: IDuelPlayer;
  isBotOpponent: boolean;
  status: 'waiting' | 'in_progress' | 'completed' | 'abandoned';
  subject: string;
  questions: IDuelQuestion[];
  winnerEmail?: string;
}

interface ILeaderboardItem {
  rank: number;
  name: string;
  email: string;
  duelWins: number;
  duelLosses: number;
  duelDraws: number;
  duelRating: number;
  winRate: number;
  xp: number;
  badges: string[];
}

export default function BattleArenaPage() {
  const { data: session } = useSession();
  const userEmail = session?.user?.email || '';
  const userName = session?.user?.name || (userEmail ? userEmail.split('@')[0] : 'Guest Aspirant');

  // Stages: 'lobby' | 'waiting' | 'in_battle' | 'results'
  const [stage, setStage] = useState<'lobby' | 'waiting' | 'in_battle' | 'results'>('lobby');
  const [duel, setDuel] = useState<IQuizDuel | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [inputRoomCode, setInputRoomCode] = useState('');
  const [leaderboard, setLeaderboard] = useState<ILeaderboardItem[]>([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState(false);

  // In-battle state
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [hasSubmittedCurrent, setHasSubmittedCurrent] = useState(false);
  const [roundResult, setRoundResult] = useState<{
    isCorrect: boolean;
    pointsEarned: number;
    correctAnswer: string;
    explanation: string;
    botAnswer?: any;
  } | null>(null);

  const [savingMistakeId, setSavingMistakeId] = useState<number | null>(null);
  const [savedMistakes, setSavedMistakes] = useState<Set<number>>(new Set());

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const pollRef = useRef<NodeJS.Timeout | null>(null);

  // Load Leaderboard on mount
  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const fetchLeaderboard = async () => {
    setLoadingLeaderboard(true);
    try {
      const res = await axios.get('/api/battle?action=leaderboard');
      if (res.data?.success) {
        setLeaderboard(res.data.leaderboard);
      }
    } catch {
      // ignore
    } finally {
      setLoadingLeaderboard(false);
    }
  };

  // Poll room status if waiting
  useEffect(() => {
    if (stage === 'waiting' && duel?.roomCode) {
      pollRef.current = setInterval(async () => {
        try {
          const res = await axios.get(`/api/battle?roomCode=${duel.roomCode}`);
          if (res.data?.success && res.data.duel) {
            const updatedDuel: IQuizDuel = res.data.duel;
            if (updatedDuel.status === 'in_progress') {
              setDuel(updatedDuel);
              setStage('in_battle');
              setCurrentQuestionIndex(0);
              startQuestionTimer();
              toast.success('An opponent joined! Battle starting now!');
              if (pollRef.current) clearInterval(pollRef.current);
            }
          }
        } catch {
          // ignore
        }
      }, 2000);

      return () => {
        if (pollRef.current) clearInterval(pollRef.current);
      };
    }
  }, [stage, duel?.roomCode]);

  // Question Timer
  const startQuestionTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setTimeLeft(15);
    setHasSubmittedCurrent(false);
    setSelectedOption(null);
    setRoundResult(null);

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          handleTimeExpired();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleTimeExpired = () => {
    if (!hasSubmittedCurrent) {
      submitAnswer('', 15);
    }
  };

  // Submit Answer
  const submitAnswer = async (option: string, spentSeconds: number) => {
    if (hasSubmittedCurrent || !duel) return;
    setHasSubmittedCurrent(true);
    setSelectedOption(option);
    if (timerRef.current) clearInterval(timerRef.current);

    try {
      const res = await axios.post('/api/battle', {
        action: 'submit_answer',
        roomCode: duel.roomCode,
        userEmail: userEmail || 'guest@growwithowl.com',
        userName,
        questionIndex: currentQuestionIndex,
        selectedOption: option,
        timeSpentSeconds: spentSeconds,
      });

      if (res.data?.success) {
        setRoundResult({
          isCorrect: res.data.isCorrect,
          pointsEarned: res.data.pointsEarned,
          correctAnswer: res.data.correctAnswer,
          explanation: res.data.explanation,
          botAnswer: res.data.botAnswer,
        });

        if (res.data.duel) {
          setDuel(res.data.duel);
        }

        if (res.data.duelFinished) {
          setTimeout(() => {
            setStage('results');
            fetchLeaderboard();
          }, 3200);
        }
      }
    } catch {
      toast.error('Failed to submit answer');
    }
  };

  const handleNextQuestion = () => {
    if (!duel) return;
    if (currentQuestionIndex + 1 < duel.questions.length) {
      setCurrentQuestionIndex((prev) => prev + 1);
      startQuestionTimer();
    } else {
      setStage('results');
    }
  };

  // Instant Quick Match
  const handleQuickMatch = async () => {
    setLoading(true);
    try {
      const res = await axios.post('/api/battle', {
        action: 'match',
        userEmail: userEmail || 'guest@growwithowl.com',
        userName,
        subject: selectedSubject,
      });

      if (res.data?.success && res.data.duel) {
        setDuel(res.data.duel);
        setStage('in_battle');
        setCurrentQuestionIndex(0);
        startQuestionTimer();
        toast.success(res.data.message || 'Battle arena ready!');
      } else {
        toast.error(res.data?.error || 'Unable to start match');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Error launching match');
    } finally {
      setLoading(false);
    }
  };

  // Create Room
  const handleCreateRoom = async () => {
    setLoading(true);
    try {
      const res = await axios.post('/api/battle', {
        action: 'create',
        userEmail: userEmail || 'guest@growwithowl.com',
        userName,
        subject: selectedSubject,
      });

      if (res.data?.success && res.data.duel) {
        setDuel(res.data.duel);
        setStage('waiting');
        toast.success('Room created! Share room code with your sparring partner.');
      } else {
        toast.error(res.data?.error || 'Could not create room');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to create room');
    } finally {
      setLoading(false);
    }
  };

  // Join Room
  const handleJoinRoom = async () => {
    if (!inputRoomCode.trim()) {
      toast.error('Please enter a 6-character room code');
      return;
    }
    setLoading(true);
    try {
      const res = await axios.post('/api/battle', {
        action: 'join',
        roomCode: inputRoomCode.trim(),
        userEmail: userEmail || 'guest@growwithowl.com',
        userName,
      });

      if (res.data?.success && res.data.duel) {
        setDuel(res.data.duel);
        setStage('in_battle');
        setCurrentQuestionIndex(0);
        startQuestionTimer();
        toast.success('Joined duel room! The battle begins!');
      } else {
        toast.error(res.data?.error || 'Could not join room');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to join duel room');
    } finally {
      setLoading(false);
    }
  };

  // Save to Mistake Vault
  const handleSaveToMistakeVault = async (q: IDuelQuestion, userWrongChoice: string, index: number) => {
    if (savedMistakes.has(index)) return;
    setSavingMistakeId(index);
    try {
      const res = await axios.post('/api/battle', {
        action: 'save_mistake',
        userEmail: userEmail || 'guest@growwithowl.com',
        questionData: {
          questionText: q.questionText,
          options: q.options,
          correctAnswer: q.correctAnswer,
          userWrongAnswer: userWrongChoice,
          explanation: q.explanation,
          subject: q.subject,
          topic: q.topic,
        },
      });
      if (res.data?.success) {
        setSavedMistakes((prev) => new Set(prev).add(index));
        toast.success('Saved to Mistake Vault for review!');
      }
    } catch {
      toast.error('Could not save to Mistake Vault');
    } finally {
      setSavingMistakeId(null);
    }
  };

  // Clean exit
  const handleResetToLobby = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (pollRef.current) clearInterval(pollRef.current);
    setDuel(null);
    setStage('lobby');
    setCurrentQuestionIndex(0);
    setHasSubmittedCurrent(false);
    setSelectedOption(null);
    setRoundResult(null);
  };

  // Current question & player helpers
  const currentQ = duel?.questions[currentQuestionIndex];
  const isChallenger = duel?.challenger.email === (userEmail || 'guest@growwithowl.com');
  const myPlayer = isChallenger ? duel?.challenger : duel?.opponent;
  const oppPlayer = isChallenger ? duel?.opponent : duel?.challenger;

  return (
    <div className="min-h-screen bg-white text-ink py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* TOP BREADCRUMB / NAV */}
        <div className="flex items-center justify-between pb-6 border-b border-line mb-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-muted hover:text-primary text-sm font-medium transition-colors"
            >
              হোম
            </Link>
            <span className="text-line">/</span>
            <span className="text-primary text-sm font-semibold flex items-center gap-1.5">
              <ThunderboltOutlined className="text-warning-text" /> ১ vs ১ প্রার্থী ডুয়েল
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowLeaderboardModal(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-cream border border-amber-200 text-warning-text hover:bg-slate-100 text-xs font-semibold transition"
            >
              <TrophyOutlined /> শীর্ষ প্রতিযোগী
            </button>
            <Link
              href="/question-bank"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cream border border-line text-muted hover:text-ink text-xs font-medium transition"
            >
              <BookOutlined /> প্রশ্নব্যাংক
            </Link>
          </div>
        </div>

        {/* ----------------- STAGE 1: LOBBY ----------------- */}
        {stage === 'lobby' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            {/* HERO BANNER */}
            <div className="relative overflow-hidden rounded-3xl bg-cream border border-line p-6 sm:p-10 shadow-sm">
              <div className="relative z-10 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-tint border border-line text-primary text-xs font-semibold mb-4">
                  <ThunderboltOutlined className="text-warning-text" /> রিয়েল-টাইম প্রতিযোগিতামূলক প্রস্তুতি
                </div>
                <h1 className="text-3xl sm:text-4xl font-black text-ink tracking-tight leading-tight">
                  ১ vs ১ প্রার্থী কুইজ ডুয়েল
                </h1>
                <p className="mt-3 text-sm sm:text-base text-muted leading-relaxed">
                  পরীক্ষার চাপে আপনার দ্রুত মনে করার ক্ষমতা যাচাই করুন। বিগত বিসিএস ও ব্যাংকের ৫টি প্রশ্নে এক বনাম এক প্রতিযোগিতা করুন — স্কোর আর ভুলের খাতা সাথে সাথে আপডেট হবে।
                </p>

                {/* Subject Selector */}
                <div className="mt-6 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-muted mr-2">বিষয়:</span>
                  {[
                    { id: 'all', label: 'মিশ্র বিসিএস/ব্যাংক' },
                    { id: 'english', label: 'ইংরেজি' },
                    { id: 'bangladesh', label: 'বাংলাদেশ বিষয়াবলি' },
                    { id: 'international', label: 'আন্তর্জাতিক' },
                    { id: 'math', label: 'গণিত ও মানসিক' },
                  ].map((sub) => (
                    <button
                      key={sub.id}
                      onClick={() => setSelectedSubject(sub.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                        selectedSubject === sub.id
                          ? 'bg-primary text-white font-bold shadow-lg '
                          : 'bg-slate-100 text-muted hover:bg-slate-100 border border-line'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* ACTION CARDS */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Option 1: Quick Match */}
              <div className="rounded-2xl bg-white border border-line p-6 flex flex-col justify-between hover:border-primary transition shadow-xl">
                <div>
                  <div className="w-12 h-12 rounded-xl bg-primary-tint border border-line flex items-center justify-center text-primary text-xl mb-4">
                    <ThunderboltOutlined />
                  </div>
                  <h3 className="text-lg font-bold text-ink">ইনস্ট্যান্ট কুইক ম্যাচ</h3>
                  <p className="mt-2 text-xs text-muted leading-relaxed">
                    অপেক্ষমাণ প্রার্থীর সাথে অথবা একটি অভিযোজিত এআই স্পারিং পার্টনারের সাথে সাথে সাথে ম্যাচ হয়ে যান।
                  </p>
                </div>
                <button
                  onClick={handleQuickMatch}
                  disabled={loading}
                  className="mt-6 w-full py-3 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary-dark transition shadow-lg  flex items-center justify-center gap-2"
                >
                  {loading ? <Spin size="small" /> : <><ThunderboltOutlined /> এখনই ম্যাচ করুন</>}
                </button>
              </div>

              {/* Option 2: Create Custom Room */}
              <div className="rounded-2xl bg-white border border-line p-6 flex flex-col justify-between hover:border-primary transition shadow-xl">
                <div>
                  <div className="w-12 h-12 rounded-xl bg-primary-tint border border-line flex items-center justify-center text-primary text-xl mb-4">
                    <TeamOutlined />
                  </div>
                  <h3 className="text-lg font-bold text-ink">ডুয়েল রুম তৈরি করুন</h3>
                  <p className="mt-2 text-xs text-muted leading-relaxed">
                    বন্ধু, ব্যাচমেট বা স্টাডি পার্টনারকে সরাসরি চ্যালেঞ্জ করতে ৬ অক্ষরের রুম কোড তৈরি করুন।
                  </p>
                </div>
                <button
                  onClick={handleCreateRoom}
                  disabled={loading}
                  className="mt-6 w-full py-3 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold text-sm transition shadow-lg  flex items-center justify-center gap-2"
                >
                  {loading ? <Spin size="small" /> : <><FireOutlined /> রুম কোড তৈরি করুন</>}
                </button>
              </div>

              {/* Option 3: Join Room */}
              <div className="rounded-2xl bg-white border border-amber-200 p-6 flex flex-col justify-between hover:border-accent transition shadow-xl">
                <div>
                  <div className="w-12 h-12 rounded-xl bg-warning-bg border border-amber-500/20 flex items-center justify-center text-warning-text text-xl mb-4">
                    <UserOutlined />
                  </div>
                  <h3 className="text-lg font-bold text-ink">কোড দিয়ে জয়েন করুন</h3>
                  <p className="mt-2 text-xs text-muted leading-relaxed">
                    সহপাঠীর পাঠানো ৬ অক্ষরের রুম কোড দিয়ে তার চলমান অ্যারেনায় ঢুকুন।
                  </p>
                  <input
                    type="text"
                    maxLength={6}
                    value={inputRoomCode}
                    onChange={(e) => setInputRoomCode(e.target.value.toUpperCase())}
                    placeholder="যেমন: A9K2L1"
                    className="mt-4 w-full px-3 py-2 rounded-lg bg-white border border-line text-ink font-mono text-center tracking-widest text-sm focus:border-amber-400 outline-none"
                  />
                </div>
                <button
                  onClick={handleJoinRoom}
                  disabled={loading || !inputRoomCode.trim()}
                  className="mt-4 w-full py-3 rounded-xl bg-white border border-line text-ink font-bold text-sm hover:border-primary transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading ? <Spin size="small" /> : <><ArrowRightOutlined /> অ্যারেনায় ঢুকুন</>}
                </button>
              </div>
            </div>

            {/* DUEL RULES & REWARDS */}
            <div className="rounded-2xl bg-white border border-line p-6">
              <h4 className="text-sm font-bold text-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                <SafetyCertificateOutlined className="text-primary" /> ডুয়েল অ্যারেনার নিয়মাবলি
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-muted">
                <div className="p-3 rounded-xl bg-cream border border-line">
                  <div className="text-ink font-semibold mb-1">প্রতি প্রশ্নে ১৫ সেকেন্ড</div>
                  দ্রুত উত্তর দিলে মূল ১০ পয়েন্টের ওপর সর্বোচ্চ ৫ পয়েন্ট বোনাস মেলে।
                </div>
                <div className="p-3 rounded-xl bg-cream border border-line">
                  <div className="text-ink font-semibold mb-1">জয়ে +৩০ XP ও রেটিং</div>
                  জিতলে +৩০ XP আর রেটিং বাড়ে। হেরে গেলেও +১০ XP থাকে।
                </div>
                <div className="p-3 rounded-xl bg-cream border border-line">
                  <div className="text-ink font-semibold mb-1">ভুলের খাতায় সেভ</div>
                  প্রতিটি ভুল উত্তর সঙ্গে সঙ্গে তোমার ভুলের খাতায় যোগ করা যায়।
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* ----------------- STAGE 2: WAITING ROOM ----------------- */}
        {stage === 'waiting' && duel && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-3xl bg-cream border border-line p-8 text-center max-w-lg mx-auto space-y-6 shadow-2xl"
          >
            <div className="w-16 h-16 mx-auto rounded-full bg-primary-tint border border-line flex items-center justify-center text-primary text-2xl animate-pulse">
              <TeamOutlined />
            </div>

            <div>
              <h2 className="text-2xl font-black text-ink">ডুয়েল রুম তৈরি হয়েছে!</h2>
              <p className="mt-1 text-xs text-muted">
                Share this code with your sparring partner to enter the battle.
              </p>
            </div>

            {/* Room Code Badge */}
            <div className="p-4 rounded-2xl bg-white border border-line flex items-center justify-center gap-4">
              <span className="font-mono text-3xl font-black tracking-widest text-primary">
                {duel.roomCode}
              </span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(duel.roomCode);
                  toast.success('Room code copied to clipboard!');
                }}
                className="p-2 rounded-lg bg-primary/30 hover:bg-primary/50 text-primary transition"
                title="Copy Room Code"
              >
                <CopyOutlined />
              </button>
            </div>

            <div className="flex items-center justify-center gap-2 text-xs text-muted">
              <Spin size="small" />
              <span>প্রতিপক্ষ জয়েন করার অপেক্ষায়...</span>
            </div>

            <div className="pt-4 border-t border-line flex items-center justify-between gap-3">
              <button
                onClick={handleResetToLobby}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-700 text-muted text-xs font-semibold transition"
              >
                Cancel Room
              </button>
              <button
                onClick={handleQuickMatch}
                className="px-4 py-2 rounded-xl bg-primary-tint border border-emerald-500/40 hover:bg-emerald-500/30 text-primary text-xs font-bold transition flex items-center gap-1.5"
              >
                <RobotOutlined /> Switch to AI Sparring Partner
              </button>
            </div>
          </motion.div>
        )}

        {/* ----------------- STAGE 3: IN BATTLE ----------------- */}
        {stage === 'in_battle' && duel && currentQ && (
          <motion.div
            key={currentQuestionIndex}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* DUEL SCOREBOARD HEADER */}
            <div className="rounded-2xl bg-cream border border-line p-4 sm:p-6 shadow-xl">
              <div className="grid grid-cols-3 items-center">
                {/* Left: You */}
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary-tint border border-emerald-500/40 flex items-center justify-center text-primary font-bold text-sm">
                    {myPlayer?.name?.charAt(0) || 'Y'}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-primary flex items-center gap-1">
                      {myPlayer?.name || 'আপনি'} <span className="text-muted font-normal">(আপনি)</span>
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-ink">
                      {myPlayer?.score || 0} <span className="text-xs font-normal text-muted">পয়েন্ট</span>
                    </div>
                  </div>
                </div>

                {/* Center: VS & Timer */}
                <div className="text-center">
                  <div className="text-xs font-black tracking-widest text-slate-500 uppercase">VS</div>
                  <div
                    className={`text-2xl sm:text-3xl font-black font-mono transition-colors ${
                      timeLeft <= 5 ? 'text-rose-400 animate-pulse' : 'text-warning-text'
                    }`}
                  >
                    00:{timeLeft < 10 ? `0${timeLeft}` : timeLeft}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Question {currentQuestionIndex + 1} of {duel.questions.length}
                  </div>
                </div>

                {/* Right: Opponent */}
                <div className="flex items-center justify-end gap-3 text-right">
                  <div>
                    <div className="text-xs font-bold text-primary flex items-center justify-end gap-1">
                      {oppPlayer?.name || 'Opponent'}
                      {duel.isBotOpponent && (
                        <Tag color="cyan" className="text-[10px] m-0 px-1 py-0">
                          AI
                        </Tag>
                      )}
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-ink">
                      {oppPlayer?.score || 0} <span className="text-xs font-normal text-muted">পয়েন্ট</span>
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-primary-tint border border-line flex items-center justify-center text-primary font-bold text-sm">
                    {duel.isBotOpponent ? <RobotOutlined /> : oppPlayer?.name?.charAt(0) || 'O'}
                  </div>
                </div>
              </div>

              {/* Progress bar countdown */}
              <div className="mt-4 w-full bg-white rounded-full h-1.5 overflow-hidden">
                <div
                  className={`h-full transition-all duration-1000 ${
                    timeLeft <= 5 ? 'bg-rose-500' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${(timeLeft / 15) * 100}%` }}
                />
              </div>
            </div>

            {/* QUESTION CARD */}
            <div className="rounded-3xl bg-cream border border-line p-6 sm:p-8 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-md bg-primary-tint border border-line text-primary text-xs font-bold">
                    {currentQ.subject}
                  </span>
                  {currentQ.topic && (
                    <span className="px-2.5 py-1 rounded-md bg-slate-100 text-muted text-xs">
                      {currentQ.topic}
                    </span>
                  )}
                </div>
                <span className="px-2.5 py-1 rounded-md bg-warning-bg border border-amber-500/20 text-warning-text text-xs font-semibold">
                  {currentQ.examTag}
                </span>
              </div>

              <h2 className="text-lg sm:text-xl font-bold text-ink leading-relaxed">
                {currentQ.questionText}
              </h2>

              {/* OPTIONS GRID */}
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentQ.options.map((opt, i) => {
                  const isSelected = selectedOption === opt;
                  const isCorrect = opt.trim().toLowerCase() === currentQ.correctAnswer.trim().toLowerCase();

                  let btnStyle = 'bg-white/80 border-line text-slate-200 hover:border-line hover:bg-slate-100/50';

                  if (hasSubmittedCurrent) {
                    if (isCorrect) {
                      btnStyle = 'bg-emerald-950/60 border-emerald-500 text-emerald-200 font-bold';
                    } else if (isSelected && !isCorrect) {
                      btnStyle = 'bg-rose-950/60 border-rose-500 text-rose-200 font-bold';
                    } else {
                      btnStyle = 'bg-white/40 border-slate-900 text-slate-500 opacity-50';
                    }
                  }

                  return (
                    <button
                      key={i}
                      disabled={hasSubmittedCurrent}
                      onClick={() => submitAnswer(opt, 15 - timeLeft)}
                      className={`p-4 rounded-2xl border text-left text-sm font-medium transition flex items-center justify-between gap-3 ${btnStyle}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center text-xs font-bold text-muted">
                          {String.fromCharCode(65 + i)}
                        </span>
                        <span>{opt}</span>
                      </div>
                      {hasSubmittedCurrent && isCorrect && (
                        <CheckCircleFilled className="text-primary text-base" />
                      )}
                      {hasSubmittedCurrent && isSelected && !isCorrect && (
                        <CloseCircleFilled className="text-rose-400 text-base" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* POST ANSWER REVEAL & EXPLANATION */}
              {hasSubmittedCurrent && roundResult && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-6 p-4 sm:p-5 rounded-2xl bg-white border border-line space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {roundResult.isCorrect ? (
                        <Tag color="success" className="font-bold text-xs py-0.5 px-2">
                          Correct! +{roundResult.pointsEarned} pts
                        </Tag>
                      ) : (
                        <Tag color="error" className="font-bold text-xs py-0.5 px-2">
                          Incorrect (+0 pts)
                        </Tag>
                      )}

                      {roundResult.botAnswer && (
                        <span className="text-xs text-muted">
                          Opponent chose: <strong className="text-primary">{roundResult.botAnswer.selectedOption}</strong>{' '}
                          ({roundResult.botAnswer.isCorrect ? '✅ Correct' : '❌ Wrong'})
                        </span>
                      )}
                    </div>

                    {!roundResult.isCorrect && (
                      <button
                        onClick={() =>
                          handleSaveToMistakeVault(currentQ, selectedOption || 'Time Out', currentQuestionIndex)
                        }
                        disabled={savedMistakes.has(currentQuestionIndex) || savingMistakeId === currentQuestionIndex}
                        className="text-xs font-semibold text-rose-300 hover:text-rose-200 bg-rose-500/10 border border-rose-500/20 px-2.5 py-1 rounded-lg transition flex items-center gap-1.5"
                      >
                        {savedMistakes.has(currentQuestionIndex) ? (
                          '✓ Saved to Mistake Vault'
                        ) : savingMistakeId === currentQuestionIndex ? (
                          <Spin size="small" />
                        ) : (
                          '+ Add to Mistake Vault'
                        )}
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-muted leading-relaxed">
                    <strong className="text-primary">ব্যাখ্যা: </strong>
                    {roundResult.explanation || 'Review the correct answer to reinforce pattern recognition.'}
                  </p>

                  <div className="pt-2 flex justify-end">
                    <button
                      onClick={handleNextQuestion}
                      className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-bold text-xs transition flex items-center gap-2 shadow-lg "
                    >
                      {currentQuestionIndex + 1 < duel.questions.length ? 'Next Question →' : 'View Duel Results →'}
                    </button>
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}

        {/* ----------------- STAGE 4: RESULTS ----------------- */}
        {stage === 'results' && duel && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-8"
          >
            {/* RESULT BANNER */}
            <div className="rounded-3xl bg-cream border border-line p-8 sm:p-10 text-center shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-1/2 translate-x-1/2 w-96 h-96 bg-warning-bg rounded-full blur-3xl pointer-events-none" />

              {/* Determine Outcome */}
              {(() => {
                const myScore = myPlayer?.score || 0;
                const oppScore = oppPlayer?.score || 0;
                const won = myScore > oppScore;
                const draw = myScore === oppScore;

                return (
                  <div className="relative z-10 max-w-lg mx-auto">
                    <div className="w-20 h-20 mx-auto rounded-full flex items-center justify-center text-4xl mb-4 border shadow-xl bg-white">
                      {won ? (
                        <CrownOutlined className="text-warning-text" />
                      ) : draw ? (
                        <SafetyCertificateOutlined className="text-blue-400" />
                      ) : (
                        <FireOutlined className="text-rose-400" />
                      )}
                    </div>

                    <h2 className="text-3xl sm:text-4xl font-black text-ink tracking-tight">
                      {won ? 'জয়ী হয়েছ!' : draw ? 'ম্যাচ ড্র হয়েছে!' : 'ভালো চেষ্টা করেছ!'}
                    </h2>
                    <p className="mt-2 text-sm text-muted">
                      {won
                        ? 'Sensational recall speed! You outscored your rival in today’s duel.'
                        : draw
                        ? 'Neck and neck! Both candidates matched each other stroke for stroke.'
                        : 'Close duel! Review the missed questions below to close your knowledge gaps.'}
                    </p>

                    {/* Final Score Board */}
                    <div className="mt-6 p-4 rounded-2xl bg-white border border-line flex items-center justify-around">
                      <div className="text-center">
                        <div className="text-xs text-primary font-bold">{myPlayer?.name || 'You'}</div>
                        <div className="text-3xl font-black text-ink">{myScore}</div>
                        <div className="text-[11px] text-muted">মোট স্কোর</div>
                      </div>
                      <div className="text-xl font-bold text-line">VS</div>
                      <div className="text-center">
                        <div className="text-xs text-primary font-bold">{oppPlayer?.name || 'Opponent'}</div>
                        <div className="text-3xl font-black text-ink">{oppScore}</div>
                        <div className="text-[11px] text-muted">মোট স্কোর</div>
                      </div>
                    </div>

                    {/* XP Bonus Badge */}
                    <div className="mt-4 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary-tint border border-line text-primary text-xs font-bold">
                      <ThunderboltOutlined className="text-warning-text" />
                      {won ? '+30 Contribution XP & +20 Duel Rating Earned' : '+10 Contribution XP (Participation Reward)'}
                    </div>

                    {/* Action buttons */}
                    <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                      <button
                        onClick={handleQuickMatch}
                        className="px-6 py-3 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary-dark transition shadow-lg "
                      >
                        Play Another Duel
                      </button>
                      <button
                        onClick={handleResetToLobby}
                        className="px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-700 text-muted font-bold text-sm transition"
                      >
                        Back to Lobby
                      </button>
                      <button
                        onClick={() => setShowLeaderboardModal(true)}
                        className="px-5 py-3 rounded-xl bg-warning-bg border border-amber-200 text-warning-text hover:bg-warning-bg font-bold text-sm transition flex items-center gap-1.5"
                      >
                        <TrophyOutlined /> View Leaderboard
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* QUESTION REVIEW & 1-CLICK MISTAKE VAULT SYNC */}
            <div className="rounded-2xl bg-cream border border-line p-6 space-y-4">
              <h3 className="text-base font-bold text-ink flex items-center gap-2">
                <BookOutlined className="text-primary" /> Question Breakdown & Mistake Vault Sync
              </h3>

              <div className="space-y-4">
                {duel.questions.map((q, idx) => {
                  const myAns = myPlayer?.answers.find((a) => a.questionIndex === idx);
                  const isCorrect = myAns?.isCorrect;

                  return (
                    <div
                      key={idx}
                      className={`p-4 rounded-2xl border transition ${
                        isCorrect
                          ? 'bg-cream border-line'
                          : 'bg-rose-950/20 border-rose-500/30'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-muted">Q{idx + 1}.</span>
                          <span className="text-xs text-muted font-medium">{q.subject}</span>
                          <span className="text-[11px] text-warning-text">({q.examTag})</span>
                        </div>

                        {!isCorrect && (
                          <button
                            onClick={() =>
                              handleSaveToMistakeVault(q, myAns?.selectedOption || 'Timed Out', idx)
                            }
                            disabled={savedMistakes.has(idx) || savingMistakeId === idx}
                            className="text-xs font-semibold text-rose-300 hover:text-rose-200 bg-rose-500/10 border border-rose-500/30 px-2.5 py-1 rounded-lg transition flex items-center gap-1.5"
                          >
                            {savedMistakes.has(idx) ? (
                              '✓ Saved in Mistake Vault'
                            ) : savingMistakeId === idx ? (
                              <Spin size="small" />
                            ) : (
                              '+ Save to Mistake Vault'
                            )}
                          </button>
                        )}
                      </div>

                      <div className="text-sm font-semibold text-ink mb-2">{q.questionText}</div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <div className="p-2 rounded-lg bg-white border border-line">
                          <span className="text-muted">আপনার উত্তর: </span>
                          <strong className={isCorrect ? 'text-primary' : 'text-rose-400'}>
                            {myAns?.selectedOption || 'Not answered'}
                          </strong>
                        </div>
                        <div className="p-2 rounded-lg bg-white border border-line">
                          <span className="text-muted">সঠিক উত্তর: </span>
                          <strong className="text-primary">{q.correctAnswer}</strong>
                        </div>
                      </div>

                      {q.explanation && (
                        <div className="mt-2 text-xs text-muted leading-relaxed border-t border-line/50 pt-2">
                          <strong className="text-muted">ব্যাখ্যা: </strong>
                          {q.explanation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        {/* ----------------- LEADERBOARD MODAL ----------------- */}
        <Modal
          title={
            <div className="flex items-center gap-2 text-ink">
              <TrophyOutlined className="text-warning-text" />
              <span>প্রার্থী ডুয়েল শীর্ষ প্রতিযোগী</span>
            </div>
          }
          open={showLeaderboardModal}
          onCancel={() => setShowLeaderboardModal(false)}
          footer={null}
          width={650}
          className="dark-modal"
          styles={{
            content: { backgroundColor: '#090d16', border: '1px solid #1e293b' },
            header: { backgroundColor: '#090d16' },
          }}
        >
          <div className="py-2 space-y-4 text-slate-200">
            <p className="text-xs text-muted">
              Ranked by competitive rating, duel wins, and candidate win percentage.
            </p>

            {loadingLeaderboard ? (
              <div className="py-8 text-center">
                <Spin size="large" />
              </div>
            ) : leaderboard.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No recorded duel champions yet. Be the first to win a duel!
              </div>
            ) : (
              <div className="divide-y divide-slate-800 max-h-96 overflow-y-auto">
                {leaderboard.map((item) => (
                  <div key={item.email} className="py-3 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${
                          item.rank === 1
                            ? 'bg-amber-400 text-ink'
                            : item.rank === 2
                            ? 'bg-slate-200 text-ink'
                            : item.rank === 3
                            ? 'bg-amber-100 text-warning-text'
                            : 'bg-slate-100 text-muted'
                        }`}
                      >
                        {item.rank}
                      </span>
                      <div>
                        <div className="font-bold text-ink flex items-center gap-1.5">
                          {item.name}
                          {item.badges.length > 0 && (
                            <Tag color="purple" className="text-[10px] m-0 px-1 py-0">
                              {item.badges[0]}
                            </Tag>
                          )}
                        </div>
                        <div className="text-[11px] text-muted">
                          {item.duelWins}W - {item.duelLosses}L ({item.winRate}% Win Rate)
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-mono font-bold text-warning-text">{item.duelRating} pts</div>
                      <div className="text-[10px] text-slate-500">+{item.xp} XP</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>
      </div>
    </div>
  );
}
