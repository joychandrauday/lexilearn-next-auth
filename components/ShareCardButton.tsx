'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Button, Modal } from 'antd';
import { DownloadOutlined, ShareAltOutlined } from '@ant-design/icons';
import { toast } from 'sonner';
import { track } from '@vercel/analytics';
import {
  canShareCardFile,
  downloadBlob,
  generateShareCard,
  type ShareCardData,
} from '../lib/share-card';

interface Props {
  card: ShareCardData;
  fileName: string;
  label?: string;
  className?: string;
  disabled?: boolean;
  /** solid = teal on light pages; light = cream on dark headers; icon = rail icon-only */
  variant?: 'solid' | 'light' | 'icon';
  size?: 'small' | 'middle' | 'large';
}

/**
 * One tap: generate the 1080x1350 share-card PNG -> preview -> download,
 * or native share with the file where the Web Share API supports it.
 */
export default function ShareCardButton({
  card,
  fileName,
  label = 'কার্ড শেয়ার',
  className,
  disabled,
  variant = 'solid',
  size,
}: Props) {
  const [generating, setGenerating] = useState(false);
  const [open, setOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [shareable, setShareable] = useState(false);
  const urlRef = useRef<string | null>(null);

  const cleanup = () => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setPreviewUrl(null);
    setBlob(null);
    setShareable(false);
  };

  useEffect(() => cleanup, []);

  const handleGenerate = async () => {
    if (generating) return;
    setGenerating(true);
    try {
      const png = await generateShareCard(card);
      cleanup();
      const url = URL.createObjectURL(png);
      urlRef.current = url;
      setBlob(png);
      setPreviewUrl(url);
      setShareable(canShareCardFile(new File([png], fileName, { type: 'image/png' })));
      setOpen(true);
    } catch {
      toast.error('কার্ড তৈরি করা যায়নি — আবার চেষ্টা করো');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = () => {
    if (blob) {
      downloadBlob(blob, fileName);
      try { track('share_click', { method: 'download', fileName }); } catch { /* ignore */ }
    }
  };

  const handleShare = async () => {
    if (!blob) return;
    try { track('share_click', { method: 'share', fileName }); } catch { /* ignore */ }
    const file = new File([blob], fileName, { type: 'image/png' });
    try {
      await navigator.share({ files: [file], title: 'OwlPrep' });
    } catch (err: any) {
      if (err?.name === 'AbortError') return; // user dismissed the sheet
      downloadBlob(blob, fileName); // fallback
    }
  };

  const close = () => {
    setOpen(false);
    cleanup();
  };

  if (variant === 'icon') {
    return (
      <>
        <Button
          type="text"
          size={size}
          icon={<ShareAltOutlined className="text-gray-500 text-base" />}
          loading={generating}
          disabled={disabled}
          onClick={handleGenerate}
          className={className || 'text-gray-600 hover:!text-gray-900 rounded-xl px-2 h-8'}
          title="কার্ড শেয়ার করুন"
          aria-label="কার্ড শেয়ার"
        />
        {modal(open, close, previewUrl, handleDownload, handleShare, shareable)}
      </>
    );
  }

  const variantClass =
    variant === 'light'
      ? 'bg-white/10 hover:!bg-white/20 !text-white border-white/25 font-bold rounded-xl'
      : 'bg-[#0F766E] hover:!bg-[#115E59] !text-white font-bold rounded-xl border-none';

  return (
    <>
      <Button
        size={size}
        icon={<ShareAltOutlined />}
        loading={generating}
        disabled={disabled}
        onClick={handleGenerate}
        className={`${variantClass} ${className || ''}`}
      >
        {label}
      </Button>
      {modal(open, close, previewUrl, handleDownload, handleShare, shareable)}
    </>
  );
}

function modal(
  open: boolean,
  onClose: () => void,
  previewUrl: string | null,
  onDownload: () => void,
  onShare: () => void,
  shareable: boolean
) {
  return (
    <Modal
      title={<span className="font-black text-slate-900 text-base">শেয়ার কার্ড</span>}
      open={open}
      onCancel={onClose}
      footer={null}
      centered
      width={420}
    >
      <div className="space-y-4 pt-2">
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt="শেয়ার কার্ড প্রিভিউ"
            className="w-full max-w-[320px] mx-auto rounded-xl border border-gray-200 shadow-sm"
          />
        ) : null}
        <div className="flex gap-2">
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            onClick={onDownload}
            className="flex-1 bg-[#0F766E] hover:!bg-[#115E59] border-none font-bold rounded-xl h-11"
          >
            PNG ডাউনলোড করো
          </Button>
          {shareable ? (
            <Button
              icon={<ShareAltOutlined />}
              onClick={onShare}
              className="flex-1 font-bold rounded-xl h-11 border-[#0F766E] !text-[#0F766E]"
            >
              শেয়ার করো
            </Button>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
