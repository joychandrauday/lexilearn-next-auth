'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  HistoryOutlined,
  MailOutlined,
  ReloadOutlined,
  SendOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  message,
} from 'antd';

const { TextArea } = Input;

type EmailType = 'direct' | 'transactional' | 'announcement' | 'newsletter';
type AudienceMode =
  | 'single'
  | 'registered_filtered'
  | 'registered_all'
  | 'leads_and_registered'
  | 'leads_only';

const EMAIL_TYPE_OPTIONS: { value: EmailType; label: string; color: string }[] = [
  { value: 'direct', label: 'Direct / 1-to-1 Support', color: 'blue' },
  { value: 'transactional', label: 'Transactional / Exam Alert', color: 'purple' },
  { value: 'announcement', label: 'Product Announcement', color: 'cyan' },
  { value: 'newsletter', label: 'Newsletter / Digest', color: 'green' },
];

const AUDIENCE_MODE_OPTIONS: { value: AudienceMode; label: string }[] = [
  { value: 'single', label: 'Specific User(s) (1-to-1 or Selected)' },
  { value: 'registered_filtered', label: 'Filtered Registered Users' },
  { value: 'registered_all', label: 'All Registered Users' },
  { value: 'leads_and_registered', label: 'All Registered Users + Newsletter Leads' },
  { value: 'leads_only', label: 'Newsletter Leads Only' },
];

const STAGE_OPTIONS = [
  { value: '', label: 'সব স্টেজ' },
  { value: 'প্রিলিমিনারি', label: 'প্রিলিমিনারি' },
  { value: 'রিটেন', label: 'রিটেন' },
  { value: 'ভাইভা', label: 'ভাইভা' },
  { value: 'বিগিনার', label: 'বিগিনার' },
];

const TEMPLATES = [
  {
    key: 'direct_reply',
    label: '১-টু-১ সাপোর্ট / ব্যক্তিগত বার্তা',
    type: 'direct' as EmailType,
    subject: 'PrepOwl থেকে আপনার জন্য বার্তা',
    body: `হ্যালো {{name}},\n\nআশা করি আপনার {{targetExam}} প্রস্তুতি ভালো চলছে।\n\n[আপনার বার্তা এখানে লিখুন]\n\nশুভকামনা রইলো,\nPrepOwl টিম`,
  },
  {
    key: 'exam_alert',
    label: 'জরুরি পরীক্ষা / সার্কুলার অ্যালার্ট',
    type: 'transactional' as EmailType,
    subject: '[জরুরি আপডেট] {{targetExam}} সংক্রান্ত নতুন নোটিশ',
    body: `প্রিয় {{name}},\n\nআপনার লক্ষ্যকৃত পরীক্ষা ({{targetExam}}) সংক্রান্ত নতুন আপডেট প্রকাশিত হয়েছে।\n\nবিস্তারিত জানতে এবং আজকের মক টেস্ট ও ডেইলি-১০ প্র্যাকটিস করতে PrepOwl ড্যাশবোর্ডে ভিজিট করুন:\nhttps://growwithowl.com/dashboard\n\nশুভকামনা,\nPrepOwl টিম`,
  },
  {
    key: 're_engagement',
    label: 'ইনঅ্যাক্টিভ ইউজার রিমাইন্ডার',
    type: 'announcement' as EmailType,
    subject: '{{name}}, আপনার {{targetExam}} স্ট্রিক আবার শুরু করুন!',
    body: `হ্যালো {{name}},\n\nগত কয়েকদিন ধরে আপনাকে PrepOwl-এ দেখা যায়নি। প্রতিদিন মাত্র ১০টি প্রশ্ন সমাধান করে আপনার প্রস্তুতি ঝালিয়ে নিতে পারেন।\n\nআজকের ডেইলি-১০ চ্যালেঞ্জ শুরু করুন:\nhttps://growwithowl.com/daily-10\n\nআপনার সাফল্যের পথে,\nPrepOwl টিম`,
  },
];

export default function AdminEmailsPage() {
  const [activeTab, setActiveTab] = useState<string>('compose');

  // Composer state
  const [emailType, setEmailType] = useState<EmailType>('direct');
  const [audienceMode, setAudienceMode] = useState<AudienceMode>('single');
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const [manualEmailInput, setManualEmailInput] = useState('');
  const [targetExamFilter, setTargetExamFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [inactiveDays, setInactiveDays] = useState<number>(0);

  const [subject, setSubject] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [bodyHtml, setBodyHtml] = useState('');

  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState<{ count: number; sample: any[] } | null>(null);
  const [sendingTest, setSendingTest] = useState(false);
  const [sendingCampaign, setSendingCampaign] = useState(false);

  // Registered users directory state
  const [users, setUsers] = useState<any[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userExamFilter, setUserExamFilter] = useState('');
  const [userStageFilter, setUserStageFilter] = useState('');
  const [userPage, setUserPage] = useState(1);
  const [userTotal, setUserTotal] = useState(0);
  const [examOptions, setExamOptions] = useState<string[]>([]);
  const [tableSelectedEmails, setTableSelectedEmails] = useState<string[]>([]);

  // History state
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [logsModalOpen, setLogsModalOpen] = useState(false);
  const [selectedCampaignLogs, setSelectedCampaignLogs] = useState<{
    campaign: any;
    logs: any[];
  } | null>(null);
  const [logsLoading, setLogsLoading] = useState(false);

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const res = await axios.get('/api/admin/emails/users', {
        params: {
          page: userPage,
          limit: 25,
          search: userSearch || undefined,
          targetExam: userExamFilter || undefined,
          preparationStage: userStageFilter || undefined,
        },
      });
      const data = res.data?.data;
      setUsers(data?.users || []);
      setUserTotal(data?.pagination?.total || 0);
      if (data?.examOptions) setExamOptions(data.examOptions);
    } catch (err: any) {
      message.error(err?.response?.data?.error || 'ইউজার তালিকা লোড করতে ব্যর্থ');
    } finally {
      setUsersLoading(false);
    }
  }, [userPage, userSearch, userExamFilter, userStageFilter]);

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await axios.get('/api/admin/emails/history');
      setCampaigns(res.data?.data?.campaigns || []);
    } catch (err: any) {
      message.error(err?.response?.data?.error || 'ইমেইল হিস্ট্রি লোড করতে ব্যর্থ');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    if (activeTab === 'history') fetchHistory();
  }, [activeTab, fetchHistory]);

  const getEffectiveSelectedEmails = () => {
    const manual = manualEmailInput
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.includes('@'));
    return Array.from(new Set([...selectedEmails, ...manual]));
  };

  const handlePreviewAudience = async () => {
    setPreviewLoading(true);
    try {
      const res = await axios.post('/api/admin/emails/audience-preview', {
        mode: audienceMode,
        emailType,
        targetExam: targetExamFilter || undefined,
        preparationStage: stageFilter || undefined,
        district: districtFilter || undefined,
        inactiveDays: inactiveDays || 0,
        selectedEmails: audienceMode === 'single' ? getEffectiveSelectedEmails() : undefined,
      });
      setPreviewData(res.data?.data || { count: 0, sample: [] });
    } catch (err: any) {
      message.error(err?.response?.data?.error || 'অডিয়েন্স প্রিভিউ ব্যর্থ হয়েছে');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSendTest = async () => {
    if (!subject.trim() || !bodyHtml.trim()) {
      message.warning('টেস্ট পাঠানোর আগে Subject এবং Body লিখুন');
      return;
    }
    setSendingTest(true);
    try {
      const res = await axios.post('/api/admin/emails/test', {
        subject,
        bodyHtml,
        emailType,
        replyTo,
      });
      message.success(`টেস্ট ইমেইল পাঠানো হয়েছে: ${res.data?.data?.sentTo}`);
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.error ||
        'টেস্ট ইমেইল পাঠানো যায়নি';
      message.error(errMsg);
    } finally {
      setSendingTest(false);
    }
  };

  const handleSendCampaign = async () => {
    if (!subject.trim() || !bodyHtml.trim()) {
      message.warning('Subject এবং Body আবশ্যক');
      return;
    }
    const emails = getEffectiveSelectedEmails();
    if (audienceMode === 'single' && emails.length === 0) {
      message.warning('অন্তত একটি প্রাপকের ইমেইল দিন বা ইউজার তালিকা থেকে সিলেক্ট করুন');
      return;
    }

    setSendingCampaign(true);
    try {
      const res = await axios.post('/api/admin/emails/send', {
        type: emailType,
        subject,
        bodyHtml,
        replyTo,
        audience: {
          mode: audienceMode,
          targetExam: targetExamFilter || undefined,
          preparationStage: stageFilter || undefined,
          district: districtFilter || undefined,
          inactiveDays: inactiveDays || 0,
          selectedEmails: audienceMode === 'single' ? emails : undefined,
        },
      });
      const stats = res.data?.data?.stats;
      if (res.data?.data?.status === 'failed') {
        message.error(`ইমেইল পাঠানো ব্যর্থ হয়েছে: ${res.data?.data?.firstError || 'Unknown error'}`);
      } else {
        message.success(
          `সফল! ${stats?.sentCount ?? 0} জনকে পাঠানো হয়েছে (ব্যর্থ: ${stats?.failedCount ?? 0})`
        );
        setPreviewData(null);
      }
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.error ||
        'ক্যাম্পেইন পাঠাতে সমস্যা হয়েছে';
      message.error(errMsg);
    } finally {
      setSendingCampaign(false);
    }
  };

  const handleEmailSingleUser = (email: string) => {
    setAudienceMode('single');
    setEmailType('direct');
    setSelectedEmails([email]);
    setManualEmailInput('');
    setPreviewData(null);
    setActiveTab('compose');
  };

  const handleEmailSelectedUsers = () => {
    if (tableSelectedEmails.length === 0) return;
    setAudienceMode('single');
    setEmailType('direct');
    setSelectedEmails(tableSelectedEmails);
    setManualEmailInput('');
    setPreviewData(null);
    setActiveTab('compose');
  };

  const openCampaignLogs = async (campaignId: string) => {
    setLogsModalOpen(true);
    setLogsLoading(true);
    try {
      const res = await axios.get('/api/admin/emails/history', {
        params: { campaignId },
      });
      setSelectedCampaignLogs(res.data?.data || null);
    } catch (err: any) {
      message.error(err?.response?.data?.error || 'লগ লোড করা যায়নি');
    } finally {
      setLogsLoading(false);
    }
  };

  const applyTemplate = (tpl: (typeof TEMPLATES)[number]) => {
    setEmailType(tpl.type);
    setSubject(tpl.subject);
    setBodyHtml(tpl.body);
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-950 via-teal-900 to-slate-900 text-white py-6 px-4 sm:px-6 border-b border-emerald-800/40">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200 hover:text-white bg-white/10 px-3 py-1 rounded-lg"
              >
                <ArrowLeftOutlined /> অ্যাডমিন প্যানেল
              </Link>
              <Tag color="cyan" className="m-0 font-bold">
                Resend Powered
              </Tag>
            </div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2.5 mt-2">
              <MailOutlined className="text-emerald-300" />
              অ্যাডমিন ইমেইল সেন্টার
            </h1>
            <p className="text-emerald-100/80 text-sm mt-0.5">
              রেজিস্টার্ড ইউজারদের ১-টু-১ সাপোর্ট ইমেইল, জরুরি পরীক্ষার অ্যালার্ট এবং সেগমেন্টেড নিউজলেটার পাঠান
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-6">
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          size="large"
          items={[
            {
              key: 'compose',
              label: (
                <span className="flex items-center gap-2 font-semibold">
                  <SendOutlined /> ইমেইল কম্পোজার
                </span>
              ),
              children: (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Left: Audience & Type */}
                  <div className="space-y-4">
                    <Card title="১. ইমেইলের ধরন ও প্রাপক" className="rounded-2xl shadow-xs">
                      <div className="space-y-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-600 mb-1">
                            ইমেইল ক্যাটাগরি
                          </label>
                          <Select
                            className="w-full"
                            value={emailType}
                            onChange={(v) => {
                              setEmailType(v);
                              setPreviewData(null);
                            }}
                            options={EMAIL_TYPE_OPTIONS.map((o) => ({
                              value: o.value,
                              label: o.label,
                            }))}
                          />
                          <p className="text-[11px] text-slate-500 mt-1">
                            Direct ও Transactional ইমেইল আনসাবস্ক্রাইব করা ইউজারদের কাছেও জরুরি নোটিশ হিসেবে যাবে।
                          </p>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-600 mb-1">
                            কাদের কাছে পাঠাবেন?
                          </label>
                          <Select
                            className="w-full"
                            value={audienceMode}
                            onChange={(v) => {
                              setAudienceMode(v);
                              setPreviewData(null);
                            }}
                            options={AUDIENCE_MODE_OPTIONS}
                          />
                        </div>

                        {audienceMode === 'single' && (
                          <div className="space-y-2">
                            <label className="block text-xs font-bold text-slate-600">
                              প্রাপকের ইমেইল (কমা বা নতুন লাইনে একাধিক দিতে পারেন)
                            </label>
                            {selectedEmails.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mb-1">
                                {selectedEmails.map((em) => (
                                  <Tag
                                    key={em}
                                    closable
                                    color="teal"
                                    onClose={() =>
                                      setSelectedEmails((prev) => prev.filter((x) => x !== em))
                                    }
                                  >
                                    {em}
                                  </Tag>
                                ))}
                              </div>
                            )}
                            <TextArea
                              rows={2}
                              placeholder="student@example.com"
                              value={manualEmailInput}
                              onChange={(e) => setManualEmailInput(e.target.value)}
                            />
                            <Button
                              size="small"
                              type="link"
                              className="p-0"
                              onClick={() => setActiveTab('users')}
                            >
                              অথবা রেজিস্টার্ড ইউজার তালিকা থেকে বেছে নিন →
                            </Button>
                          </div>
                        )}

                        {audienceMode === 'registered_filtered' && (
                          <div className="space-y-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                            <div>
                              <label className="block text-xs font-semibold text-slate-600 mb-1">
                                টার্গেট এক্সাম (যেমন: BCS, Bank)
                              </label>
                              <Input
                                placeholder="e.g. BCS"
                                value={targetExamFilter}
                                onChange={(e) => setTargetExamFilter(e.target.value)}
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-600 mb-1">
                                প্রস্তুতির ধাপ
                              </label>
                              <Select
                                className="w-full"
                                value={stageFilter}
                                onChange={setStageFilter}
                                options={STAGE_OPTIONS}
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-600 mb-1">
                                জেলা (ঐচ্ছিক)
                              </label>
                              <Input
                                placeholder="e.g. Dhaka"
                                value={districtFilter}
                                onChange={(e) => setDistrictFilter(e.target.value)}
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-600 mb-1">
                                নিষ্ক্রিয় ইউজার (গত X দিন ধরে লগইন করেনি)
                              </label>
                              <InputNumber
                                className="w-full"
                                min={0}
                                max={365}
                                value={inactiveDays}
                                onChange={(v) => setInactiveDays(Number(v || 0))}
                                placeholder="0 = সব ইউজার"
                              />
                            </div>
                          </div>
                        )}

                        <Button
                          block
                          onClick={handlePreviewAudience}
                          loading={previewLoading}
                          icon={<TeamOutlined />}
                        >
                          প্রাপক সংখ্যা যাচাই করুন
                        </Button>

                        {previewData && (
                          <Alert
                            type={previewData.count > 0 ? 'success' : 'warning'}
                            showIcon
                            message={`মোট প্রাপক: ${previewData.count} জন`}
                            description={
                              previewData.sample.length > 0 ? (
                                <div className="text-xs mt-1 space-y-0.5 max-h-28 overflow-y-auto">
                                  {previewData.sample.map((s) => (
                                    <div key={s.email} className="truncate">
                                      • {s.name ? `${s.name} (${s.email})` : s.email}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                'কোনো উপযুক্ত প্রাপক পাওয়া যায়নি।'
                              )
                            }
                          />
                        )}
                      </div>
                    </Card>

                    <Card title="দ্রুত টেমপ্লেট" size="small" className="rounded-2xl shadow-xs">
                      <div className="flex flex-col gap-2">
                        {TEMPLATES.map((tpl) => (
                          <Button
                            key={tpl.key}
                            size="small"
                            className="text-left justify-start"
                            onClick={() => applyTemplate(tpl)}
                          >
                            {tpl.label}
                          </Button>
                        ))}
                      </div>
                    </Card>
                  </div>

                  {/* Right: Subject, Body & Send */}
                  <div className="lg:col-span-2">
                    <Card title="২. ইমেইল লিখুন ও পাঠান" className="rounded-2xl shadow-xs">
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-bold text-slate-600 mb-1">
                              Subject *
                            </label>
                            <Input
                              size="large"
                              placeholder="ইমেইলের বিষয় লিখুন..."
                              value={subject}
                              onChange={(e) => setSubject(e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-600 mb-1">
                              Reply-To (ঐচ্ছিক)
                            </label>
                            <Input
                              size="large"
                              placeholder="support@growwithowl.com"
                              value={replyTo}
                              onChange={(e) => setReplyTo(e.target.value)}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                            <label className="text-xs font-bold text-slate-600">
                              Body (সাধারণ টেক্সট বা HTML সাপোর্টেড) *
                            </label>
                            <Space size="small">
                              <span className="text-[11px] text-slate-500">ভেরিয়েবল যোগ করুন:</span>
                              {['{{name}}', '{{targetExam}}', '{{email}}'].map((token) => (
                                <Button
                                  key={token}
                                  size="small"
                                  onClick={() => setBodyHtml((prev) => `${prev}${token}`)}
                                >
                                  {token}
                                </Button>
                              ))}
                            </Space>
                          </div>
                          <TextArea
                            rows={12}
                            placeholder="হ্যালো {{name}}, ..."
                            value={bodyHtml}
                            onChange={(e) => setBodyHtml(e.target.value)}
                            className="font-mono text-sm"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                          <Button
                            onClick={handleSendTest}
                            loading={sendingTest}
                            icon={<MailOutlined />}
                          >
                            নিজেকে টেস্ট ইমেইল পাঠান
                          </Button>

                          <Popconfirm
                            title="ইমেইল পাঠাতে নিশ্চিত?"
                            description={
                              previewData
                                ? `মোট ${previewData.count} জন প্রাপকের কাছে ইমেইল পাঠানো হবে।`
                                : 'নির্বাচিত প্রাপকদের কাছে ইমেইল পাঠানো হবে।'
                            }
                            onConfirm={handleSendCampaign}
                            okText="হ্যাঁ, পাঠান"
                            cancelText="বাতিল"
                          >
                            <Button
                              type="primary"
                              size="large"
                              loading={sendingCampaign}
                              icon={<SendOutlined />}
                              className="bg-emerald-700 hover:!bg-emerald-600 border-none font-bold"
                            >
                              ইমেইল পাঠান
                            </Button>
                          </Popconfirm>
                        </div>
                      </div>
                    </Card>
                  </div>
                </div>
              ),
            },
            {
              key: 'users',
              label: (
                <span className="flex items-center gap-2 font-semibold">
                  <UserOutlined /> রেজিস্টার্ড ইউজার ({userTotal})
                </span>
              ),
              children: (
                <Card className="rounded-2xl shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Input.Search
                        placeholder="নাম, ইমেইল বা জেলা খুঁজুন..."
                        allowClear
                        className="w-64"
                        value={userSearch}
                        onChange={(e) => {
                          setUserSearch(e.target.value);
                          setUserPage(1);
                        }}
                        onSearch={fetchUsers}
                      />
                      <Select
                        placeholder="টার্গেট এক্সাম"
                        allowClear
                        className="w-48"
                        value={userExamFilter || undefined}
                        onChange={(v) => {
                          setUserExamFilter(v || '');
                          setUserPage(1);
                        }}
                        options={examOptions.map((e) => ({ value: e, label: e }))}
                      />
                      <Select
                        placeholder="স্টেজ"
                        allowClear
                        className="w-36"
                        value={userStageFilter || undefined}
                        onChange={(v) => {
                          setUserStageFilter(v || '');
                          setUserPage(1);
                        }}
                        options={STAGE_OPTIONS.filter((s) => s.value)}
                      />
                      <Button icon={<ReloadOutlined />} onClick={fetchUsers}>
                        রিফ্রেশ
                      </Button>
                    </div>

                    {tableSelectedEmails.length > 0 && (
                      <Button
                        type="primary"
                        icon={<MailOutlined />}
                        onClick={handleEmailSelectedUsers}
                        className="bg-emerald-700 hover:!bg-emerald-600 border-none"
                      >
                        সিলেক্টেড {tableSelectedEmails.length} জনকে ইমেইল করুন
                      </Button>
                    )}
                  </div>

                  <Table
                    rowKey="email"
                    loading={usersLoading}
                    dataSource={users}
                    rowSelection={{
                      selectedRowKeys: tableSelectedEmails,
                      onChange: (keys) => setTableSelectedEmails(keys.map(String)),
                    }}
                    pagination={{
                      current: userPage,
                      pageSize: 25,
                      total: userTotal,
                      onChange: (p) => setUserPage(p),
                    }}
                    columns={[
                      {
                        title: 'নাম ও ইমেইল',
                        key: 'user',
                        render: (_: any, r: any) => (
                          <div>
                            <div className="font-semibold text-slate-800">{r.name || '—'}</div>
                            <div className="text-xs text-slate-500">{r.email}</div>
                          </div>
                        ),
                      },
                      {
                        title: 'টার্গেট এক্সাম',
                        dataIndex: 'targetExam',
                        key: 'targetExam',
                        render: (v: string) => v || '—',
                      },
                      {
                        title: 'স্টেজ',
                        dataIndex: 'preparationStage',
                        key: 'preparationStage',
                        render: (v: string) => (v ? <Tag color="blue">{v}</Tag> : '—'),
                      },
                      {
                        title: 'স্ট্রিক',
                        dataIndex: 'streakCount',
                        key: 'streakCount',
                        render: (v: number) => `${v || 0} দিন`,
                      },
                      {
                        title: 'ইমেইল স্ট্যাটাস',
                        key: 'emailStatus',
                        render: (_: any, r: any) =>
                          r.emailBounced ? (
                            <Tag color="red">Bounced</Tag>
                          ) : r.unsubscribedAt ? (
                            <Tag color="orange">Unsubscribed (Marketing)</Tag>
                          ) : (
                            <Tag color="green">Active</Tag>
                          ),
                      },
                      {
                        title: 'অ্যাকশন',
                        key: 'action',
                        render: (_: any, r: any) => (
                          <Button
                            size="small"
                            type="primary"
                            ghost
                            icon={<SendOutlined />}
                            onClick={() => handleEmailSingleUser(r.email)}
                          >
                            ইমেইল পাঠান
                          </Button>
                        ),
                      },
                    ]}
                  />
                </Card>
              ),
            },
            {
              key: 'history',
              label: (
                <span className="flex items-center gap-2 font-semibold">
                  <HistoryOutlined /> পাঠানো ইমেইল হিস্ট্রি
                </span>
              ),
              children: (
                <Card
                  className="rounded-2xl shadow-xs"
                  extra={
                    <Button icon={<ReloadOutlined />} onClick={fetchHistory}>
                      রিফ্রেশ
                    </Button>
                  }
                >
                  <Table
                    rowKey="_id"
                    loading={historyLoading}
                    dataSource={campaigns}
                    columns={[
                      {
                        title: 'ধরন',
                        dataIndex: 'type',
                        key: 'type',
                        render: (t: EmailType) => {
                          const opt = EMAIL_TYPE_OPTIONS.find((o) => o.value === t);
                          return <Tag color={opt?.color || 'default'}>{opt?.label || t}</Tag>;
                        },
                      },
                      {
                        title: 'Subject',
                        dataIndex: 'subject',
                        key: 'subject',
                        render: (s: string) => <span className="font-semibold">{s}</span>,
                      },
                      {
                        title: 'ফলাফল',
                        key: 'stats',
                        render: (_: any, r: any) => (
                          <Space size="small">
                            <Tag color="green">Sent: {r.stats?.sentCount ?? 0}</Tag>
                            {(r.stats?.failedCount ?? 0) > 0 && (
                              <Tag color="red">Failed: {r.stats?.failedCount}</Tag>
                            )}
                          </Space>
                        ),
                      },
                      {
                        title: 'স্ট্যাটাস',
                        dataIndex: 'status',
                        key: 'status',
                        render: (s: string) => (
                          <Tag color={s === 'sent' ? 'green' : s === 'partial' ? 'orange' : 'red'}>
                            {s.toUpperCase()}
                          </Tag>
                        ),
                      },
                      {
                        title: 'সময়',
                        dataIndex: 'sentAt',
                        key: 'sentAt',
                        render: (d: string) => (d ? new Date(d).toLocaleString('bn-BD') : '—'),
                      },
                      {
                        title: 'লগ',
                        key: 'logs',
                        render: (_: any, r: any) => (
                          <Button size="small" onClick={() => openCampaignLogs(r._id)}>
                            বিস্তারিত
                          </Button>
                        ),
                      },
                    ]}
                  />
                </Card>
              ),
            },
          ]}
        />
      </div>

      <Modal
        open={logsModalOpen}
        onCancel={() => setLogsModalOpen(false)}
        footer={null}
        width={760}
        title="ইমেইল ডেলিভারি লগ"
      >
        {logsLoading ? (
          <div className="py-8 text-center text-slate-500">লোড হচ্ছে...</div>
        ) : (
          selectedCampaignLogs && (
            <div className="space-y-4">
              <Descriptions size="small" bordered column={2}>
                <Descriptions.Item label="Subject">
                  {selectedCampaignLogs.campaign?.subject}
                </Descriptions.Item>
                <Descriptions.Item label="Type">
                  {selectedCampaignLogs.campaign?.type}
                </Descriptions.Item>
                <Descriptions.Item label="Sent">
                  {selectedCampaignLogs.campaign?.stats?.sentCount ?? 0}
                </Descriptions.Item>
                <Descriptions.Item label="Failed">
                  {selectedCampaignLogs.campaign?.stats?.failedCount ?? 0}
                </Descriptions.Item>
              </Descriptions>

              <Table
                rowKey="_id"
                size="small"
                dataSource={selectedCampaignLogs.logs}
                pagination={{ pageSize: 10 }}
                columns={[
                  { title: 'Recipient', dataIndex: 'recipientEmail', key: 'recipientEmail' },
                  {
                    title: 'Status',
                    dataIndex: 'status',
                    key: 'status',
                    render: (s: string) =>
                      s === 'sent' ? (
                        <Tag icon={<CheckCircleOutlined />} color="green">
                          Sent
                        </Tag>
                      ) : (
                        <Tag icon={<CloseCircleOutlined />} color="red">
                          Failed
                        </Tag>
                      ),
                  },
                  {
                    title: 'Message ID / Error',
                    key: 'detail',
                    render: (_: any, r: any) => (
                      <span className="text-xs text-slate-500">
                        {r.status === 'sent' ? r.providerMessageId : r.error}
                      </span>
                    ),
                  },
                ]}
              />
            </div>
          )
        )}
      </Modal>
    </div>
  );
}
