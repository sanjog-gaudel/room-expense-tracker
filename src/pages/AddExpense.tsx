import React, { useState, useEffect, useRef } from 'react';
import { queueOrSyncExpense } from '../lib/syncEngine';
import {
  ProductMatch,
  findMatchingProducts,
  searchLiveProductImages
} from '../lib/productImageMatcher';
import {
  PlusCircle,
  CheckCircle2,
  Camera,
  ImagePlus,
  X,
  Sparkles,
  AlertTriangle,
  Loader2
} from 'lucide-react';

interface AddExpenseProps {
  roomId: string;
  userId: string;
  userName: string;
  categories: { id: string; name: string }[];
  remainingBalance: number;
  totalAvailableFund: number;
  currency?: string;
  onAdded: () => void;
}

async function compressImageToDataUrl(file: File, maxWidth = 640, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function AddExpense({
  roomId,
  userId,
  userName,
  categories,
  remainingBalance,
  totalAvailableFund,
  currency = '₹',
  onAdded
}: AddExpenseProps) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(categories[0]?.name || 'Food');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [savedBanner, setSavedBanner] = useState(false);
  const [limitError, setLimitError] = useState<string | null>(null);

  const [uploadedPhoto, setUploadedPhoto] = useState<string | null>(null);
  const [productMatches, setProductMatches] = useState<ProductMatch[]>([]);
  const [searchingImages, setSearchingImages] = useState(false);
  const [selectedSuggestionUrl, setSelectedSuggestionUrl] = useState<string | null>(null);
  const [dismissedAutoPreview, setDismissedAutoPreview] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // Live Flipkart/Amazon-style product photo lookup as the user types
  useEffect(() => {
    const clean = title.trim();
    if (uploadedPhoto || clean.length < 2) {
      setProductMatches([]);
      setSearchingImages(false);
      return;
    }

    const controller = new AbortController();
    setSearchingImages(true);

    const timer = setTimeout(async () => {
      const matches = await searchLiveProductImages(clean, controller.signal);
      if (!controller.signal.aborted) {
        setProductMatches(matches);
        setSearchingImages(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [title, uploadedPhoto]);

  const primaryMatch = productMatches[0] || null;
  const activeImageUrl =
    uploadedPhoto ||
    selectedSuggestionUrl ||
    (!dismissedAutoPreview && primaryMatch ? primaryMatch.imageUrl : undefined);

  const safeRemaining = Math.max(0, Number(remainingBalance.toFixed(2)));
  const isFundExhausted = totalAvailableFund <= 0 || safeRemaining <= 0;
  const parsedAmount = parseFloat(amount);
  const exceedsRemaining = !isNaN(parsedAmount) && parsedAmount > safeRemaining;

  const handleTitleChange = (value: string) => {
    setTitle(value);
    setDismissedAutoPreview(false);
    setSelectedSuggestionUrl(null);
    if (value.trim().length >= 2) {
      const instant = findMatchingProducts(value);
      if (instant.length > 0) setProductMatches(instant);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessingPhoto(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setUploadedPhoto(compressed);
    } catch {
      // Ignore invalid image files
    } finally {
      setProcessingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLimitError(null);

    const numericAmount = parseFloat(amount);
    if (!title.trim() || isNaN(numericAmount) || numericAmount <= 0) return;

    if (isFundExhausted) {
      setLimitError(
        `Room fund has reached its limit (${currency}0.00 remaining). Ask the Admin to add contributions or start a new month.`
      );
      return;
    }

    if (numericAmount > safeRemaining + 0.001) {
      setLimitError(
        `Amount (${currency}${numericAmount.toFixed(2)}) exceeds the available room balance (${currency}${safeRemaining.toFixed(2)}).`
      );
      return;
    }

    const newId = crypto.randomUUID();
    await queueOrSyncExpense({
      id: newId,
      idempotency_key: newId,
      room_id: roomId,
      category_name: category,
      title: title.trim(),
      amount: numericAmount,
      expense_date: expenseDate,
      description: description.trim() || undefined,
      image_url: activeImageUrl,
      added_by: userId,
      added_by_name: userName,
      created_at: new Date().toISOString()
    } as any);

    setTitle('');
    setAmount('');
    setDescription('');
    setUploadedPhoto(null);
    setProductMatches([]);
    setSelectedSuggestionUrl(null);
    setDismissedAutoPreview(false);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
    onAdded();
  };

  const availableCategories = categories.length
    ? categories
    : [
        { id: '1', name: 'Food' },
        { id: '2', name: 'Groceries' },
        { id: '3', name: 'Utilities' },
        { id: '4', name: 'Rent' },
        { id: '5', name: 'Other' }
      ];

  return (
    <div className="max-w-lg mx-auto bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-teal-700" /> Record New Expense
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Type any item name to see matching product photos automatically—or snap your own photo.
          </p>
        </div>

        <div
          className={`px-3 py-1.5 rounded-xl text-right shrink-0 border ${
            isFundExhausted
              ? 'bg-red-50 border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300'
              : 'bg-teal-50 border-teal-200 text-teal-800 dark:bg-teal-950/40 dark:border-teal-900 dark:text-teal-300'
          }`}
        >
          <p className="text-[10px] font-medium uppercase tracking-wider opacity-80">Available Fund</p>
          <p className="text-sm font-bold tabular-nums">
            {currency}{safeRemaining.toFixed(2)}
          </p>
        </div>
      </div>

      {isFundExhausted && (
        <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300 text-xs flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <strong>Expense Entry Locked:</strong> The shared room fund ({currency}{totalAvailableFund.toFixed(2)}) has been completely used. No more expenses can be added until the Admin updates contributions or starts a new month.
          </span>
        </div>
      )}

      {limitError && !isFundExhausted && (
        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300 text-xs flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{limitError}</span>
        </div>
      )}

      {savedBanner && (
        <div className="mb-4 p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 dark:bg-teal-950/50 dark:border-teal-800 dark:text-teal-300 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> Expense saved! Syncs automatically across devices.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Expense Title + Live Flipkart/Amazon-Style Product Preview */}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Expense Title *
          </label>
          <input
            type="text"
            required
            disabled={isFundExhausted}
            placeholder="e.g., LPG Gas Cylinder, Amul Milk, Basmati Rice, Broom"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
          />

          {!uploadedPhoto && !isFundExhausted && (searchingImages || productMatches.length > 0) && (
            <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                  {searchingImages ? (
                    <>
                      <Loader2 className="w-3 h-3 text-teal-600 animate-spin" /> Finding exact product photos...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3 text-teal-600" /> Tap the matching product image
                    </>
                  )}
                </span>
                {activeImageUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSuggestionUrl(null);
                      setDismissedAutoPreview(true);
                    }}
                    className="text-[11px] text-slate-400 hover:text-slate-600"
                  >
                    No image
                  </button>
                )}
              </div>

              {productMatches.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-0.5">
                  {productMatches.map((match) => {
                    const isSelected = activeImageUrl === match.imageUrl;
                    return (
                      <button
                        key={match.imageUrl}
                        type="button"
                        onClick={() => {
                          setDismissedAutoPreview(false);
                          setSelectedSuggestionUrl(match.imageUrl);
                          if (
                            match.suggestedCategory &&
                            availableCategories.some(
                              (c) => c.name.toLowerCase() === match.suggestedCategory!.toLowerCase()
                            )
                          ) {
                            const matchedCat = availableCategories.find(
                              (c) => c.name.toLowerCase() === match.suggestedCategory!.toLowerCase()
                            );
                            if (matchedCat) setCategory(matchedCat.name);
                          }
                        }}
                        className={`flex items-center gap-2.5 p-1.5 pr-3 rounded-xl border text-left shrink-0 max-w-[210px] transition ${
                          isSelected
                            ? 'border-teal-600 bg-white dark:bg-slate-900 shadow-2xs'
                            : 'border-slate-200/80 dark:border-slate-700 bg-white/60 dark:bg-slate-900/40 opacity-85 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={match.imageUrl}
                          alt={match.label}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                          }}
                          className="w-11 h-11 rounded-lg object-cover bg-white border border-slate-100 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                            {match.label}
                          </p>
                          <p className="text-[10px] text-teal-700 dark:text-teal-400 font-medium">
                            {isSelected ? 'Selected' : 'Tap to select'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Amount & Category */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Amount *
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max={safeRemaining > 0 ? safeRemaining : undefined}
              required
              disabled={isFundExhausted}
              placeholder="0.00"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setLimitError(null);
              }}
              className={`w-full px-3.5 py-2.5 border rounded-xl text-sm tabular-nums dark:bg-slate-800 disabled:opacity-60 focus:outline-none focus:ring-2 ${
                exceedsRemaining
                  ? 'border-red-500 focus:ring-red-500/30 focus:border-red-500'
                  : 'border-slate-200 dark:border-slate-700 focus:ring-teal-600/30 focus:border-teal-600'
              }`}
            />
            {exceedsRemaining && (
              <p className="text-[11px] text-red-600 mt-1">
                Max allowed: {currency}{safeRemaining.toFixed(2)}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Category *
            </label>
            <select
              value={category}
              disabled={isFundExhausted}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
            >
              {availableCategories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Add Photo of Purchased Item or Receipt */}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Item or Receipt Photo (Optional)
          </label>

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelected}
            className="hidden"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelected}
            className="hidden"
          />

          {uploadedPhoto ? (
            <div className="relative inline-block">
              <img
                src={uploadedPhoto}
                alt="Purchased item"
                className="w-28 h-28 object-cover rounded-xl border border-slate-200 dark:border-slate-700"
              />
              <button
                type="button"
                onClick={() => setUploadedPhoto(null)}
                aria-label="Remove photo"
                className="absolute -top-2 -right-2 p-1 bg-slate-900 text-white rounded-full shadow"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={processingPhoto || isFundExhausted}
                onClick={() => cameraInputRef.current?.click()}
                className="py-2.5 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center justify-center gap-2 transition"
              >
                <Camera className="w-4 h-4 text-teal-700" />
                <span>{processingPhoto ? 'Processing...' : 'Take Photo'}</span>
              </button>
              <button
                type="button"
                disabled={processingPhoto || isFundExhausted}
                onClick={() => galleryInputRef.current?.click()}
                className="py-2.5 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center justify-center gap-2 transition"
              >
                <ImagePlus className="w-4 h-4 text-teal-700" />
                <span>Choose Image</span>
              </button>
            </div>
          )}
        </div>

        {/* Date */}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Date *
          </label>
          <input
            type="date"
            required
            disabled={isFundExhausted}
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
          />
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Notes / Description (Optional)
          </label>
          <textarea
            rows={2}
            disabled={isFundExhausted}
            placeholder="Quantity, shop name, or split notes..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
          />
        </div>

        <button
          type="submit"
          disabled={isFundExhausted || exceedsRemaining}
          className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:dark:bg-slate-800 disabled:text-slate-500 text-white text-sm font-medium rounded-xl shadow-xs transition"
        >
          {isFundExhausted ? 'Fund Limit Reached' : 'Save Expense'}
        </button>
      </form>
    </div>
  );
}
                      match.suggestedCategory &&
                          availableCategories.some(
                            (c) => c.name.toLowerCase() === match.suggestedCategory!.toLowerCase()
                          )
                        ) {
                          const matchedCat = availableCategories.find(
                            (c) => c.name.toLowerCase() === match.suggestedCategory!.toLowerCase()
                          );
                          if (matchedCat) setCategory(matchedCat.name);
                        }
                      }}
                      className={`flex items-center gap-2.5 p-1.5 pr-3 rounded-xl border text-left shrink-0 transition ${
                        isSelected
                          ? 'border-teal-600 bg-white dark:bg-slate-900 shadow-2xs'
                          : 'border-slate-200/80 dark:border-slate-700 bg-white/60 dark:bg-slate-900/40 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={match.imageUrl}
                        alt={match.label}
                        className="w-11 h-11 rounded-lg object-cover bg-slate-200 shrink-0"
                      />
                      <div>
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          {match.label}
                        </p>
                        <p className="text-[10px] text-teal-700 dark:text-teal-400 font-medium">
                          {isSelected ? 'Attached to item' : 'Tap to use'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Amount & Category */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Amount *
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max={safeRemaining > 0 ? safeRemaining : undefined}
              required
              disabled={isFundExhausted}
              placeholder="0.00"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setLimitError(null);
              }}
              className={`w-full px-3.5 py-2.5 border rounded-xl text-sm tabular-nums dark:bg-slate-800 disabled:opacity-60 focus:outline-none focus:ring-2 ${
                exceedsRemaining
                  ? 'border-red-500 focus:ring-red-500/30 focus:border-red-500'
                  : 'border-slate-200 dark:border-slate-700 focus:ring-teal-600/30 focus:border-teal-600'
              }`}
            />
            {exceedsRemaining && (
              <p className="text-[11px] text-red-600 mt-1">
                Max allowed: {currency}{safeRemaining.toFixed(2)}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Category *
            </label>
            <select
              value={category}
              disabled={isFundExhausted}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
            >
              {availableCategories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Add Photo of Purchased Item or Receipt */}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Item or Receipt Photo (Optional)
          </label>

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelected}
            className="hidden"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelected}
            className="hidden"
          />

          {uploadedPhoto ? (
            <div className="relative inline-block">
              <img
                src={uploadedPhoto}
                alt="Purchased item"
                className="w-28 h-28 object-cover rounded-xl border border-slate-200 dark:border-slate-700"
              />
              <button
                type="button"
                onClick={() => setUploadedPhoto(null)}
                aria-label="Remove photo"
                className="absolute -top-2 -right-2 p-1 bg-slate-900 text-white rounded-full shadow"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={processingPhoto || isFundExhausted}
                onClick={() => cameraInputRef.current?.click()}
                className="py-2.5 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center justify-center gap-2 transition"
              >
                <Camera className="w-4 h-4 text-teal-700" />
                <span>{processingPhoto ? 'Processing...' : 'Take Photo'}</span>
              </button>
              <button
                type="button"
                disabled={processingPhoto || isFundExhausted}
                onClick={() => galleryInputRef.current?.click()}
                className="py-2.5 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center justify-center gap-2 transition"
              >
                <ImagePlus className="w-4 h-4 text-teal-700" />
                <span>Choose Image</span>
              </button>
            </div>
          )}
        </div>

        {/* Date */}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Date *
          </label>
          <input
            type="date"
            required
            disabled={isFundExhausted}
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
          />
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Notes / Description (Optional)
          </label>
          <textarea
            rows={2}
            disabled={isFundExhausted}
            placeholder="Quantity, shop name, or split notes..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
          />
        </div>

        <button
          type="submit"
          disabled={isFundExhausted || exceedsRemaining}
          className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:dark:bg-slate-800 disabled:text-slate-500 text-white text-sm font-medium rounded-xl shadow-xs transition"
        >
          {isFundExhausted ? 'Fund Limit Reached' : 'Save Expense'}
        </button>
      </form>
    </div>
  );
}
