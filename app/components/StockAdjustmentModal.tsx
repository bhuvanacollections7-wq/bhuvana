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
  { type: 'RESTOCK', label: 'Restock', hint: '+ Add', hintClass: 'text-emerald-600', icon: Plus, iconClass: 'text-[#A4164E]', verb: 'Quantity to add', placeholder: 'e.g. Received new stock shipment' },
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
}: StockAdjustmentModalProps) {
  const [adjustmentType, setAdjustmentType] = useState<AdjustType>('RESTOCK');
  const [qty, setQty] = useState<number | ''>('');
  const [reason, setReason] = useState('');
  // The parent mounts this modal fresh for each product, so state starts clean.
  const [variantId, setVariantId] = useState<string>(() => product?.variants?.[0]?.id ?? '');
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
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.3)] w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#A4164E] text-white">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <SlidersHorizontal size={17} />
            </span>
            <div>
              <h3 className="text-base font-black tracking-tight">Adjust Inventory Stock</h3>
              <p className="text-[11px] font-semibold text-white/80">
                Restock, return, deduct loss, or reconcile count
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Target item */}
          <div className="p-3.5 bg-[#A4164E]/5 border border-[#A4164E]/20 rounded-xl flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[9px] font-black text-[#A4164E] uppercase tracking-widest flex items-center gap-1">
                <Package size={11} /> Target Item
              </p>
              <p className="text-sm font-black text-black mt-1 truncate">{product.name}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[9px] font-black text-gray-500 uppercase tracking-widest">
                {variant ? `${variant.name} stock` : 'Current Stock'}
              </p>
              <p className="text-lg font-black text-black mt-0.5">
                {currentStock} <span className="text-[10px] font-semibold text-gray-500">units</span>
              </p>
            </div>
          </div>

          {variants.length > 0 && (
            <div>
              <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-widest mb-1.5">
                Variant <span className="text-[#A4164E]">*</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVariantId(v.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                      v.id === variantId
                        ? 'border-[#A4164E] bg-[#A4164E] text-white'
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
            <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-widest mb-1.5">
              Select Adjustment Type <span className="text-[#A4164E]">*</span>
            </label>
            <div className="grid grid-cols-4 gap-2">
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
                    className={`py-3 px-1 rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      on
                        ? 'border-[#A4164E] bg-[#A4164E]/5 shadow-sm'
                        : 'border-gray-200 bg-white hover:bg-gray-50'
                    }`}
                  >
                    <span className="w-7 h-7 rounded-full bg-white border border-gray-200 flex items-center justify-center">
                      <t.icon size={14} className={t.iconClass} />
                    </span>
                    <span className="text-[11px] font-bold text-black">{t.label}</span>
                    <span className={`text-[9px] font-bold ${t.hintClass}`}>{t.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity */}
          <div className="p-3.5 bg-[#A4164E]/5 border border-[#A4164E]/20 rounded-xl">
            <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-widest mb-2">
              {active.verb} <span className="text-[#A4164E]">*</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => bump(-1)}
                className="w-11 h-11 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 flex items-center justify-center cursor-pointer"
                aria-label="Decrease"
              >
                <Minus size={16} />
              </button>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                className="flex-1 min-w-0 h-11 bg-white border border-gray-200 focus:border-[#A4164E] rounded-lg text-center text-lg font-black text-black outline-none"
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
                className="w-11 h-11 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 flex items-center justify-center cursor-pointer"
                aria-label="Increase"
              >
                <Plus size={16} />
              </button>
            </div>
            {!isSet && (
              <div className="flex items-center gap-1.5 mt-2.5 flex-wrap">
                <span className="text-[9px] font-bold text-gray-500 uppercase tracking-wider mr-1">Quick:</span>
                {QUICK.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => bump(n)}
                    className="px-2.5 py-1 rounded-md bg-white border border-gray-200 hover:border-[#A4164E] text-[10px] font-bold text-black cursor-pointer"
                  >
                    +{n}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Summary */}
          <div className="px-3.5 py-2.5 bg-[#A4164E]/5 border border-[#A4164E]/20 rounded-xl flex items-center justify-between text-xs">
            <span className="font-semibold text-gray-700">
              Current: <strong className="text-black">{currentStock}</strong>
              <span className="mx-1.5 text-gray-400">→</span>
              New Stock: <strong className="text-[#A4164E]">{newStock}</strong> units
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
            <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-widest mb-1.5">
              Adjustment Note <span className="normal-case tracking-normal text-gray-400">(optional)</span>
            </label>
            <input
              type="text"
              className="w-full bg-white border border-gray-200 focus:border-[#A4164E] rounded-lg px-3.5 py-2.5 text-sm font-medium text-black outline-none"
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
        <div className="px-5 py-4 bg-gray-50 border-t border-black/10 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-gray-200 bg-white font-bold text-xs uppercase tracking-wider text-black hover:bg-gray-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-[#A4164E] text-white font-bold text-xs uppercase tracking-wider hover:bg-[#27272A] disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
          >
            {submitting ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
            Update ({netChange > 0 ? `+${netChange}` : netChange})
          </button>
        </div>
      </div>
    </div>
  );
}
