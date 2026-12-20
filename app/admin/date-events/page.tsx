'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import {
  ArrowLeftOutlined,
  CalendarOutlined,
  DeleteOutlined,
  EditOutlined,
  LinkOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Switch,
  Table,
  Tag,
  InputNumber,
  Skeleton,
  message,
} from 'antd';

const { TextArea } = Input;

const CATEGORY_OPTIONS = [
  { value: 'national', label: 'জাতীয়' },
  { value: 'liberation', label: 'মুক্তিযুদ্ধ' },
  { value: 'constitution', label: 'সংবিধান' },
  { value: 'literature', label: 'সাহিত্য' },
  { value: 'international', label: 'আন্তর্জাতিক' },
  { value: 'banking', label: 'ব্যাংকিং' },
  { value: 'science', label: 'বিজ্ঞান' },
  { value: 'person', label: 'ব্যক্তিত্ব' },
];

export default function AdminDateEventsPage() {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  // question picker
  const [questionIds, setQuestionIds] = useState<string[]>([]);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerResults, setPickerResults] = useState<any[]>([]);
  const [picking, setPicking] = useState(false);
  const [topicOptions, setTopicOptions] = useState<{ value: string; label: string }[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await axios.get('/api/admin/date-events', { params: { q: search } });
      setEvents(res.data.events || []);
    } catch (err: any) {
      setEvents([]);
      setLoadError(err?.response?.data?.error || 'তারিখ-ইভেন্ট লোড করা যায়নি');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    axios
      .get('/api/question-bank', { params: { limit: 1 } })
      .then((res) => {
        const labels = res.data.topicLabels || {};
        setTopicOptions(
          (res.data.topics || []).map((t: string) => ({ value: t, label: labels[t] || t }))
        );
      })
      .catch(() => {});
  }, []);

  const openCreate = () => {
    setEditing(null);
    setQuestionIds([]);
    setPickerResults([]);
    form.resetFields();
    form.setFieldsValue({
      monthDay: '',
      category: 'national',
      verified: true,
      priority: 50,
      sourceName: 'Wikipedia',
    });
    setModalOpen(true);
  };

  const openEdit = (event: any) => {
    setEditing(event);
    setQuestionIds(event.questionIds || []);
    setPickerResults([]);
    form.setFieldsValue({
      ...event,
      topicKeys: event.topicKeys || [],
    });
    setModalOpen(true);
  };

  const save = async (values: any) => {
    setSaving(true);
    try {
      await axios.post('/api/admin/date-events', {
        ...values,
        _id: editing?._id,
        questionIds,
      });
      message.success(editing ? 'আপডেট হয়েছে' : 'যোগ হয়েছে');
      setModalOpen(false);
      load();
    } catch (err: any) {
      message.error(err?.response?.data?.error || 'সেভ করা যায়নি');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    await axios.delete(`/api/admin/date-events?id=${id}`);
    message.success('মুছে ফেলা হয়েছে');
    load();
  };

  const searchQuestions = async () => {
    if (!pickerQuery.trim()) return;
    setPicking(true);
    try {
      const res = await axios.get('/api/question-bank', {
        params: { search: pickerQuery, limit: 6, mode: 'practice' },
      });
      setPickerResults(res.data.questions || []);
    } finally {
      setPicking(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-8">
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/admin" className="text-gray-500 hover:text-emerald-700">
              <ArrowLeftOutlined /> অ্যাডমিন
            </Link>
            <h1 className="text-lg sm:text-2xl font-black text-gray-900 m-0 flex items-center gap-2">
              <CalendarOutlined className="text-emerald-700" /> আজকের দিন — ডেটা ম্যানেজার
            </h1>
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate} className="bg-emerald-600 rounded-xl font-bold">
            নতুন ইভেন্ট
          </Button>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-3 flex items-center gap-2">
          <Input
            prefix={<SearchOutlined />}
            placeholder="শিরোনাম, তারিখ (12-16) বা টপিক…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            allowClear
            onPressEnter={load}
            className="max-w-sm rounded-xl"
          />
          <Button onClick={load} loading={loading} className="rounded-xl">
            খুঁজো
          </Button>
          <span className="text-[11px] text-gray-400 ml-auto">
            {loading ? 'লোড হচ্ছে…' : loadError ? 'লোড হয়নি' : `মোট ${events.length}টি এন্ট্রি`}
          </span>
        </div>

        {loadError ? (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl px-4 py-3 text-sm font-semibold">
            {loadError}
            <button onClick={load} className="ml-3 underline font-bold">আবার চেষ্টা করুন</button>
          </div>
        ) : loading && events.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <Skeleton active paragraph={{ rows: 6 }} />
          </div>
        ) : (
        <Table
          rowKey="_id"
          loading={loading}
          dataSource={events}
          pagination={{ pageSize: 15, size: 'small' }}
          size="small"
          locale={{ emptyText: 'কোনো ইভেন্ট নেই' }}
          className="bg-white rounded-2xl overflow-hidden"
          columns={[
            { title: 'তারিখ', dataIndex: 'monthDay', width: 80, render: (v) => <b>{v}</b> },
            {
              title: 'ইভেন্ট',
              render: (_, r: any) => (
                <div>
                  <div className="font-bold text-xs text-gray-900">{r.titleBn}</div>
                  <div className="text-[10px] text-gray-400">{r.titleEn || r.category}</div>
                </div>
              ),
            },
            {
              title: 'টপিক / প্রশ্ন',
              width: 200,
              render: (_, r: any) => (
                <div className="flex flex-wrap gap-1">
                  {(r.topicKeys || []).slice(0, 2).map((t: string) => (
                    <Tag key={t} className="text-[9px] m-0">
                      {t}
                    </Tag>
                  ))}
                  {(r.questionIds || []).length ? (
                    <Tag color="gold" className="text-[9px] m-0">
                      {r.questionIds.length}টি লিংকড
                    </Tag>
                  ) : null}
                </div>
              ),
            },
            {
              title: 'সোর্স',
              width: 90,
              render: (_, r: any) =>
                r.sourceUrl ? (
                  <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="text-[10px]">
                    <LinkOutlined /> লিংক
                  </a>
                ) : (
                  <Tag color="red" className="text-[9px]">
                    নেই
                  </Tag>
                ),
            },
            {
              title: '',
              width: 110,
              render: (_, r: any) => (
                <div className="flex gap-1">
                  <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
                  <Popconfirm title="মুছে ফেলবে?" onConfirm={() => remove(r._id)}>
                    <Button size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                </div>
              ),
            },
          ]}
        />
        )}
      </div>

      <Modal
        title={editing ? 'ইভেন্ট এডিট' : 'নতুন ইভেন্ট'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        okText="সেভ"
        cancelText="বাতিল"
        confirmLoading={saving}
        width={720}
      >
        <Form form={form} layout="vertical" onFinish={save}>
          <div className="grid grid-cols-2 gap-3">
            <Form.Item label="তারিখ (MM-DD)" name="monthDay" rules={[{ required: true, pattern: /^\d{2}-\d{2}$/, message: 'যেমন: 12-16' }]}>
              <Input placeholder="12-16" />
            </Form.Item>
            <Form.Item label="সাল (ঐতিহাসিক)" name="year">
              <InputNumber className="w-full" placeholder="1971" />
            </Form.Item>
          </div>

          <Form.Item label="শিরোনাম (বাংলা)" name="titleBn" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item label="English title" name="titleEn">
            <Input />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item label="ক্যাটাগরি" name="category">
              <Select options={CATEGORY_OPTIONS} />
            </Form.Item>
            <Form.Item label="প্রায়োরিটি" name="priority">
              <InputNumber className="w-full" min={0} max={100} />
            </Form.Item>
          </div>

          <Form.Item label="সারসংক্ষেপ (বাংলা)" name="summaryBn" rules={[{ required: true }]}>
            <TextArea rows={2} />
          </Form.Item>
          <Form.Item label="পরীক্ষার নোট (কেন গুরুত্বপূর্ণ)" name="examNoteBn">
            <TextArea rows={2} />
          </Form.Item>
          <Form.Item label="টপিক কী (প্রশ্নব্যাংক টপিক)" name="topicKeys">
            <Select mode="tags" options={topicOptions} placeholder="Topic বেছে নাও বা লিখে Enter দাও" />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item label="সোর্সের নাম" name="sourceName" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Form.Item label="সোর্স URL" name="sourceUrl">
              <Input placeholder="https://…" />
            </Form.Item>
          </div>

          <div className="flex items-center justify-between border-t border-gray-100 pt-2">
            <Form.Item label="প্রকাশিত (verified)" name="verified" valuePropName="checked" className="mb-0">
              <Switch />
            </Form.Item>
          </div>

          {/* Question linker */}
          <div className="border-t border-gray-100 pt-3 mt-1">
            <div className="text-xs font-black text-gray-700 mb-2 flex items-center gap-1">
              <LinkOutlined /> এই দিনের সঙ্গে যুক্ত প্রশ্ন ({questionIds.length})
            </div>
            <div className="flex flex-wrap gap-1 mb-2">
              {questionIds.map((id) => (
                <Tag
                  key={id}
                  color="emerald"
                  closable
                  className="text-[10px] font-mono"
                  onClose={() => setQuestionIds((prev) => prev.filter((x) => x !== id))}
                >
                  {id}
                </Tag>
              ))}
              {questionIds.length === 0 ? (
                <span className="text-[10px] text-gray-400">এখনো কোনো প্রশ্ন যুক্ত হয়নি</span>
              ) : null}
            </div>
            <div className="flex gap-2">
              <Input
                size="small"
                placeholder="প্রশ্ন খুঁজো (বাংলা/English)…"
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                onPressEnter={searchQuestions}
                className="rounded-lg"
              />
              <Button size="small" loading={picking} onClick={searchQuestions} className="rounded-lg">
                খুঁজো
              </Button>
            </div>
            {pickerResults.length ? (
              <ul className="mt-2 space-y-1 list-none p-0 max-h-48 overflow-y-auto">
                {pickerResults.map((q) => (
                  <li
                    key={q.sourceId || q._id}
                    className="flex items-start justify-between gap-2 bg-gray-50 rounded-lg px-2 py-1.5"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] text-gray-800 truncate">{q.question}</div>
                      <div className="text-[9px] text-gray-400">
                        {(q.examTags || []).join(' · ') || q.topicLabelBn}
                      </div>
                    </div>
                    <Button
                      size="small"
                      className="rounded-lg shrink-0"
                      disabled={questionIds.includes(q.sourceId)}
                      onClick={() =>
                        setQuestionIds((prev) => [...prev, q.sourceId].slice(0, 30))
                      }
                    >
                      যোগ
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </Form>
      </Modal>
    </div>
  );
}
