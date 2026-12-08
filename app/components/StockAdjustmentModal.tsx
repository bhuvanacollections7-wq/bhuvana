"use client";

import React, { useState } from 'react';
import {
  X,
  SlidersHorizontal,
  Package,
  Plus,
  Minus,
  Undo2,
  Target,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { adjustProductStock, setVariantStock } from '@/app/pos/actions';
import type { ProductVariant } from '@/lib/types';

interface StockAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  product: {
    id: string;
    productId?: string;
    name: string;
    sku?: string;
    stockQuantity?: number;
    price?: number;
    variants?: ProductVariant[];
  } | null;
  /** Opened from a size / colour row: start with that variant selected. */
  initialVariantId?: string | null;
}

type AdjustType = 'RESTOCK' | 'RETURN' | 'DAMAGE' | 'CORRECTION';

const TYPES: {
  type: AdjustType;
  label: string;
  hint: string;
  hintClass: string;
  icon: typeof Plus;
  iconClass: string;
  verb: string;
  placeholder: string;
}[] = [
  { type: 'RESTOCK', label: 'Restock', hint: '+ Add', hintClass: 'text-emerald-600', icon: Plus, iconClass: 'text-[#111111]', verb: 'Quantity to add', placeholder: 'e.g. Received new stock shipment' },
  { type: 'RETURN', label: 'Return', hint: '+ Add', hintClass: 'text-emerald-600', icon: Undo2, iconClass: 'text-blue-600', verb: 'Quantity returned', placeholder: 'e.g. Customer returned unused item' },
  { type: 'DAMAGE', label: 'Loss / Dmg', hint: '− Deduct', hintClass: 'text-[#DC2626]', icon: Minus, iconClass: 'text-[#DC2626]', verb: 'Quantity to deduct', placeholder: 'e.g. Damaged while stitching' },
  { type: 'CORRECTION', label: 'Reconcile', hint: 'Exact Set', hintClass: 'text-amber-600', icon: Target, iconClass: 'text-amber-600', verb: 'Exact stock count', placeholder: 'e.g. Monthly shelf count' },
];

const QUICK = [1, 5, 10, 25, 50, 100];

export default function StockAdjustmentModal({
  isOpen,
  onClose,
  onSuccess,
  product,
  initialVariantId,
}: StockAdjustmentModalProps) {
  const [adjustmentType, setAdjustmentType] = useState<AdjustType>('RESTOCK');
  const [qty, setQty] = useState<number | ''>('');
  const [reason, setReason] = useState('');
  // The parent mounts this modal fresh for each product, so state starts clean.
  const [variantId, setVariantId] = useState<string>(() =>
    initialVariantId && product?.variants?.some((v) => v.id === initialVariantId)
      ? initialVariantId
      : product?.variants?.[0]?.id ?? ''
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const variants = product?.variants ?? [];

  if (!isOpen || !product) return null;

  const variant = variants.find((v) => v.id === variantId) || null;
  const productStock = product.stockQuantity ?? 0;
  const currentStock = variant ? variant.stock : productStock;
  const numQty = typeof qty === 'number' && qty > 0 ? qty : 0;

  let newStock = currentStock;
  if (adjustmentType === 'RESTOCK' || adjustmentType === 'RETURN') newStock = currentStock + numQty;
  else if (adjustmentType === 'DAMAGE') newStock = Math.max(0, currentStock - numQty);
  else newStock = typeof qty === 'number' ? Math.max(0, qty) : currentStock;
  const netChange = newStock - currentStock;

  const active = TYPES.find((t) => t.type === adjustmentType)!;
  const isSet = adjustmentType === 'CORRECTION';

  const bump = (delta: number) =>
    setQty((q) => Math.max(0, (typeof q === 'number' ? q : 0) + delta));

  const handleSave = async () => {
    if (qty === '' || qty < 0) {
      setError('Please enter a quantity.');
      return;
    }
    if (netChange === 0) {
      setError('Nothing to change — the new stock is the same as the current stock.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const productId = product.productId || product.id;
      const note = reason.trim() || 'Manual stock adjustment';
      if (variant) {
        await setVariantStock({
          productId,
          variantId: variant.id,
          newStock,
          type: adjustmentType,
          note,
        });
      } else {
        await adjustProductStock({
          productId,
          adjustment: netChange,
          reason: `${adjustmentType}: ${note}`,
          oldQuantity: productStock,
          newQuantity: newStock,
        });
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to adjust stock');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110] flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.3)] w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[92dvh] max-sm:max-w-[340px] max-sm:max-h-[88dvh]">
        {/* Header */}
        <div className="relative flex items-center justify-between overflow-hidden px-5 py-4 max-sm:px-3 max-sm:py-2.5 bg-gradient-to-br from-brand-soft via-white to-brand-soft text-black border-b border-[#C9A063]/30">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl max-sm:w-8 max-sm:h-8 bg-gradient-to-br from-brand-soft via-brand to-brand text-black shadow-lg shadow-[#C9A063]/20 flex items-center justify-center">
              <SlidersHorizontal size={17} />
            </span>
            <div>
              <h3 className="text-lg font-black tracking-tight text-black max-sm:text-sm">Adjust Inventory Stock</h3>
              <p className="text-[11px] font-semibold text-black/60 max-sm:hidden">
                Restock, return, deduct loss, or reconcile count
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-xl max-sm:w-7 max-sm:h-7 border border-black/10 bg-white text-black hover:bg-brand hover:text-white transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-2.5 space-y-2.5 overflow-y-auto sm:p-5 sm:space-y-4">
          {/* Target item */}
          <div className="p-4 bg-gradient-to-r from-brand/15 via-brand/5 to-white border border-[#C9A063]/40 rounded-xl flex items-start justify-between gap-3 max-sm:px-3 max-sm:py-2">
            <div className="min-w-0">
              <p className="text-[9px] font-black text-brand uppercase tracking-wider flex items-center gap-1">
                <Package size={11} /> Target Item
              </p>
              <p className="text-sm font-black text-black mt-1 truncate">{product.name}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[9px] font-black text-brand uppercase tracking-wider">
                {variant ? `${variant.name} stock` : 'Current Stock'}
              </p>
              <p className="text-2xl font-black text-black mt-0.5 max-sm:mt-0 max-sm:text-lg">
                {currentStock} <span className="text-[10px] font-semibold text-gray-500">units</span>
              </p>
            </div>
          </div>

          {variants.length > 0 && (
            <div>
              <label className="block text-[9px] font-black text-black uppercase tracking-wider mb-1.5">
                Variant <span className="text-brand">*</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVariantId(v.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold max-sm:px-2.5 max-sm:py-1 max-sm:text-[11px] transition-colors cursor-pointer ${
                      v.id === variantId
                        ? 'border-brand bg-brand text-white'
                        : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {v.name} <span className="opacity-70">· {v.stock}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Adjustment type */}
          <div>
            <label className="block text-[9px] font-black text-black uppercase tracking-wider mb-1.5">
              Select Adjustment Type <span className="text-brand">*</span>
            </label>
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              {TYPES.map((t) => {
                const on = adjustmentType === t.type;
                return (
                  <button
                    key={t.type}
                    type="button"
                    onClick={() => {
                      setAdjustmentType(t.type);
                      setError('');
                    }}
                    className={`py-3 px-1 rounded-xl border flex flex-col items-center gap-1 max-sm:py-1.5 max-sm:gap-0.5 transition-all cursor-pointer ${
                      on
                        ? 'border-brand bg-brand shadow-md [&_*]:!text-white'
                        : 'border-black/10 bg-white hover:border-black/30'
                    }`}
                  >
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center max-sm:w-6 max-sm:h-6 ${on ? 'bg-white/20 border border-white/40' : 'bg-white/90 border border-black/10'}`}>
                      <t.icon size={14} className={on ? 'text-white' : t.iconClass} />
                    </span>
                    <span className="text-[11px] font-bold text-black max-sm:text-[10px]">{t.label}</span>
                    <span className={`text-[9px] font-bold ${t.hintClass}`}>{t.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity */}
          <div className="p-3.5 bg-white border border-black/10 rounded-xl max-sm:p-2.5">
            <label className="block text-[9px] font-black text-black uppercase tracking-wider mb-2">
              {active.verb} <span className="text-brand">*</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => bump(-1)}
                className="w-11 h-11 rounded-xl max-sm:w-9 max-sm:h-9 bg-white border border-black/10 hover:bg-brand hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Decrease"
              >
                <Minus size={16} />
              </button>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                className="flex-1 min-w-0 h-11 max-sm:h-9 bg-white border border-black/10 focus:border-[#C9A063] focus:ring-2 focus:ring-[#C9A063]/15 rounded-xl text-center text-lg font-black text-black outline-none"
                placeholder={isSet ? String(currentStock) : '0'}
                value={qty}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) => {
                  setError('');
                  setQty(e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10) || 0));
                }}
                autoFocus
              />
              <button
                type="button"
                onClick={() => bump(1)}
                className="w-11 h-11 rounded-xl max-sm:w-9 max-sm:h-9 bg-white border border-black/10 hover:bg-brand hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Increase"
              >
                <Plus size={16} />
              </button>
            </div>
            {!isSet && (
              <div className="mt-2 flex items-center gap-1.5 sm:mt-2.5">
                <span className="shrink-0 text-[9px] font-black text-black uppercase tracking-wider">Quick:</span>
                <div className="grid min-w-0 flex-1 grid-cols-6 gap-1">
                {QUICK.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => bump(n)}
                    className="min-w-0 whitespace-nowrap py-2 rounded-lg max-sm:py-1 bg-white border border-black/10 hover:bg-brand hover:border-brand hover:text-white text-[10px] font-black text-black cursor-pointer transition-colors"
                  >
                    +{n}
                  </button>
                ))}
                </div>
              </div>
            )}
          </div>

          {/* Summary */}
          <div className="px-3.5 py-2.5 bg-white border border-black/10 rounded-xl flex items-center justify-between text-xs max-sm:px-3 max-sm:py-1.5 max-sm:text-[11px]">
            <span className="font-semibold text-gray-700">
              Current: <strong className="text-black">{currentStock}</strong>
              <span className="mx-1.5 text-gray-400">→</span>
              New Stock: <strong className="text-brand">{newStock}</strong> units
            </span>
            <span
              className={`font-black ${
                netChange > 0 ? 'text-emerald-600' : netChange < 0 ? 'text-[#DC2626]' : 'text-gray-400'
              }`}
            >
              {netChange > 0 ? `+${netChange}` : netChange}
            </span>
          </div>

          <div>
            <label className="block text-[9px] font-black text-black uppercase tracking-wider mb-1.5">
              Adjustment Note <span className="normal-case tracking-normal text-gray-400">(optional)</span>
            </label>
            <input
              type="text"
              className="w-full bg-white border border-black/10 focus:border-[#C9A063] focus:ring-2 focus:ring-[#C9A063]/15 rounded-xl px-3 py-2.5 text-xs font-semibold text-black outline-none max-sm:py-1.5 placeholder:font-medium placeholder:text-gray-400"
              placeholder={active.placeholder}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-700 flex items-center gap-2">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-3 py-2 bg-white border-t border-black/10 flex justify-end gap-2 sm:px-5 sm:py-4">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl sm:px-5 sm:py-2.5 border border-black/10 bg-white font-black text-[11px] uppercase tracking-wider text-black hover:bg-black/5 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={submitting}
            className="px-4 py-2 rounded-xl sm:px-5 sm:py-2.5 bg-gradient-to-r from-brand via-brand to-brand text-black font-black text-[11px] uppercase tracking-wider shadow-md shadow-[#C9A063]/30 hover:brightness-110 disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer transition-all"
          >
            {submitting ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
            Update ({netChange > 0 ? `+${netChange}` : netChange})
          </button>
        </div>
      </div>
    </div>
  );
}
