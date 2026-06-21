'use client';

import { MessageCircle } from 'lucide-react';
import { useState } from 'react';

interface Props {
  phone?: string;
  message: string;
  label?: string;
}

export function WhatsAppShare({ phone, message, label = 'WhatsApp' }: Props) {
  const [showTooltip, setShowTooltip] = useState(false);

  function handleClick() {
    if (!phone) {
      setShowTooltip(true);
      setTimeout(() => setShowTooltip(false), 2000);
      return;
    }
    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`, '_blank');
  }

  return (
    <div className="relative inline-flex">
      <button
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-medium transition-colors"
        title={phone ? `Send via WhatsApp to ${phone}` : 'Enter phone number to share'}
      >
        <MessageCircle className="w-3.5 h-3.5" />
        {label}
      </button>
      {showTooltip && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2.5 py-1.5 bg-gray-900 text-white text-xs rounded-lg shadow-lg whitespace-nowrap border border-white/10 z-10">
          Enter phone number first
          <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-900" />
        </div>
      )}
    </div>
  );
}
