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
} from '@ant-design/icons';
import {
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Skeleton,
  Table,
  Tag,
  message,
} from 'antd';

const { TextArea } = Input;

const CATEGORY_OPTIONS = [
  { value: 'bcs', label: 'বিসিএস' },
  { value: 'bank', label: 'ব্যাংক' },
  { value: 'primary', label: 'প্রাইমারি' },
  { value: 'ntrca', label: 'এনটিআরসিএ' },
  { value: 'other', label: 'অন্যান্য' },
];

const STATUS_OPTIONS = [
  { value: 'open', label: 'চলছে' },
  { value: 'exam', label: 'পরীক্ষা' },
  { value: 'result', label: 'ফল প্রকাশ' },
  { value: 'closed', label: 'শেষ' },
];

const bnDate = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat('bn-BD', {
        timeZone: 'Asia/Dhaka',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(value))
    : '—';

export default function AdminCircularsPage() {
  const [circulars, setCirculars] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [publicVisible, setPublicVisible] = useState<number | null>(null);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await axios.get('/api/admin/circulars', {
        params: statusFilter ? { status: statusFilter } : {},
      });
      const items = res.data?.data?.items ?? res.data?.circulars ?? [];
      setCirculars(items);
      setPublicVisible(res.data?.data?.publicVisible ?? res.data?.publicVisible ?? null);
      setStatusCounts(res.data?.data?.statusCounts ?? res.data?.statusCounts ?? {});
    } catch (err: any) {
      setCirculars([]);
      setPublicVisible(null);
      setLoadError(err?.response?.data?.error?.message || err?.response?.data?.error || 'সার্কুলার লোড করা যায়নি');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      category: 'other',
      status: 'open',
      lastCheckedAt: new Date().toISOString().slice(0, 10),
      sourceName: '',
    });
    setModalOpen(true);
  };

  const openEdit = (row: any) => {
    setEditing(row);
    form.setFieldsValue({
      ...row,
      deadline: row.deadline ? String(row.deadline).slice(0, 10) : '',
      examDate: row.examDate ? String(row.examDate).slice(0, 10) : '',
      lastCheckedAt: row.lastCheckedAt ? String(row.lastCheckedAt).slice(0, 10) : '',
    });
    setModalOpen(true);
  };

  const save = async (values: any) => {
    setSaving(true);
    try {
      await axios.post('/api/admin/circulars', { ...values, _id: editing?._id });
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
    try {
      await axios.delete(`/api/admin/circulars?id=${id}`);
      message.success('সার্কুলারটি বন্ধ/মুছে ফেলা হয়েছে');
      load();
    } catch (err: any) {
      message.error(err?.response?.data?.error?.message || err?.response?.data?.error || 'মুছে ফেলা যায়নি');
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
              <CalendarOutlined className="text-emerald-700" /> সার্কুলার ও শেষ তারিখ
            </h1>
          </div>
          <div className="flex gap-2">
            <Link href="/circulars">
              <Button className="rounded-xl">পাবলিক পেজ</Button>
            </Link>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={openCreate}
              className="bg-emerald-600 rounded-xl font-bold"
            >
              নতুন সার্কুলার
            </Button>
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-[11px] sm:text-xs text-amber-900 font-semibold">
          ⚠️ নিয়ম: সূত্র (source URL) ও শেষ যাচাইয়ের তারিখ ছাড়া কোনো সার্কুলার সেভ
          হবে না। কোনো তারিখ অনুমান করে লেখা যাবে না।
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tag color="green" className="m-0 font-bold">
            পাবলিক পেজে দেখাচ্ছে: {publicVisible === null ? '—' : publicVisible}টি
          </Tag>
          {Object.entries(statusCounts).map(([s, n]) => (
            <Tag key={s} className="m-0">
              {STATUS_OPTIONS.find((o) => o.value === s)?.label || s}: {n}
            </Tag>
          ))}
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            className="w-44"
            options={[{ value: '', label: 'সব স্ট্যাটাস' }, ...STATUS_OPTIONS]}
            placeholder="স্ট্যাটাস ফিল্টার"
          />
          <Button onClick={load} loading={loading} className="rounded-xl">
            রিফ্রেশ
          </Button>
        </div>

        {loadError ? (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl px-4 py-3 text-sm font-semibold">
            {loadError}
            <button onClick={load} className="ml-3 underline font-bold">
              আবার চেষ্টা করুন
            </button>
          </div>
        ) : loading && circulars.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <Skeleton active paragraph={{ rows: 6 }} title />
          </div>
        ) : (
        <Table
          rowKey="_id"
          loading={loading}
          dataSource={circulars}
          size="small"
          pagination={{ pageSize: 15, size: 'small' }}
          locale={{ emptyText: 'এখনো কোনো সার্কুলার নেই — উপরের “নতুন সার্কুলার” দিয়ে যোগ করুন' }}
          className="bg-white rounded-2xl overflow-hidden"
          columns={[
            {
              title: 'সার্কুলার',
              render: (_, r: any) => (
                <div>
                  <div className="font-bold text-xs text-gray-900">{r.titleBn}</div>
                  <div className="text-[10px] text-gray-400">
                    {r.organisation}
                    {r.posts ? ` · ${r.posts}` : ''}
                  </div>
                </div>
              ),
            },
            {
              title: 'ক্যাটাগরি',
              width: 90,
              render: (_, r: any) => (
                <Tag className="text-[9px] m-0">
                  {CATEGORY_OPTIONS.find((c) => c.value === r.category)?.label || r.category}
                </Tag>
              ),
            },
            {
              title: 'শেষ তারিখ / পরীক্ষা',
              width: 160,
              render: (_, r: any) => (
                <div className="text-[10px] leading-4">
                  <div>শেষ: <b>{bnDate(r.deadline)}</b></div>
                  <div>পরীক্ষা: {bnDate(r.examDate)}</div>
                </div>
              ),
            },
            {
              title: 'স্ট্যাটাস',
              width: 90,
              render: (_, r: any) => (
                <Tag color={r.status === 'open' ? 'green' : 'default'} className="text-[9px] m-0">
                  {STATUS_OPTIONS.find((s) => s.value === r.status)?.label || r.status}
                </Tag>
              ),
            },
            {
              title: 'যাচাই',
              width: 110,
              render: (_, r: any) => (
                <div className="text-[10px] leading-4">
                  <div>{bnDate(r.lastCheckedAt)}</div>
                  {r.sourceUrl ? (
                    <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="text-[9px]">
                      <LinkOutlined /> সূত্র
                    </a>
                  ) : (
                    <Tag color="red" className="text-[8px] m-0">সূত্র নেই</Tag>
                  )}
                </div>
              ),
            },
            {
              title: 'পাবলিক',
              width: 80,
              render: (_, r: any) =>
                ['open', 'exam'].includes(r.status) ? (
                  <Tag color="green" className="text-[9px] m-0">দেখাচ্ছে</Tag>
                ) : (
                  <Tag className="text-[9px] m-0">লুকানো</Tag>
                ),
            },
            {
              title: '',
              width: 100,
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
        title={editing ? 'সার্কুলার এডিট' : 'নতুন সার্কুলার'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        okText="সেভ"
        cancelText="বাতিল"
        confirmLoading={saving}
        width={640}
      >
        <Form form={form} layout="vertical" onFinish={save}>
          <Form.Item label="শিরোনাম (বাংলা)" name="titleBn" rules={[{ required: true }]}>
            <Input placeholder="যেমন: ৪৮তম বিসিএস প্রিলিমিনারি" />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item label="প্রতিষ্ঠান" name="organisation" rules={[{ required: true }]}>
              <Input placeholder="বাংলাদেশ সরকারি কর্ম কমিশন" />
            </Form.Item>
            <Form.Item label="পদের বিবরণ" name="posts">
              <Input placeholder="পদ সংখ্যা / ধরন" />
            </Form.Item>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item label="ক্যাটাগরি" name="category">
              <Select options={CATEGORY_OPTIONS} />
            </Form.Item>
            <Form.Item label="স্ট্যাটাস" name="status">
              <Select options={STATUS_OPTIONS} />
            </Form.Item>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item label="আবেদনের শেষ তারিখ" name="deadline">
              <Input type="date" />
            </Form.Item>
            <Form.Item label="পরীক্ষার তারিখ" name="examDate">
              <Input type="date" />
            </Form.Item>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item label="সূত্রের নাম" name="sourceName" rules={[{ required: true }]}>
              <Input placeholder="যেমন: bpsc.gov.bd" />
            </Form.Item>
            <Form.Item label="সূত্র URL" name="sourceUrl" rules={[{ required: true }]}>
              <Input placeholder="https://…" />
            </Form.Item>
          </div>

          <Form.Item
            label="শেষ যাচাইয়ের তারিখ (সূত্র দেখে যাচাই করার দিন)"
            name="lastCheckedAt"
            rules={[{ required: true }]}
          >
            <Input type="date" />
          </Form.Item>

          <Form.Item label="নোট (ঐচ্ছিক)" name="noteBn">
            <TextArea rows={2} placeholder="সতর্কতা / শর্ত / লিংক বদলেছে…" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
