'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { flushSync } from 'react-dom';
import { useParams } from 'next/navigation';
import { useNavigation } from '@/hooks/useNavigation';
import Image from 'next/image';
import Link from 'next/link';
import { toast } from 'sonner';
import { useCollection } from '@/hooks/useCollection';
import { Header } from '@/components/Header';
import { STATUS_LABELS, STATUS_ORDER } from '@/components/StatusPicker';
import { updateSet, deleteSet, refreshSetMetadata, updateCollection } from '@/lib/supabase';
import type { LegoSet, SetStatus } from '@/types';
import styles from './page.module.css';
import { ButtonGlass } from '@/components/ButtonGlass';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useSkeletonHandoff } from '@/hooks/useSkeletonHandoff';

/** "Ryan", "Ryan and Alyssa", "Ryan, Alyssa, and Sam" */
const OWNER_LIST_FORMAT = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });

function EditSetContent(): React.JSX.Element {
  const params = useParams();
  const { navigateBack, historyBack } = useNavigation();
  const {
    sets,
    collections,
    activeCollection,
    setActiveCollection,
    isInitializing,
    isSwitchingCollection,
  } = useCollection();

  const setId = params.id as string;
  const set = sets.find((s) => s.id === setId);
  usePageTitle(set ? `Edit ${set.name}` : undefined);

  const [currentSet, setCurrentSet] = useState<LegoSet | null>(set ?? null);
  const [name, setName] = useState(set?.name ?? '');
  const [status, setStatus] = useState<SetStatus>(set?.status ?? 'unopened');
  const [selectedOwners, setSelectedOwners] = useState<string[]>(set?.owners ?? []);
  const [occasion, setOccasion] = useState(set?.occasion ?? '');
  const [dateReceived, setDateReceived] = useState(set?.dateReceived ?? '');
  const [notes, setNotes] = useState(set?.notes ?? '');
  const [hasBeenAssembled, setHasBeenAssembled] = useState(set?.hasBeenAssembled ?? false);
  // The collection the set will live in after Save. Held as an id so a
  // realtime refresh of `collections` can't strand a stale object here.
  const [targetCollectionId, setTargetCollectionId] = useState<string | null>(
    set?.collectionId ?? null
  );

  const targetCollection =
    collections.find((c) => c.id === targetCollectionId) ?? activeCollection;
  const canMove = collections.length > 1;
  const isMoving =
    set !== undefined && targetCollectionId !== null && targetCollectionId !== set.collectionId;
  // Owner tags belong to a collection. A moved set keeps its owners: any the
  // destination lacks (saved on the set, or picked just now before switching)
  // stay available as chips here and are appended to the destination's owner
  // list on save.
  const destinationOwners = targetCollection?.owners ?? [];
  const availableOwners = isMoving
    ? Array.from(new Set([...destinationOwners, ...(set?.owners ?? []), ...selectedOwners]))
    : destinationOwners;
  const ownersToAdd = isMoving
    ? selectedOwners.filter((owner) => !destinationOwners.includes(owner))
    : [];

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const deleteTriggerRef = useRef<HTMLButtonElement>(null);
  const cancelDeleteRef = useRef<HTMLButtonElement>(null);

  // Sync form state when set data first becomes available (e.g. deep-link
  // before the data has loaded). Only runs once to avoid overwriting edits.
  const hasInitializedForm = useRef(!!set);
  useEffect(() => {
    if (set && !hasInitializedForm.current) {
      hasInitializedForm.current = true;
      setCurrentSet(set);
      setName(set.name);
      setStatus(set.status);
      setSelectedOwners(set.owners ?? []);
      setOccasion(set.occasion ?? '');
      setDateReceived(set.dateReceived ?? '');
      setNotes(set.notes ?? '');
      setHasBeenAssembled(set.hasBeenAssembled ?? false);
      setTargetCollectionId(set.collectionId);
    }
  }, [set]);

  // The delete confirmation swaps the footer's buttons in place, so the
  // button that had focus unmounts. Land on the safe choice when it opens
  // and back on Delete when it's dismissed.
  const openDeleteConfirm = (): void => {
    flushSync(() => setShowDeleteConfirm(true));
    cancelDeleteRef.current?.focus();
  };
  const closeDeleteConfirm = (): void => {
    flushSync(() => setShowDeleteConfirm(false));
    deleteTriggerRef.current?.focus();
  };

  const displaySet = currentSet ?? set;
  const imageUrl = displaySet ? (displaySet.customImageUrl || displaySet.imageUrl) : null;

  const toggleOwner = (ownerName: string) => {
    setSelectedOwners((prev) =>
      prev.includes(ownerName) ? prev.filter((o) => o !== ownerName) : [...prev, ownerName]
    );
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setError(null);

    try {
      const result = await refreshSetMetadata(setId);
      if (result.set) {
        setCurrentSet(result.set);
        setName(result.set.name);
      }
      if (result.backgroundRemovalError) {
        toast.error('Background removal failed', {
          description: result.backgroundRemovalError,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to refresh metadata';
      toast.error('Failed to refresh set data', {
        description: message,
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      setError('Set name is required');
      return;
    }

    const destination = isMoving
      ? collections.find((c) => c.id === targetCollectionId) ?? null
      : null;
    if (isMoving && !destination) {
      setError('That collection is no longer available');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      if (destination && ownersToAdd.length > 0) {
        // Owners first: if the move then fails, the destination only carries
        // an extra tag. The reverse order could leave a moved set naming
        // owners its collection doesn't list.
        await updateCollection(destination.id, {
          owners: [...destination.owners, ...ownersToAdd],
        });
      }

      // The move rides along with the other edits in one write, and RLS
      // checks membership of both collections in the same statement.
      await updateSet(setId, {
        name: name.trim(),
        status,
        hasBeenAssembled:
          hasBeenAssembled || status === 'assembled' || status === 'disassembled',
        owners: selectedOwners,
        occasion: occasion.trim(),
        dateReceived: dateReceived || null,
        notes: notes.trim() || undefined,
        ...(destination ? { collectionId: destination.id } : {}),
      });

      if (destination) {
        // Follow the set: the detail page behind us reads from the active
        // collection's list, and the source channel won't report the move.
        setActiveCollection(destination);
        toast.success(`Set moved to ${destination.name}`);
      }

      historyBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update set');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    setError(null);

    try {
      await deleteSet(setId);
      // After delete, go back to browse view (skip deleted set detail)
      navigateBack('/home');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete set');
      setIsDeleting(false);
    }
  };

  const isBusy = isSubmitting || isDeleting || isRefreshing;
  // Saving forces "has been assembled" on for these statuses, so the checkbox
  // shows that instead of a state the save would overrule.
  const statusImpliesAssembled = status === 'assembled' || status === 'disassembled';

  // A deleted set drops out of `sets` before the navigation away lands; keep
  // the neutral loading state up instead of flashing "not found".
  // The loading state dissolves into the page rather than being cut to it.
  const showLoading = useSkeletonHandoff(isInitializing || isSwitchingCollection || (isDeleting && !set));
  if (showLoading) {
    return (
      <div className={styles.page}>
        <Header variant="detail" title="Edit Set" backHref={`/set/${setId}`} />
        <main className={styles.main}>
          <div className="page-loading" role="status">
            <span className="spinner" aria-hidden="true" />
            Loading set…
          </div>
        </main>
      </div>
    );
  }

  if (!set) {
    return (
      <div className={styles.page}>
        <Header variant="detail" title="Edit Set" backHref="/home" />
        <main className={styles.main}>
          <div className={styles.notFound}>
            <h2>Set Not Found</h2>
            <p>The set you&apos;re looking for doesn&apos;t exist or has been removed.</p>
            <Link href="/home" className="btn-default btn-primary">
              <ButtonGlass />
              Back to Collection
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Header variant="detail" title="Edit Set" backHref={`/set/${setId}`} />

      <main className={styles.main}>
        <form id="edit-set-form" onSubmit={handleSubmit} className={styles.container}>
          {/* API Data Card */}
          <div className={styles.apiCard}>
            {imageUrl && (
              <div className={styles.imageWrapper}>
                <Image
                  src={imageUrl}
                  alt={displaySet?.name ?? ''}
                  fill
                  style={{ objectFit: 'contain' }}
                  sizes="120px"
                />
              </div>
            )}
            <div className={styles.apiInfo}>
              <span className={styles.setNumber}>#{displaySet?.setNumber}</span>
              <h3 className={styles.apiName}>{displaySet?.name}</h3>
              <div className={styles.apiMeta}>
                {displaySet?.pieceCount && (
                  <span className={styles.apiStat}>
                    <strong>{displaySet.pieceCount.toLocaleString()}</strong> pieces
                  </span>
                )}
                {displaySet?.year && (
                  <span className={styles.apiStat}>
                    <strong>{displaySet.year}</strong>
                  </span>
                )}
              </div>
              {displaySet?.theme && (
                <span className={styles.apiTheme}>
                  {displaySet.theme}
                  {displaySet.subtheme && ` \u203A ${displaySet.subtheme}`}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              className={`btn-small btn-icon btn-secondary ${styles.refreshButton}`}
              disabled={isBusy}
              aria-busy={isRefreshing}
              aria-label={isRefreshing ? 'Refreshing data' : 'Refresh data'}
            >
              {isRefreshing ? (
                <span className="spinner spinner-sm" aria-hidden="true" />
              ) : (
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                  <path d="M21 3v5h-5" />
                </svg>
              )}
            </button>
          </div>

          {/* Collection (only when there is somewhere else to move the set) */}
          {canMove && (
            <div className="form-field">
              <label htmlFor="collection" className="form-label">Collection</label>
              <span className="form-select-wrap">
                <select
                  id="collection"
                  value={targetCollectionId ?? ''}
                  onChange={(e) => setTargetCollectionId(e.target.value)}
                  className="form-select"
                >
                  {collections.map((collection) => (
                    <option key={collection.id} value={collection.id}>
                      {collection.name}
                    </option>
                  ))}
                </select>
              </span>
              {ownersToAdd.length > 0 && targetCollection && (
                <p className={styles.fieldHint}>
                  {OWNER_LIST_FORMAT.format(ownersToAdd)} will be added to {targetCollection.name}
                  &apos;s owners
                </p>
              )}
            </div>
          )}

          {/* Status */}
          <div className="form-field">
            <span id="status-label" className="form-label">Status</span>
            <div className="form-chip-row" role="group" aria-labelledby="status-label">
              {STATUS_ORDER.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={status === value}
                  className={`form-chip${status === value ? ' form-chip-selected' : ''}`}
                  onClick={() => setStatus(value)}
                >
                  {STATUS_LABELS[value]}
                </button>
              ))}
            </div>
          </div>

          {/* Owner */}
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
                      className={`form-chip${isSelected ? ' form-chip-selected' : ''}`}
                      onClick={() => toggleOwner(ownerName)}
                    >
                      {isSelected && (
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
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

          {/* Display Name */}
          <div className="form-field">
            <label htmlFor="name" className="form-label">Display Name</label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="form-input"
              required
            />
          </div>

          {/* Date & Occasion */}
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
              <label htmlFor="occasion" className="form-label">Occasion (optional)</label>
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

          {/* Has been assembled */}
          <label className="form-check-row">
            <input
              type="checkbox"
              checked={hasBeenAssembled || statusImpliesAssembled}
              onChange={(e) => setHasBeenAssembled(e.target.checked)}
              disabled={statusImpliesAssembled}
              className="form-check"
            />
            Has been assembled before
          </label>

          {/* Notes */}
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

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </form>
      </main>

      {/* Pinned action bar (styles/action-bar.css). Confirming a delete swaps
          the row in place: same height, same right-aligned pair of buttons,
          so the bar doesn't change size. */}
      <footer className={`action-bar glass-regular ${styles.footer}`}>
        {showDeleteConfirm ? (
          <div
            className={styles.deleteConfirm}
            role="group"
            aria-labelledby="delete-confirm-prompt"
          >
            <span id="delete-confirm-prompt" className={styles.deletePrompt}>
              Delete this set?
            </span>
            <div className={styles.footerRight}>
              <button
                ref={cancelDeleteRef}
                type="button"
                onClick={closeDeleteConfirm}
                className="btn-default btn-secondary"
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="btn-default btn-danger"
                disabled={isDeleting}
                aria-busy={isDeleting}
              >
                {/* Both labels share one grid cell so the button is as wide
                    as the longer one and doesn't grow when the delete starts. */}
                <span className={styles.swapLabel}>
                  <span aria-hidden={isDeleting} data-active={!isDeleting}>
                    Delete
                  </span>
                  <span aria-hidden={!isDeleting} data-active={isDeleting}>
                    Deleting…
                  </span>
                </span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <button
              ref={deleteTriggerRef}
              type="button"
              onClick={openDeleteConfirm}
              className={`btn-default btn-ghost ${styles.deleteTrigger}`}
              disabled={isBusy}
            >
              Delete
            </button>
            <div className={styles.footerRight}>
              <button
                type="button"
                onClick={historyBack}
                className="btn-default btn-secondary"
                disabled={isBusy}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="edit-set-form"
                className="btn-default btn-primary"
                disabled={isSubmitting}
              >
                <ButtonGlass />
                {isSubmitting ? 'Saving…' : 'Save'}
              </button>
            </div>
          </>
        )}
      </footer>
    </div>
  );
}

export default function EditSetPage(): React.JSX.Element {
  return (
    <Suspense fallback={<div style={{ minHeight: '100dvh' }} />}>
      <EditSetContent />
    </Suspense>
  );
}
