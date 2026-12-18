'use client';

import { useState, useEffect, useRef, useCallback, useMemo, Suspense } from 'react';
import { flushSync } from 'react-dom';
import Image from 'next/image';
import { useNavigation } from '@/hooks/useNavigation';
import { warmPageSweep } from '@/lib/pageSweep';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { useCollection } from '@/hooks/useCollection';
import { Header } from '@/components/Header';
import { STATUS_LABELS, STATUS_ORDER } from '@/components/StatusPicker';
import { createSet, findSetsByNumber } from '@/lib/supabase';
import { getSetDataProvider } from '@/lib/providers';
import { removeImageBackground } from '@/lib/image';
import type { SetStatus, SetLookupResult, LegoSet } from '@/types';
import styles from './page.module.css';
import { ButtonGlass } from '@/components/ButtonGlass';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useSkeletonHandoff } from '@/hooks/useSkeletonHandoff';

type Step = 'lookup' | 'details';

type ImageProcessingStage = 'idle' | 'fetching' | 'removing' | 'done' | 'error';

const STAGE_LABELS: Record<ImageProcessingStage, string> = {
  idle: '',
  fetching: 'Fetching high-resolution image\u2026',
  removing: 'Removing background\u2026',
  done: 'Image ready',
  error: 'Background removal failed',
};

const STAGE_MIN_DURATION: Record<ImageProcessingStage, number> = {
  idle: 100,
  fetching: 1500,
  removing: 1000,
  done: 0,
  error: 0,
};

/** How long the page is given to leave after a set is added (ms). */
const LEAVE_TIMEOUT_MS = 4000;

function AddSetContent(): React.JSX.Element {
  const { historyBack, historyBackBehindSweep } = useNavigation();
  const { user } = useAuth();
  const { activeCollection, isInitializing } = useCollection();
  usePageTitle('Add a set');

  const collectionId = activeCollection?.id ?? '';
  const availableOwners = useMemo(() => activeCollection?.owners ?? [], [activeCollection?.owners]);

  // Step state
  const [step, setStep] = useState<Step>('lookup');

  // Lookup state
  const [setNumber, setSetNumber] = useState('');
  const [lookupResult, setLookupResult] = useState<SetLookupResult | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [existingSets, setExistingSets] = useState<LegoSet[]>([]);
  const lookupIdRef = useRef(0);

  // Image processing state
  const [processedImageUrl, setProcessedImageUrl] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [imageProcessingStage, setImageProcessingStage] = useState<ImageProcessingStage | null>(null);
  const imageProcessingPromise = useRef<Promise<void> | null>(null);
  // Per-run token (mirrors lookupIdRef) so a stale background-removal job
  // from a previous step-2 visit can't update state for the wrong set.
  const imageProcessingIdRef = useRef(0);

  // Refs for focus management across step transitions
  const lookupInputRef = useRef<HTMLInputElement>(null);
  const firstStatusChipRef = useRef<HTMLButtonElement>(null);
  const submitButtonRef = useRef<HTMLButtonElement>(null);

  // A set added is the one step here that turns the whole page: it goes back
  // to the collection behind a sweep that opens from the Add Set button
  // (lib/pageSweep). Loaded and warmed in idle time while the form is filled.
  useEffect(() => warmPageSweep(), []);

  const leaveTimerRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (leaveTimerRef.current !== null) window.clearTimeout(leaveTimerRef.current);
    },
    []
  );

  // Form fields
  const [status, setStatus] = useState<SetStatus>('unopened');
  const [selectedOwners, setSelectedOwners] = useState<string[]>(
    availableOwners.length > 0 ? [availableOwners[0]] : []
  );
  const [occasion, setOccasion] = useState('');
  const [dateReceived, setDateReceived] = useState('');
  const [notes, setNotes] = useState('');

  // Submit state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Initialize default owners when collection loads
  useEffect(() => {
    if (availableOwners.length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Seeding the default owner once the collection arrives is intentional
      setSelectedOwners((prev) => (prev.length === 0 ? [availableOwners[0]] : prev));
    }
  }, [availableOwners]);

  // Invalidate any in-flight image processing on unmount so its captured id
  // no longer matches and its setters no-op. Also drop the promise ref so a
  // hypothetical remount can't await a dead job. The ref-in-cleanup warning
  // doesn't apply: these refs hold a counter and a Promise, not a DOM node.
  useEffect(() => {
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- counter ref, intentionally read at cleanup time
      imageProcessingIdRef.current++;
      imageProcessingPromise.current = null;
    };
  }, []);

  // Move focus across step transitions so keyboard/SR users land on the next
  // interactive element rather than document.body. Guarded on form visibility:
  // the loading and no-collection branches don't mount the refs, so without
  // this gate the effect would no-op on first mount and never re-fire (step
  // doesn't change when isInitializing flips to false). Depending on
  // `collectionId` (not `activeCollection`) avoids spurious re-focus when a
  // realtime refetch swaps the object reference but keeps the same id.
  useEffect(() => {
    if (isInitializing || !collectionId) return;
    if (step === 'lookup') {
      lookupInputRef.current?.focus();
    } else if (step === 'details') {
      firstStatusChipRef.current?.focus();
    }
  }, [step, isInitializing, collectionId]);

  const toggleOwner = (ownerName: string) => {
    setSelectedOwners((prev) =>
      prev.includes(ownerName) ? prev.filter((o) => o !== ownerName) : [...prev, ownerName]
    );
  };

  // Editing the set-number after a successful lookup must drop the preview
  // and duplicate warning so the user can't advance with mismatched state.
  // Clearing lookupResult also disables Next (enabled only while there is a
  // result), nudging the user to re-look-up.
  const handleSetNumberChange = (next: string) => {
    setSetNumber(next);
    if (lookupResult) setLookupResult(null);
    if (existingSets.length > 0) setExistingSets([]);
    if (lookupError) setLookupError(null);
  };

  const handleClose = () => {
    historyBack();
  };

  const transitionStep = (callback: () => void, direction: 'forward' | 'back'): void => {
    if ('startViewTransition' in document && typeof document.startViewTransition === 'function') {
      document.documentElement.dataset.vtDirection = direction;
      const vt = document.startViewTransition(() => {
        flushSync(callback);
      });
      (vt as { finished: Promise<void> }).finished.finally(() => {
        delete document.documentElement.dataset.vtDirection;
      });
    } else {
      callback();
    }
  };

  const handleLookup = async () => {
    if (!setNumber.trim()) {
      setLookupError('Please enter a set number');
      return;
    }

    const currentLookupId = ++lookupIdRef.current;
    // Invalidate any in-flight image processing from a prior step-2 visit so
    // its resolved state can't leak into this new lookup, and drop the
    // promise so handleSubmit doesn't wait on an unrelated stale job.
    imageProcessingIdRef.current++;
    imageProcessingPromise.current = null;

    setIsLookingUp(true);
    setLookupError(null);
    setLookupResult(null);
    setExistingSets([]);
    setProcessedImageUrl(null);
    setIsProcessingImage(false);
    setImageProcessingStage(null);

    try {
      const provider = getSetDataProvider();
      const result = await provider.lookupSet(setNumber.trim());

      if (currentLookupId !== lookupIdRef.current) return;

      if (result) {
        setLookupResult(result);

        try {
          const trimmed = setNumber.trim();
          const duplicateChecks = [findSetsByNumber(collectionId, trimmed, user?.id)];
          if (result.setNumber !== trimmed) {
            duplicateChecks.push(findSetsByNumber(collectionId, result.setNumber, user?.id));
          }
          const results = await Promise.all(duplicateChecks);

          if (currentLookupId !== lookupIdRef.current) return;

          const allMatches = results.flat();
          const seen = new Set<string>();
          const unique = allMatches.filter((s) => {
            if (seen.has(s.id)) return false;
            seen.add(s.id);
            return true;
          });
          setExistingSets(unique);
        } catch {
          // Duplicate check is best-effort
        }
      } else {
        setLookupError('Set not found. Please check the number and try again.');
      }
    } catch (err) {
      if (currentLookupId !== lookupIdRef.current) return;
      const message = err instanceof Error ? err.message : 'Failed to lookup set';
      setLookupError('Failed to lookup set. Please try again.');
      toast.error('Set lookup failed', { description: message });
    } finally {
      if (currentLookupId === lookupIdRef.current) {
        setIsLookingUp(false);
      }
    }
  };

  // Kicks off background removal as soon as the user enters step 2, so the
  // paced progress bar runs in parallel with form-filling. The promise is
  // stored on a ref; handleSubmit awaits it (usually a no-op by then). Every
  // state write is guarded by `currentId` so a stale run from a previous
  // step-2 visit can't update the new lookup's processed URL/stage.
  const startImageProcessing = useCallback((imageUrl: string) => {
    const currentId = ++imageProcessingIdRef.current;
    setIsProcessingImage(true);
    setImageProcessingStage('idle');

    const promise = (async () => {
      const advanceStage = async (
        nextStage: ImageProcessingStage,
        currentStage: ImageProcessingStage,
        stageStartTime: number
      ): Promise<number> => {
        const elapsed = Date.now() - stageStartTime;
        const minDuration = STAGE_MIN_DURATION[currentStage];
        if (elapsed < minDuration) {
          await new Promise((r) => setTimeout(r, minDuration - elapsed));
        }
        if (currentId !== imageProcessingIdRef.current) return Date.now();
        setImageProcessingStage(nextStage);
        return Date.now();
      };

      let stageStart = Date.now();

      stageStart = await advanceStage('fetching', 'idle', stageStart);

      const bgResultPromise = removeImageBackground(imageUrl);

      stageStart = await advanceStage('removing', 'fetching', stageStart);

      try {
        const bgResult = await bgResultPromise;
        if (currentId !== imageProcessingIdRef.current) return;

        await advanceStage(
          bgResult.processedImageUrl || bgResult.skipped ? 'done' : 'error',
          'removing',
          stageStart
        );

        if (bgResult.processedImageUrl && currentId === imageProcessingIdRef.current) {
          setProcessedImageUrl(bgResult.processedImageUrl);
        }
      } catch (err) {
        console.error('[AddSet] Background removal error:', err);
        if (currentId === imageProcessingIdRef.current) {
          await advanceStage('error', 'removing', stageStart);
        }
      } finally {
        if (currentId === imageProcessingIdRef.current) {
          setIsProcessingImage(false);
        }
      }
    })();

    imageProcessingPromise.current = promise;
  }, []);

  const handleNext = () => {
    transitionStep(() => setStep('details'), 'forward');
    if (lookupResult?.imageUrl) {
      startImageProcessing(lookupResult.imageUrl);
    }
  };

  const handleBack = () => {
    transitionStep(() => setStep('lookup'), 'back');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!lookupResult) return;

    setIsSubmitting(true);
    setSubmitError(null);

    // Wait for the background-removal job that started on the step transition.
    // Usually finished by now since it ran in parallel with form filling.
    if (imageProcessingPromise.current) {
      await imageProcessingPromise.current;
    }

    try {
      await createSet({
        collectionId,
        // Persist the canonical normalized number from the provider (with the
        // -1 suffix etc.) so it always matches the rest of the metadata.
        setNumber: lookupResult.setNumber,
        name: lookupResult.name,
        pieceCount: lookupResult.pieceCount || null,
        year: lookupResult.year || null,
        theme: lookupResult.theme || null,
        subtheme: lookupResult.subtheme || null,
        imageUrl: lookupResult.imageUrl || null,
        customImageUrl: processedImageUrl || undefined,
        status,
        hasBeenAssembled: status === 'assembled' || status === 'disassembled',
        owners: selectedOwners,
        occasion: occasion.trim(),
        dateReceived: dateReceived || null,
        notes: notes.trim() || undefined,
        retailPrice: lookupResult.retailPrice ?? undefined,
        dataSource: lookupResult.dataSource ?? 'manual',
        dataSourceId: lookupResult.sourceId,
      });

      // The button stays as it is ("Adding…") while the page leaves. With no
      // page to go back to (the form opened in a tab of its own) it is still
      // here afterwards, and gets its button back.
      historyBackBehindSweep(submitButtonRef.current);
      leaveTimerRef.current = window.setTimeout(() => setIsSubmitting(false), LEAVE_TIMEOUT_MS);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to add set';
      setSubmitError('Could not add the set. Please try again.');
      toast.error('Failed to add set', { description: message });
      setIsSubmitting(false);
    }
  };

  const progressPercent =
    imageProcessingStage === 'idle'
      ? 0
      : imageProcessingStage === 'fetching'
        ? 25
        : imageProcessingStage === 'removing'
          ? 60
          : imageProcessingStage === 'done' || imageProcessingStage === 'error'
            ? 100
            : 0;

  // The loading state dissolves into the page rather than being cut to it.
  const showLoading = useSkeletonHandoff(isInitializing);
  if (showLoading) {
    return (
      <div className={styles.page}>
        <Header variant="detail" title="Add Set" backHref="/home" />
        <main className={styles.main}>
          <div className="page-loading" role="status">
            <span className="spinner" aria-hidden="true" />
            Loading collection…
          </div>
        </main>
      </div>
    );
  }

  if (!activeCollection) {
    return (
      <div className={styles.page}>
        <Header variant="detail" title="Add Set" backHref="/home" />
        <main className={styles.main}>
          <div className="page-loading">No collection selected</div>
        </main>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Header
        variant="detail"
        title="Add Set"
        backHref="/home"
        onBack={step === 'details' ? handleBack : undefined}
      />

      <main className={styles.main}>
        <div className={styles.container}>
          {/* Step 1: Lookup + Preview */}
          {step === 'lookup' && (
            <div className={styles.stepContent} key="lookup">
              <form
                className={styles.lookupSection}
                onSubmit={(e) => {
                  e.preventDefault();
                  handleLookup();
                }}
              >
                <label htmlFor="setNumber" className="form-label">
                  Set Number
                </label>
                <div className={styles.lookupRow}>
                  <input
                    ref={lookupInputRef}
                    id="setNumber"
                    type="text"
                    inputMode="numeric"
                    enterKeyHint="search"
                    value={setNumber}
                    onChange={(e) => handleSetNumberChange(e.target.value)}
                    placeholder="e.g., 75192"
                    className="form-input"
                    disabled={isLookingUp}
                    aria-invalid={lookupError ? true : undefined}
                    aria-describedby={lookupError ? 'lookup-error' : undefined}
                  />
                  {/* The label stays put while a lookup runs (the spinner is
                      laid over it), so the button and the field beside it
                      keep their widths. */}
                  <button
                    type="submit"
                    className={`btn-default btn-primary ${styles.lookupButton}`}
                    disabled={isLookingUp || !setNumber.trim()}
                    aria-busy={isLookingUp}
                  >
                    <ButtonGlass />
                    <span className={styles.lookupButtonLabel}>Lookup</span>
                    {isLookingUp && (
                      <span
                        className={`spinner spinner-sm ${styles.lookupButtonSpinner}`}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </div>
                {lookupError && (
                  <p id="lookup-error" role="alert" className="form-error">
                    {lookupError}
                  </p>
                )}
              </form>

              {/* Duplicate warning */}
              {existingSets.length > 0 && !isLookingUp && (
                <div className={styles.duplicateWarning} role="status" aria-live="polite">
                  <div className={styles.duplicateWarningHeader}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                      <line x1="12" y1="9" x2="12" y2="13" />
                      <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                    <span>
                      {existingSets.length === 1
                        ? 'This set is already in your collection'
                        : `You already have ${existingSets.length} copies of this set`}
                    </span>
                  </div>
                  <ul className={styles.duplicateList}>
                    {existingSets.map((existing) => (
                      <li key={existing.id} className={styles.duplicateItem}>
                        <span className={styles.duplicateStatus}>
                          {STATUS_LABELS[existing.status]}
                        </span>
                        {existing.owners.length > 0 && (
                          <span className={styles.duplicateDetail}>
                            {existing.owners.join(', ')}
                          </span>
                        )}
                        {existing.occasion && (
                          <span className={styles.duplicateDetail}>
                            {existing.occasion}
                          </span>
                        )}
                        {existing.dateReceived && (
                          <span className={styles.duplicateDetail}>
                            {new Date(existing.dateReceived + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Skeleton loading state */}
              {isLookingUp && (
                <div
                  className={styles.detailPreview}
                  role="status"
                  aria-busy="true"
                  aria-label="Looking up set"
                >
                  <div className={`${styles.skeletonImage} skeleton-block skeleton-sheen`} />
                  <div className={styles.skeletonInfo}>
                    <div className={`${styles.skeletonLine} ${styles.skeletonLineName} skeleton-block skeleton-sheen`} />
                    <div className={`${styles.skeletonLine} ${styles.skeletonLineMeta} skeleton-block skeleton-sheen`} />
                    <div className={`${styles.skeletonLine} ${styles.skeletonLineTheme} skeleton-block skeleton-sheen`} />
                  </div>
                </div>
              )}

              {/* Preview result */}
              {lookupResult && !isLookingUp && (
                <div className={styles.detailPreview}>
                  {lookupResult.imageUrl && (
                    <div className={styles.detailImageContainer} style={{ viewTransitionName: 'add-set-image' }}>
                      <Image
                        src={lookupResult.imageUrl}
                        alt={lookupResult.name}
                        fill
                        sizes="(max-width: 520px) 60vw, 240px"
                        style={{ objectFit: 'contain' }}
                      />
                    </div>
                  )}
                  <div className={styles.detailTitle}>
                    <span
                      className={styles.setNumber}
                      aria-label={`Set number ${lookupResult.setNumber}`}
                    >
                      #{lookupResult.setNumber}
                    </span>
                    <h2 className={styles.detailName} style={{ viewTransitionName: 'add-set-name' }}>{lookupResult.name}</h2>
                  </div>
                  <div className={styles.detailStats}>
                    {lookupResult.pieceCount && (
                      <span className={styles.detailStat}>
                        <strong>{lookupResult.pieceCount.toLocaleString()}</strong> pieces
                      </span>
                    )}
                    {lookupResult.year && (
                      <span className={styles.detailStat}>
                        Released <strong>{lookupResult.year}</strong>
                      </span>
                    )}
                  </div>
                  {lookupResult.theme && (
                    <p className={styles.detailTheme}>
                      {lookupResult.theme}
                      {lookupResult.subtheme && ` \u203A ${lookupResult.subtheme}`}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Step 2: Details form */}
          {step === 'details' && lookupResult && (
            <form id="add-set-form" onSubmit={handleSubmit} className={styles.stepContent} key="details">
              {/* Compact preview with image processing progress */}
              <div className={styles.compactPreview}>
                <div
                  className={styles.compactImageWrapper}
                  style={lookupResult.imageUrl ? { viewTransitionName: 'add-set-image' } : undefined}
                >
                  {lookupResult.imageUrl ? (
                    <Image
                      src={processedImageUrl || lookupResult.imageUrl}
                      alt={lookupResult.name}
                      fill
                      sizes="80px"
                      style={{ objectFit: 'contain' }}
                    />
                  ) : (
                    <div className={styles.compactPlaceholder}>No Image</div>
                  )}
                </div>
                <div className={styles.compactInfo}>
                  <span
                    className={styles.setNumber}
                    aria-label={`Set number ${lookupResult.setNumber}`}
                  >
                    #{lookupResult.setNumber}
                  </span>
                  <h2 className={styles.compactName} style={{ viewTransitionName: 'add-set-name' }}>{lookupResult.name}</h2>
                  <div className={styles.compactMeta}>
                    {lookupResult.pieceCount && (
                      <span>
                        <strong>{lookupResult.pieceCount.toLocaleString()}</strong> pcs
                      </span>
                    )}
                    {lookupResult.year && <span>{lookupResult.year}</span>}
                    {lookupResult.theme && (
                      <span>
                        {lookupResult.theme}
                        {lookupResult.subtheme && ` \u203A ${lookupResult.subtheme}`}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Image processing progress. The label's line is always there
                  (empty before the first stage) so the fields below don't
                  move when it fills in. */}
              {imageProcessingStage && (
                <div className={styles.progressSection}>
                  <div
                    className={styles.progressTrack}
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progressPercent}
                    aria-label="Image processing"
                  >
                    <div
                      className={`${styles.progressBar} ${imageProcessingStage === 'error' ? styles.progressError : ''}`}
                      style={{ transform: `scaleX(${progressPercent / 100})` }}
                    />
                  </div>
                  <span
                    className={`${styles.progressLabel} ${imageProcessingStage === 'error' ? styles.progressLabelError : ''}`}
                    aria-live="polite"
                  >
                    {imageProcessingStage === 'done' && (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                    {STAGE_LABELS[imageProcessingStage]}
                  </span>
                </div>
              )}

              {/* Form fields */}
              <div className={styles.fields}>
                <div className="form-field">
                  <span id="status-label" className="form-label">Status</span>
                  <div className="form-chip-row" role="group" aria-labelledby="status-label">
                    {STATUS_ORDER.map((value, index) => (
                      <button
                        key={value}
                        ref={index === 0 ? firstStatusChipRef : undefined}
                        type="button"
                        aria-pressed={status === value}
                        className={`form-chip ${status === value ? 'form-chip-selected' : ''}`}
                        onClick={() => setStatus(value)}
                      >
                        {STATUS_LABELS[value]}
                      </button>
                    ))}
                  </div>
                </div>

                {availableOwners.length > 1 && (
                  <div className="form-field">
                    <span id="owner-label" className="form-label">Owner</span>
                    <div className="form-chip-row" role="group" aria-labelledby="owner-label">
                      {availableOwners.map((ownerName) => {
                        const isSelected = selectedOwners.includes(ownerName);
                        return (
                          <button
                            key={ownerName}
                            type="button"
                            aria-pressed={isSelected}
                            className={`form-chip ${isSelected ? 'form-chip-selected' : ''}`}
                            onClick={() => toggleOwner(ownerName)}
                          >
                            {isSelected && (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            )}
                            {ownerName}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="form-date-occasion-row">
                  <div className="form-date-field">
                    <label htmlFor="dateReceived" className="form-label">Date Received</label>
                    <input
                      id="dateReceived"
                      type="date"
                      value={dateReceived}
                      onChange={(e) => setDateReceived(e.target.value)}
                      className={`form-date-input ${styles.dateInput}`}
                      data-empty={dateReceived === ''}
                      data-placeholder="Select date"
                    />
                  </div>
                  <div className={`form-field ${styles.occasionField}`}>
                    <label htmlFor="occasion" className="form-label">Occasion</label>
                    <input
                      id="occasion"
                      type="text"
                      value={occasion}
                      onChange={(e) => setOccasion(e.target.value)}
                      placeholder="Birthday, Christmas…"
                      className="form-input"
                    />
                  </div>
                </div>

                <div className="form-field">
                  <label htmlFor="notes" className="form-label">Notes</label>
                  <textarea
                    id="notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="form-textarea"
                    rows={2}
                    placeholder="Optional notes…"
                  />
                </div>
              </div>

              {submitError && (
                <p className="form-error" role="alert">
                  {submitError}
                </p>
              )}
            </form>
          )}
        </div>
      </main>

      {/* Pinned action bar (styles/action-bar.css) */}
      <footer className="action-bar glass-regular">
        {step === 'lookup' && (
          <>
            <button type="button" onClick={handleClose} className="btn-default btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="btn-default btn-primary"
              disabled={!lookupResult}
            >
              <ButtonGlass />
              Next
            </button>
          </>
        )}

        {step === 'details' && (
          <>
            <button type="button" onClick={handleClose} className="btn-default btn-secondary">
              Cancel
            </button>
            <button
              ref={submitButtonRef}
              type="submit"
              form="add-set-form"
              className="btn-default btn-primary"
              disabled={isSubmitting}
            >
              <ButtonGlass />
              {isSubmitting && isProcessingImage
                ? 'Processing image\u2026'
                : isSubmitting
                  ? 'Adding\u2026'
                  : 'Add Set'}
            </button>
          </>
        )}
      </footer>
    </div>
  );
}

export default function AddSetPage(): React.JSX.Element {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh' }} />}>
      <AddSetContent />
    </Suspense>
  );
}
